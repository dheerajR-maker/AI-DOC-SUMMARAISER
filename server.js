const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");
const { PDFParse } = require("pdf-parse");
const mammoth = require("mammoth");

const PORT = process.env.PORT || 3477;
const OLLAMA_URL = process.env.OLLAMA_URL || "http://127.0.0.1:11434";
const MODEL = process.env.OLLAMA_MODEL || "llama3.2:3b";
const PUBLIC_DIR = path.join(__dirname, "public");
const MAX_REQUEST_SIZE = 15 * 1024 * 1024;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8"
  });
  res.end(JSON.stringify(payload));
}

function serveStatic(req, res, pathname) {
  const requestedPath = pathname === "/" ? "/index.html" : pathname;
  const safePath = path.normalize(requestedPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      sendJson(res, 404, { error: "Not found" });
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream"
    });
    res.end(data);
  });
}

function buildPrompt({ text, summaryLength, focus }) {
  return [
    "You are a precise document summarizer.",
    `Create a ${summaryLength} summary of the user's document.`,
    focus ? `Pay extra attention to: ${focus}.` : "Identify the main ideas, decisions, and action items if present.",
    "Return plain text with these sections:",
    "1. Summary",
    "2. Key Points",
    "3. Action Items",
    "",
    "Document:",
    text
  ].join("\n");
}

function buildOllamaConnectionMessage() {
  return [
    "Could not reach Ollama.",
    "1. Install Ollama from https://ollama.com/download",
    "2. Start the Ollama app",
    "3. Run `ollama pull llama3.2:3b`",
    "4. Try again"
  ].join("\n");
}

function buildModelNotFoundMessage(model) {
  return [
    `Model "${model}" is not installed in Ollama.`,
    `Run: ollama pull ${model}`,
    "Then refresh this page and try again."
  ].join("\n");
}

function normalizeExtractedText(text) {
  return text.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();
}

async function extractDocumentText(body) {
  const inlineText = typeof body.text === "string" ? body.text.trim() : "";
  if (inlineText) {
    return inlineText;
  }

  const fileName = typeof body.fileName === "string" ? body.fileName : "";
  const fileData = typeof body.fileData === "string" ? body.fileData : "";

  if (!fileName || !fileData) {
    return "";
  }

  const extension = path.extname(fileName).toLowerCase();
  const buffer = Buffer.from(fileData, "base64");

  if (!buffer.length) {
    throw new Error("Uploaded file is empty.");
  }

  if (buffer.length > 10 * 1024 * 1024) {
    throw new Error("Uploaded file is too large. Keep it under 10 MB.");
  }

  if (extension === ".pdf") {
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      return normalizeExtractedText(result.text || "");
    } finally {
      await parser.destroy();
    }
  }

  if (extension === ".docx") {
    const result = await mammoth.extractRawText({ buffer });
    return normalizeExtractedText(result.value || "");
  }

  return normalizeExtractedText(buffer.toString("utf8"));
}

async function summarizeDocument(body) {
  const text = await extractDocumentText(body);
  const summaryLength = typeof body.summaryLength === "string" ? body.summaryLength : "concise";
  const focus = typeof body.focus === "string" ? body.focus.trim() : "";
  const model = typeof body.model === "string" && body.model.trim() ? body.model.trim() : MODEL;

  if (!text) {
    return {
      ok: false,
      status: 400,
      payload: { error: "Document text is required or the uploaded file could not be read." }
    };
  }

  if (text.length > 50000) {
    return {
      ok: false,
      status: 400,
      payload: { error: "Document is too large. Keep it under 50,000 characters." }
    };
  }

  let response;

  try {
    response = await fetch(`${OLLAMA_URL}/api/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        prompt: buildPrompt({ text, summaryLength, focus }),
        stream: false
      })
    });
  } catch (error) {
    return {
      ok: false,
      status: 500,
      payload: {
        error: buildOllamaConnectionMessage()
      }
    };
  }

  const result = await response.json();

  if (!response.ok) {
    const rawMessage =
      result?.error || "Ollama request failed. Make sure Ollama is running and the model is installed.";
    const message = /not found/i.test(rawMessage)
      ? buildModelNotFoundMessage(model)
      : rawMessage;
    return {
      ok: false,
      status: response.status,
      payload: { error: message }
    };
  }

  const summary = typeof result.response === "string" ? result.response.trim() : "";

  return {
    ok: true,
    status: 200,
    payload: { summary }
  };
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === "POST" && url.pathname === "/api/summarize") {
    let rawBody = "";

    req.on("data", chunk => {
      rawBody += chunk;
      if (rawBody.length > MAX_REQUEST_SIZE) {
        req.destroy();
      }
    });

    req.on("end", async () => {
      try {
        const body = rawBody ? JSON.parse(rawBody) : {};
        const result = await summarizeDocument(body);
        sendJson(res, result.status, result.payload);
      } catch (error) {
        sendJson(res, 500, {
          error: error.message || "Something went wrong while summarizing."
        });
      }
    });

    req.on("error", () => {
      sendJson(res, 500, { error: "Unable to read the request body." });
    });

    return;
  }

  if (req.method === "GET") {
    serveStatic(req, res, url.pathname);
    return;
  }

  sendJson(res, 405, { error: "Method not allowed" });
});

server.listen(PORT, () => {
  console.log(`docsum running at http://127.0.0.1:${PORT}`);
  console.log(`Using Ollama at ${OLLAMA_URL} with default model ${MODEL}`);
});

server.on("error", error => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use. Set PORT to a different value and try again.`);
    process.exit(1);
  }

  console.error(error.message || "Server failed to start.");
  process.exit(1);
});
