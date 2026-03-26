# docsum

`docsum` is a lightweight local document summarizer with a browser UI and a tiny Node server. It uses Ollama, so people can run it on their own machines without an OpenAI key.

## Features

- Upload `.pdf`, `.docx`, `.txt`, `.md`, `.json`, `.csv`, `.log`, `.html`, and `.xml` files
- Paste document content directly into the app
- Run summaries locally with Ollama
- Choose summary length and optional focus area
- Generate a structured summary with key points and action items

## Requirements

- [Node.js](https://nodejs.org/)
- [Ollama](https://ollama.com/download)

## Quick Start

1. Clone the repo:

   ```powershell
   git clone https://github.com/YOUR_USERNAME/docsum.git
   cd docsum
   ```

2. Install dependencies:

   ```powershell
   cmd /c npm install
   ```

3. Pull a local Ollama model:

   ```powershell
   ollama pull llama3.2:3b
   ```

4. Start the app:

   ```powershell
   cmd /c npm start
   ```

5. Open `http://127.0.0.1:3477`

## One-Step Windows Setup

On Windows, you can run:

```powershell
powershell -ExecutionPolicy Bypass -File .\setup.ps1
```

This script:

- checks that Node.js is installed
- checks that Ollama is installed
- installs npm dependencies
- pulls the default model `llama3.2:3b`

To use a different model:

```powershell
powershell -ExecutionPolicy Bypass -File .\setup.ps1 -Model mistral
```

## Setup

1. Install and start [Ollama](https://ollama.com/), then pull a model:

   ```powershell
   ollama pull llama3.2:3b
   ```

2. Optional: choose a different model, Ollama URL, or port:

   ```powershell
   $env:OLLAMA_MODEL="llama3.2:3b"
   $env:OLLAMA_URL="http://127.0.0.1:11434"
   $env:PORT="3477"
   ```

3. Start the app:

   ```powershell
   cmd /c npm start
   ```

4. Open `http://127.0.0.1:3477`

Alternative:

```powershell
node server.js
```

## Sharing On GitHub

This project is ready to push to GitHub. The included [`.gitignore`](C:\Users\bdhee\Documents\New%20project\.gitignore) keeps `node_modules` and local environment files out of the repo.

Typical first push:

```powershell
git init
git add .
git commit -m "Initial docsum app"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/docsum.git
git push -u origin main
```

## Notes

- PDF files are parsed on the server with `pdf-parse`.
- DOCX files are parsed on the server with `mammoth`.
- Text-based files can still be read directly in the browser for a faster flow.
- Summaries are generated locally through Ollama, so no OpenAI API key is required.
- If you see `Model "... " is not installed`, run `ollama pull <model-name>`.
- If you see an Ollama connection error, make sure the Ollama desktop app is running.
