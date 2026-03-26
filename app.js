const form = document.getElementById("summarizer-form");
const modelInput = document.getElementById("model");
const fileInput = document.getElementById("file-input");
const documentText = document.getElementById("document-text");
const summaryLength = document.getElementById("summary-length");
const focus = document.getElementById("focus");
const statusText = document.getElementById("status-text");
const output = document.getElementById("summary-output");
const submitButton = document.getElementById("submit-button");
const MODEL_STORAGE_KEY = "docsum.ollama-model";

const savedModel = window.localStorage.getItem(MODEL_STORAGE_KEY);
if (savedModel) {
  modelInput.value = savedModel;
} else {
  modelInput.value = "llama3.2:3b";
}

modelInput.addEventListener("input", () => {
  const value = modelInput.value.trim();
  if (value) {
    window.localStorage.setItem(MODEL_STORAGE_KEY, value);
    return;
  }

  window.localStorage.removeItem(MODEL_STORAGE_KEY);
});

function isServerParsedFile(file) {
  const name = file?.name?.toLowerCase() || "";
  return name.endsWith(".pdf") || name.endsWith(".docx");
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const [, base64 = ""] = result.split(",");
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

fileInput.addEventListener("change", async event => {
  const [file] = event.target.files;
  if (!file) {
    return;
  }

  if (isServerParsedFile(file)) {
    documentText.value = "";
    statusText.textContent = `Loaded ${file.name}. Text will be extracted on the server.`;
    return;
  }

  try {
    const text = await file.text();
    documentText.value = text;
    statusText.textContent = `Loaded ${file.name}`;
  } catch (error) {
    statusText.textContent = "Could not read that file.";
  }
});

form.addEventListener("submit", async event => {
  event.preventDefault();

  const model = modelInput.value.trim() || "llama3.2:3b";
  const [file] = fileInput.files;
  const text = documentText.value.trim();

  if (!model) {
    statusText.textContent = "Add an Ollama model first.";
    output.textContent = "Example: llama3.2:3b";
    return;
  }

  if (!file && !text) {
    statusText.textContent = "Add a document first.";
    output.textContent = "Your summary will appear here.";
    return;
  }

  submitButton.disabled = true;
  statusText.textContent = "Summarizing...";
  output.textContent = "Working on your summary...";

  try {
    let payload;

    if (file) {
      if (isServerParsedFile(file)) {
        payload = {
          model,
          fileName: file.name,
          fileData: await readFileAsBase64(file),
          summaryLength: summaryLength.value,
          focus: focus.value
        };
      } else {
        payload = {
          model,
          text: text || (await file.text()),
          summaryLength: summaryLength.value,
          focus: focus.value
        };
      }
    } else {
      payload = {
        model,
        text,
        summaryLength: summaryLength.value,
        focus: focus.value
      };
    }

    const response = await fetch("/api/summarize", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Unable to summarize the document.");
    }

    output.textContent = result.summary || "No summary returned.";
    statusText.textContent = "Summary ready.";
  } catch (error) {
    output.textContent = error.message;
    statusText.textContent = "Something needs attention.";
  } finally {
    submitButton.disabled = false;
  }
});
