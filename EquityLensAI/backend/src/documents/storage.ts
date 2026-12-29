import fs from 'node:fs/promises';
import path from 'node:path';
import { shouldUseMemoryPersistence } from '../db/persistence.js';

const memoryFiles = new Map<string, Buffer>();

function uploadRoot(): string {
  return path.resolve(process.cwd(), '.uploads');
}

export async function storePrivatePdf(userId: string, documentId: string, data: Buffer): Promise<string> {
  const storagePath = `${userId}/${documentId}.pdf`;
  if (shouldUseMemoryPersistence()) {
    memoryFiles.set(storagePath, data);
    return storagePath;
  }
  const full = path.join(uploadRoot(), storagePath);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, data);
  return storagePath;
}

export async function readPrivatePdf(storagePath: string): Promise<Buffer | null> {
  if (shouldUseMemoryPersistence()) {
    return memoryFiles.get(storagePath) ?? null;
  }
  try {
    return await fs.readFile(path.join(uploadRoot(), storagePath));
  } catch {
    return null;
  }
}

export function clearMemoryDocuments(): void {
  memoryFiles.clear();
}
