import { Stratus } from '@zcatalyst/stratus';
import type { Request } from 'express';
import { Readable } from 'stream';
import { initCatalystApp } from '../utils/catalystApp';
import {
  ALLOWED_ASSET_PREFIXES,
  MAX_IMAGE_BYTES,
  MAX_PDF_BYTES,
  STRATUS_BUCKET,
} from '../config/constants';
import { ApiError } from '../middleware/errorHandler';

export interface StorageDriver {
  putObject(key: string, buffer: Buffer, contentType: string): Promise<void>;
  getObjectStream(key: string): Promise<{ stream: Readable; contentType?: string }>;
  deleteObject(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
}

export function sanitizeObjectKey(rawKey: string): string {
  const normalized = rawKey.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized || normalized.includes('..') || normalized.includes('\0')) {
    throw new ApiError(400, 'INVALID_OBJECT_KEY', 'Invalid asset path');
  }
  const hasAllowedPrefix = ALLOWED_ASSET_PREFIXES.some((prefix) => normalized.startsWith(prefix));
  if (!hasAllowedPrefix) {
    throw new ApiError(400, 'INVALID_OBJECT_KEY', 'Asset key outside allowed directory prefixes');
  }
  return normalized;
}

export function sanitizeFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() || 'file';
  return base.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 120);
}

export function validateFileBuffer(
  buffer: Buffer,
  declaredMime: string,
  fileName: string,
  kind: 'pdf' | 'image' | 'certificate'
): { contentType: string; ext: string } {
  if (!buffer || buffer.length === 0) {
    throw new ApiError(400, 'EMPTY_FILE', 'Uploaded file is empty');
  }

  const lowerName = fileName.toLowerCase();
  const isPdfMagic = buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  const isPngMagic =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isJpegMagic =
    buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isWebpMagic =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (kind === 'pdf') {
    if (buffer.length > MAX_PDF_BYTES) {
      throw new ApiError(413, 'FILE_TOO_LARGE', 'PDF file exceeds the 10 MB limit');
    }
    if (!isPdfMagic || (declaredMime && !declaredMime.includes('pdf') && !lowerName.endsWith('.pdf'))) {
      throw new ApiError(400, 'INVALID_PDF', 'Only valid PDF files are accepted');
    }
    return { contentType: 'application/pdf', ext: '.pdf' };
  }

  if (kind === 'certificate' && isPdfMagic) {
    if (buffer.length > MAX_PDF_BYTES) {
      throw new ApiError(413, 'FILE_TOO_LARGE', 'Certificate file exceeds the 10 MB limit');
    }
    return { contentType: 'application/pdf', ext: '.pdf' };
  }

  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new ApiError(413, 'FILE_TOO_LARGE', 'Image file exceeds the 5 MB limit');
  }

  if (isPngMagic) return { contentType: 'image/png', ext: '.png' };
  if (isJpegMagic) return { contentType: 'image/jpeg', ext: '.jpg' };
  if (isWebpMagic) return { contentType: 'image/webp', ext: '.webp' };

  throw new ApiError(
    400,
    'INVALID_FILE_TYPE',
    kind === 'certificate'
      ? 'Unsupported certificate format. Upload PDF, PNG, JPEG, or WebP.'
      : 'Unsupported image format. Upload PNG, JPEG, or WebP.'
  );
}

export class CatalystStratusDriver implements StorageDriver {
  private readonly req: Request;

  constructor(req: Request) {
    this.req = req;
  }

  private async getBucket() {
    const app = await initCatalystApp(this.req, 'admin');
    const stratus = new Stratus(app);
    return stratus.bucket(STRATUS_BUCKET);
  }

  async putObject(key: string, buffer: Buffer, contentType: string): Promise<void> {
    const safeKey = sanitizeObjectKey(key);
    try {
      const bucket = await this.getBucket();
      await bucket.putObject(safeKey, buffer, {
        overwrite: 'true',
        contentType,
        contentLength: String(buffer.length),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('bucket') || msg.toLowerCase().includes('not found')) {
        throw new ApiError(
          503,
          'STRATUS_NOT_INITIALIZED',
          `Catalyst Stratus bucket "${STRATUS_BUCKET}" is not ready yet. Open Stratus once in the Zoho Catalyst Console and ensure bucket "${STRATUS_BUCKET}" exists.`,
          { originalError: msg }
        );
      }
      throw err;
    }
  }

  async getObjectStream(key: string): Promise<{ stream: Readable; contentType?: string }> {
    const safeKey = sanitizeObjectKey(key);
    const bucket = await this.getBucket();
    const stream = await bucket.getObject(safeKey);
    const contentType = safeKey.endsWith('.pdf')
      ? 'application/pdf'
      : safeKey.endsWith('.png')
        ? 'image/png'
        : safeKey.endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg';
    return { stream, contentType };
  }

  async deleteObject(key: string): Promise<void> {
    const safeKey = sanitizeObjectKey(key);
    const bucket = await this.getBucket();
    await bucket.deleteObject(safeKey);
  }

  async exists(key: string): Promise<boolean> {
    const safeKey = sanitizeObjectKey(key);
    try {
      const bucket = await this.getBucket();
      return await bucket.headObject(safeKey, { throwErr: false });
    } catch {
      return false;
    }
  }
}

export class MemoryStorageDriver implements StorageDriver {
  private readonly objects = new Map<string, { buffer: Buffer; contentType: string }>();

  async putObject(key: string, buffer: Buffer, contentType: string): Promise<void> {
    const safeKey = sanitizeObjectKey(key);
    this.objects.set(safeKey, { buffer: Buffer.from(buffer), contentType });
  }

  async getObjectStream(key: string): Promise<{ stream: Readable; contentType?: string }> {
    const safeKey = sanitizeObjectKey(key);
    const found = this.objects.get(safeKey);
    if (!found) {
      throw new ApiError(404, 'OBJECT_NOT_FOUND', 'Requested file was not found');
    }
    return { stream: Readable.from(found.buffer), contentType: found.contentType };
  }

  async deleteObject(key: string): Promise<void> {
    const safeKey = sanitizeObjectKey(key);
    this.objects.delete(safeKey);
  }

  async exists(key: string): Promise<boolean> {
    const safeKey = sanitizeObjectKey(key);
    return this.objects.has(safeKey);
  }
}
