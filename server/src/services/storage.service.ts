import { randomUUID } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppConfig } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const EXTENSION_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export interface UploadImageInput {
  buffer: Buffer;
  mimetype: string;
  filename: string;
}

export interface UploadImageResult {
  url: string;
  path: string;
  bucket: string;
}

export class StorageService {
  private readonly client: SupabaseClient;

  constructor(
    url: string,
    key: string,
    private readonly bucket: string,
  ) {
    this.client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async uploadImage(input: UploadImageInput): Promise<UploadImageResult> {
    const extension = EXTENSION_BY_MIME[input.mimetype] ?? 'bin';
    const now = new Date();
    const folder = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const objectPath = `${folder}/${randomUUID()}.${extension}`;

    const { error } = await this.client.storage.from(this.bucket).upload(objectPath, input.buffer, {
      contentType: input.mimetype,
      cacheControl: '31536000',
      upsert: false,
    });

    if (error) {
      throw new AppError(502, 'Не удалось загрузить файл в Supabase Storage', {
        reason: error.message,
      });
    }

    const { data } = this.client.storage.from(this.bucket).getPublicUrl(objectPath);
    return { url: data.publicUrl, path: objectPath, bucket: this.bucket };
  }
}

export function createStorageService(config: AppConfig): StorageService | null {
  if (!config.SUPABASE_URL || !config.SUPABASE_KEY) {
    return null;
  }
  return new StorageService(config.SUPABASE_URL, config.SUPABASE_KEY, config.SUPABASE_STORAGE_BUCKET);
}
