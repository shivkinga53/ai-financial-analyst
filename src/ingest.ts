// src/ingest.ts

import { mastra } from './mastra/index.ts';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const documentsDir = path.join(__dirname, '..', 'documents');

async function triggerIngestion() {
  const files = await fs.readdir(documentsDir);
  const pdfFiles = files.filter(file => path.extname(file) === '.pdf');

  console.log(`Starting ingestion workflow for ${pdfFiles.length} files...`);

  const workflow = mastra.getWorkflow('ingest-berkshire-letters');
  const run = await workflow.createRunAsync();

  console.log('Ingestion workflow triggered. Run ID:', run.runId);
}

triggerIngestion().catch(console.error);