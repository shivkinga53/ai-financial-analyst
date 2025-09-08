// src/ingest.ts
import { mastra } from "./mastra/index.ts";
import fs from "fs/promises";
import path from "path";
import { esmDir } from './utils/esm.ts';

const currentDir = esmDir(import.meta.url);
const projectRoot = path.resolve(currentDir, "..");
const documentsDir = path.join(projectRoot, "documents");

async function triggerIngestion() {
	// Helpful debug log — remove when working
	console.log("Resolved paths:", { currentDir, projectRoot, documentsDir });

	// Ensure the documents directory exists (friendly error)
	try {
		await fs.access(documentsDir);
	} catch (err) {
		throw new Error(
			`Documents folder not found at ${documentsDir}. Create it and put your PDFs there (e.g. ${path.join(
				projectRoot,
				"documents",
				"2024.pdf"
			)}).`
		);
	}

	const files = await fs.readdir(documentsDir);
	const pdfFiles = files.filter(
		(file) => path.extname(file).toLowerCase() === ".pdf"
	);

	console.log(`Found ${pdfFiles.length} PDFs:`, pdfFiles);

	const workflow = mastra.getWorkflow("ingest-berkshire-letters");
	const run = await workflow.createRunAsync();

	// IMPORTANT: pass the input expected by the workflow
	await run.start({ inputData: { filePaths: pdfFiles } });

	console.log("Ingestion workflow started. Run ID:", run.runId);
}

triggerIngestion().catch((e) => {
	console.error(e);
	process.exit(1);
});
