import Busboy from 'busboy';
import type { Request } from 'express';
import { ApiError } from '../middleware/errorHandler';

export interface ParsedMultipart {
  fields: Record<string, string>;
  file?: {
    fieldName: string;
    fileName: string;
    mimeType: string;
    buffer: Buffer;
  };
}

export function parseMultipartUpload(req: Request, maxBytes: number): Promise<ParsedMultipart> {
  return new Promise((resolve, reject) => {
    const contentType = req.headers['content-type'] || '';
    if (!contentType.includes('multipart/form-data')) {
      reject(new ApiError(400, 'INVALID_CONTENT_TYPE', 'Expected multipart/form-data upload'));
      return;
    }

    const fields: Record<string, string> = {};
    let fileResult: ParsedMultipart['file'];
    let aborted = false;

    const busboy = Busboy({
      headers: req.headers,
      limits: {
        files: 1,
        fileSize: maxBytes,
        fields: 30,
      },
    });

    busboy.on('field', (name, val) => {
      fields[name] = val;
    });

    busboy.on('file', (fieldName, stream, info) => {
      const chunks: Buffer[] = [];
      let total = 0;

      stream.on('data', (chunk: Buffer) => {
        total += chunk.length;
        if (total > maxBytes) {
          aborted = true;
          stream.resume();
          reject(
            new ApiError(
              413,
              'FILE_TOO_LARGE',
              `Uploaded file exceeds the ${(maxBytes / (1024 * 1024)).toFixed(0)} MB limit`
            )
          );
          return;
        }
        chunks.push(chunk);
      });

      stream.on('limit', () => {
        aborted = true;
        reject(
          new ApiError(
            413,
            'FILE_TOO_LARGE',
            `Uploaded file exceeds the ${(maxBytes / (1024 * 1024)).toFixed(0)} MB limit`
          )
        );
      });

      stream.on('end', () => {
        if (!aborted) {
          fileResult = {
            fieldName,
            fileName: info.filename || 'upload.bin',
            mimeType: info.mimeType || 'application/octet-stream',
            buffer: Buffer.concat(chunks),
          };
        }
      });
    });

    busboy.on('error', (err) => {
      if (!aborted) {
        reject(new ApiError(400, 'UPLOAD_PARSE_ERROR', err instanceof Error ? err.message : 'Invalid upload'));
      }
    });

    busboy.on('finish', () => {
      if (!aborted) {
        resolve({ fields, file: fileResult });
      }
    });

    req.pipe(busboy);
  });
}
