// src/utils/esm.ts
import { fileURLToPath } from 'url';
import { dirname } from 'path';

export function esmDir(metaUrl: string) {
  return dirname(fileURLToPath(metaUrl));
}
