// src/mastra/workflows/ingest-workflow.ts
import { createWorkflow, createStep } from '@mastra/core/workflows';
import { z } from 'zod';
import fs from 'fs/promises';
import path from 'path';
import pdf from 'pdf-parse';
import { MDocument } from '@mastra/rag';
import { embedMany } from 'ai';
import { google } from '@ai-sdk/google';
import { fileURLToPath } from 'url';
import { mastra } from '../index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const documentsDir = path.join(__dirname, '..', '..', 'documents');

const ingestTriggerSchema = z.object({
  filePaths: z.array(z.string()).describe('List of PDF file names to ingest.'),
});

const ingestOutputSchema = z.object({
  message: z.string().describe('A summary message of the ingestion process.'),
});

export const ingestWorkflow = createWorkflow({
  id: 'ingest-berkshire-letters',
  triggerSchema: ingestTriggerSchema,
  steps: [ // Steps are defined as an array directly in the workflow config
    createStep({
      id: 'ingest-documents-step',
      inputSchema: ingestTriggerSchema, // Define input schema for the step
      outputSchema: ingestOutputSchema, // Define output schema for the step
      execute: async ({ inputData }) => {
        const { filePaths } = inputData;
        const vectorStore = mastra.getVector('pgVector');

        // Ensure to handle the case where the index might already exist or needs to be created
        // This might require a check or a specific upsert/create index method from your vector store
        try {
          await vectorStore.createIndex({
            indexName: 'berkshire_letters',
            dimension: 768,
            metric: 'cosine',
          });
        } catch (error) {
          // Log or handle error if index already exists or creation fails for other reasons
          console.warn(`Index 'berkshire_letters' might already exist or failed to create:`, error);
        }

        for (const file of filePaths) {
          try {
            const filePath = path.join(documentsDir, file);
            const buffer = await fs.readFile(filePath);
            const data = await pdf(buffer);
            const text = data.text;

            const doc = MDocument.fromText(text, { source: file, year: parseInt(file.match(/\d{4}/)?.[0] || 'unknown') });
            const chunks = await doc.chunk({
              strategy: 'recursive',
              size: 512,
              overlap: 100,
              separators: ['\n\n', '\n', ' '],
            });

            const embeddingModel = google.textEmbeddingModel('text-embedding-004');
            const { embeddings } = await embedMany({
              model: embeddingModel,
              values: chunks.map(chunk => chunk.text),
            });

            const metadatas = chunks.map((chunk) => ({
              text: chunk.text,
              source: file,
              year: chunk.metadata?.year,
              // Add any other relevant metadata here
            }));

            await vectorStore.upsert({
              indexName: 'berkshire_letters',
              vectors: embeddings,
              metadata: metadatas, // Corrected from 'metadatas' to 'metadata'
            });

            console.log(`Ingested and stored ${chunks.length} chunks from ${file}`);
          } catch (error) {
            console.error(`Failed to ingest ${file}:`, error);
          }
        }
        return { message: `Successfully ingested ${filePaths.length} documents.` };
      },
    }),
  ],
});