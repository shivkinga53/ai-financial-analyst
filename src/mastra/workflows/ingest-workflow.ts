import { createWorkflow, createStep } from "@mastra/core/workflows";
import { z } from "zod";
import fs from "fs/promises";
import path from "path";
import pdf from "pdf-parse";
import { MDocument } from "@mastra/rag";
import { embedMany } from "ai";
import { google } from "@ai-sdk/google";
import crypto from "crypto";
import { esmDir } from '../../utils/esm.ts';

const currentDir = esmDir(import.meta.url);
const projectRoot = path.resolve(currentDir, "..", "..", "..");
const documentsDir = path.join(projectRoot, "documents");

const ingestTriggerSchema = z.object({
	filePaths: z.array(z.string()).describe("List of PDF file names to ingest."),
});

const ingestOutputSchema = z.object({
	message: z.string().describe("A summary message of the ingestion process."),
});

export const ingestWorkflow = createWorkflow({
	id: "ingest-berkshire-letters",
	description:
		"Ingests Berkshire Hathaway shareholder letters into the vector store.",
	inputSchema: ingestTriggerSchema,
	outputSchema: ingestOutputSchema,
})
	.then(
		createStep({
			id: "ingest-documents-step",
			inputSchema: ingestTriggerSchema,
			outputSchema: ingestOutputSchema,
			execute: async ({ inputData }) => {
				const { mastra } = await import("../index.ts"); // Dynamic import to avoid circular dependency
				const { filePaths } = inputData;
				const vectorStore = mastra.getVector("pgVector");

				try {
					await vectorStore.createIndex({
						indexName: "berkshire_letters",
						dimension: 768,
						metric: "cosine",
					});
				} catch (error) {
					console.warn(
						`Index 'berkshire_letters' might already exist or failed to create:`,
						error
					);
				}

				for (const file of filePaths) {
					try {
						const filePath = path.join(documentsDir, file);
						const buffer = await fs.readFile(filePath);
						const data = await pdf(buffer);
						const text = data.text;

						const year = file.match(/\d{4}/)?.[0] || "unknown";
						const doc = MDocument.fromText(text, { source: file, year });

						const chunks = await doc.chunk({
							strategy: "recursive",
							maxSize: 512,
							overlap: 100,
							separators: ["\n\n", "\n", " "],
						});

						const { embeddings } = await embedMany({
							model: google.textEmbeddingModel("text-embedding-004"),
							values: chunks.map((chunk) => chunk.text),
						});

						console.log(
							`Generated embeddings for ${chunks.length} chunks from ${file}`
						);

						const ids = chunks.map((chunk, i) =>
							crypto.createHash("md5").update(chunk.text).digest("hex")
						);

						const metadata = chunks.map((chunk) => ({
							text: chunk.text,
							source: file,
							year: chunk.metadata?.year,
						}));

						await vectorStore.upsert({
							indexName: "berkshire_letters",
							vectors: embeddings,
							ids,
							metadata,
						});

						console.log(
							`Ingested and stored ${chunks.length} chunks from ${file}`
						);
					} catch (error) {
						console.error(`Failed to ingest ${file}:`, error);
					}
				}

				return {
					message: `Successfully ingested ${filePaths.length} documents.`,
				};
			},
		})
	)
	.commit(); // This is the new, required call to finalize the workflow
