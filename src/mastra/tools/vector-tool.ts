// src/mastra/tools/vector-tool.ts
import { createVectorQueryTool } from '@mastra/rag';
import { google } from '@ai-sdk/google';
export const vectorSearchTool = createVectorQueryTool({
  vectorStoreName: 'pgVector',
  indexName: 'berkshire_letters',
  model: google.textEmbeddingModel('text-embedding-004'),
});