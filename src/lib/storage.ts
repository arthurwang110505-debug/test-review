import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { config } from "./config";

export interface StorageAdapter {
  putObject(key: string, data: Buffer): Promise<void>;
  getObject(key: string): Promise<Buffer>;
  deleteObject(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
}

/**
 * Resolves a storage key safely inside the private storage directory.
 * Never stores files under `public/` so PDFs can never be fetched via unauthenticated static URLs.
 */
function resolveSafeLocalPath(key: string): string {
  const cleaned = key.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!cleaned || cleaned.includes("..")) {
    throw new Error("Invalid storage key");
  }
  const baseDir = path.resolve(config.storageLocalDir);
  const fullPath = path.resolve(baseDir, cleaned);
  if (!fullPath.startsWith(baseDir + path.sep)) {
    throw new Error("Storage key escapes root directory");
  }
  return fullPath;
}

class LocalPrivateStorage implements StorageAdapter {
  async putObject(key: string, data: Buffer): Promise<void> {
    const fullPath = resolveSafeLocalPath(key);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, data);
  }

  async getObject(key: string): Promise<Buffer> {
    const fullPath = resolveSafeLocalPath(key);
    return fs.readFile(fullPath);
  }

  async deleteObject(key: string): Promise<void> {
    const fullPath = resolveSafeLocalPath(key);
    try {
      await fs.unlink(fullPath);
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
        throw err;
      }
    }
  }

  async exists(key: string): Promise<boolean> {
    const fullPath = resolveSafeLocalPath(key);
    try {
      await fs.access(fullPath);
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Extension point for private S3-compatible object storage (Cloudflare R2, AWS S3, GCS, MinIO).
 * Install `@aws-sdk/client-s3` and implement these methods using `S3_ENDPOINT`, `S3_BUCKET`,
 * `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` when deploying multi-instance cloud environments.
 */
class S3PlaceholderStorage implements StorageAdapter {
  private fail(): never {
    throw new Error(
      "STORAGE_DRIVER=s3 需安裝 @aws-sdk/client-s3 並於 src/lib/storage.ts 啟用 S3 連線設定（詳見 README.md）。"
    );
  }
  async putObject(): Promise<void> {
    this.fail();
  }
  async getObject(): Promise<Buffer> {
    this.fail();
  }
  async deleteObject(): Promise<void> {
    this.fail();
  }
  async exists(): Promise<boolean> {
    this.fail();
  }
}

let cachedAdapter: StorageAdapter | null = null;

export function getStorage(): StorageAdapter {
  if (!cachedAdapter) {
    cachedAdapter =
      config.storageDriver === "s3"
        ? new S3PlaceholderStorage()
        : new LocalPrivateStorage();
  }
  return cachedAdapter;
}

export function generatePdfStorageKey(
  kind: "question" | "answer",
  academicYear: number
): string {
  const randomId = crypto.randomUUID();
  return `${academicYear}/${kind}/${randomId}.pdf`;
}

export function isValidPdfBuffer(buffer: Buffer): boolean {
  if (buffer.length < 5) return false;
  // Standard PDF magic header: %PDF-
  return (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  );
}

export function sanitizeDownloadFilename(name: string, fallback: string): string {
  const stripped = name
    .replace(/[\r\n"\\/:*?<>|]/g, "_")
    .trim()
    .slice(0, 120);
  const base = stripped || fallback;
  return base.toLowerCase().endsWith(".pdf") ? base : `${base}.pdf`;
}
