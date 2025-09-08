# Berkshire Hathaway Intelligence RAG Application Setup Guide

Hey there! I built this Retrieval-Augmented Generation (RAG) application using the Mastra framework to intelligently answer questions about Warren Buffett's investment philosophy based on Berkshire Hathaway's annual shareholder letters from 2019-2024. I opted for Google AI (Gemini models for the agent and text-embedding-004 for embeddings) for better integration and cost reasons. The app handles document ingestion, vector storage with PostgreSQL/pgvector, an AI agent with persistent memory, and tools for vector search. It's backend-focused, but you can extend it with Mastra's frontend for a chat interface.

This guide walks you through setting up and running the project on your machine. I assume you're familiar with Node.js and TypeScript; if not, check the prerequisites.

## Project Overview

- **What it does**: Ingests PDF shareholder letters, chunks and embeds them into a vector store, and uses a RAG agent to answer queries with citations and conversation memory.
- **Tech Stack**:
  - Framework: Mastra (for RAG, agents, workflows).
  - LLM/Embeddings: Google AI (Gemini-1.5-pro-latest and text-embedding-004 via `@ai-sdk/google`).
  - Vector DB: PostgreSQL with pgvector.
  - PDF Parsing: `pdf-parse` (with a fix for ESM compatibility).
  - Memory: LibSQL for persistent conversation storage.
  - Other: Zod for schemas, crypto for IDs, fs/path for file handling.
- **Project Structure**:
  ```
  .
  ├─ src
  │  └─ mastra
  │     ├─ agents
  │     │  └─ rag-agent.ts
  │     ├─ tools
  │     │  └─ vector-tool.ts
  │     ├─ workflows
  │     │  └─ ingest-workflow.ts
  │     ├─ index.ts
  │     └─ ingest.ts
  │  └─ utils
  │     └─ esm.ts  // Helper for ESM path resolution
  ├─ documents  // Place your PDFs here (create this folder)
  ├─ .env
  ├─ .gitignore
  ├─ package.json
  ├─ package-lock.json
  └─ README.md  // This file
  ```
- **Data Source**: Berkshire Hathaway letters (PDFs) from Google Drive. Download them and put in `/documents`.

## Prerequisites

- **Node.js**: v18+ (I used v20).
- **TypeScript**: Installed globally or via npm.
- **PostgreSQL**: v15+ with pgvector extension (see setup below).
- **Google AI API Key**: Get from Google Cloud Console (enable Vertex AI or Gemini API).
- **Visual Studio 2022** (Windows only): For building pgvector.
- **Dependencies**: Listed in `package.json` (e.g., `@mastra/core`, `@ai-sdk/google`, `pdf-parse`, etc.).
- **Hardware**: Decent machine for embedding generation (can be slow for many docs).

## Setup Steps

### 1. Clone the Repository
If you're starting from my code, clone it:
```
git clone https://github.com/shivkinga53/ai-financial-analyst.git
cd ai-financial-analyst
```

### 2. Install Dependencies
Run:
```
npm install
```
This installs Mastra packages, AI SDK, pdf-parse, etc. Use `npm install --legacy-peer-deps` if there are peer dependency issues.

### 3. Configure Environment Variables
Create or edit `.env` in the root:
```
GOOGLE_GENERATIVE_AI_API_KEY=your_google_ai_key_here
POSTGRES_CONNECTION_STRING=postgres://user:password@localhost:5432/your_db_name
```
- Replace with your Google API key.
- For Postgres: Use your connection string. Create a DB if needed (e.g., via psql: `CREATE DATABASE your_db_name;`).

### 4. Set Up PostgreSQL with pgvector
I used PostgreSQL for vector storage. Here's how I set it up:

- Install PostgreSQL: Download from https://www.postgresql.org/download/. I used v15 on Windows.
- **Windows-Specific (pgvector Build)**:
  1. Install Visual Studio 2022 (free Community edition). Select "Desktop development with C++" workload.
  2. Open Developer Command Prompt for VS 2022 as Admin.
  3. Clone pgvector:
     ```
     git clone https://github.com/pgvector/pgvector.git
     cd pgvector
     ```
  4. Build and install (adjust for your Postgres version):
     ```
     nmake /F Makefile.win
     nmake /F Makefile.win install
     ```
  5. In psql (or pgAdmin), connect to your DB and enable:
     ```
     CREATE EXTENSION IF NOT EXISTS vector;
     ```
  6. Verify:
     ```
     SELECT name, default_version, installed_version FROM pg_available_extensions WHERE name = 'vector';
     ```
- On macOS/Linux: Easier—use Homebrew (`brew install postgresql pgvector`) or build from source.
- Test connection: Run a simple query in your DB tool.

### 5. Fix pdf-parse for ESM Compatibility
`pdf-parse` is old and CommonJS-based, causing path errors in ESM (like "no such file or directory"). Here's my fix:
1. After `npm install pdf-parse`, go to `node_modules/pdf-parse/index.js`.
2. Change `var isDebugMode = true;` to `var isDebugMode = false;`.
This disables debug mode, which fixes the conflict. If you update the package, re-apply this.

### 6. Download Documents
- Get Berkshire letters (2019-2024 PDFs) from the Google.
- Place PDFs inside the `/documents` folder (e.g., `2019.pdf`, `2020.pdf`).

### 7. Ingest Documents
Run the ingestion script to process PDFs, chunk, embed, and store in vector DB:
```
node src/ingest.ts
```
- It reads PDFs from `/documents`, parses with `pdf-parse`, chunks with MDocument, embeds using Google text-embedding-004, and upserts to pgvector index "berkshire_letters".
- Logs progress; check for errors. First run creates the index (dimension 768, cosine metric).
- Re-run if you add more docs.

## Running the Application

### Start Mastra Playground
Mastra has a dev playground for testing:
```
npx mastra dev  // Or whatever command Mastra uses; check docs
```
- Access at http://localhost:4111.
- Test agent queries there.

### Interact with the Agent
- The agent (`berkshire-rag-agent`) uses Gemini-1.5-pro-latest and vector tool for RAG.
- In code, you can integrate via Mastra API, e.g., call the agent programmatically.
- For a full chat: Extend with Mastra's frontend (see their docs for streaming UI integration).

Example query in playground:
- "What does Warren Buffett think about cryptocurrency?"
It'll retrieve from vectors, respond with citations (year/source), and maintain memory for follow-ups.

## Testing

- **Document Processing**: Run ingestion; check console for chunk/embedding counts. Query DB for vectors.
- **Agent & Memory**: Ask sample questions; verify responses ground in letters, cite sources, and remember context.
- **Vector Search**: Use Mastra tools to test similarity search.
- Sample Tests:
  - Query: "What is Warren Buffett's investment philosophy?" → Expect comprehensive answer with quotes/citations.
  - Follow-up: "Can you elaborate on his views about diversification?" → Should reference prior context.
- Performance: Ingestion for 6 PDFs takes ~5-10 mins; queries <5s.

## Troubleshooting

- **Path Errors**: Ensure `/documents` exists; check ESM helper in `utils/esm.ts`.
- **Embedding Failures**: Verify Google API key; rate limits.
- **DB Issues**: Check connection string; ensure pgvector enabled.
- **Mastra Errors**: Refer to Mastra docs (my primary resource).
- If stuck, debug with console logs or Mastra playground.

## Deployment Notes

- Host on Vercel/Netlify for Node apps.
- Use managed Postgres (e.g., Supabase with pgvector).
- Set env vars in deployment platform.
- For production: Add monitoring, error handling per Mastra guides.

If you run into issues or want to extend (e.g., add frontend), hit me up! This was a fun build to master Mastra while adapting to Google AI. 🚀