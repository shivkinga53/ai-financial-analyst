// src/mastra/index.ts
import 'dotenv/config';
import { Mastra } from '@mastra/core';
import { PgVector } from '@mastra/pg';
import { ragAgent } from './agents/rag-agent.ts';
import { ingestWorkflow } from './workflows/ingest-workflow.ts';
const pgVector = new PgVector({
  connectionString: process.env.POSTGRES_CONNECTION_STRING!,
});
export const mastra = new Mastra({
  vectors: { pgVector },
  agents: { ragAgent },
  workflows: { 'ingest-berkshire-letters': ingestWorkflow },
});