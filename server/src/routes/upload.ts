import type { FastifyPluginAsync, preHandlerHookHandler } from 'fastify';
import { uploadRouteSchema } from '../schemas/upload.js';
import { ALLOWED_IMAGE_MIME_TYPES } from '../services/storage.service.js';
import { AppError, badRequest, serviceUnavailable } from '../utils/errors.js';

function errorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code : undefined;
}

export const uploadRoutes: FastifyPluginAsync = async (app) => {
  const adminOnly: preHandlerHookHandler[] = [app.authenticate, app.requireRole('admin')];
  const maxSizeMb = app.config.MAX_UPLOAD_MB;

  app.post(
    '/api/upload',
    {
      schema: uploadRouteSchema,
      preHandler: adminOnly,

      validatorCompiler: () => () => true,
    },
    async (request, reply) => {
      const storage = app.storage;
      if (!storage) {
        throw serviceUnavailable(
          'Загрузка изображений не настроена: задайте SUPABASE_URL и SUPABASE_KEY на сервере',
        );
      }
      if (!request.isMultipart()) {
        throw badRequest('Ожидается multipart/form-data с файлом в поле "file"');
      }

      const mapMultipartError = (error: unknown): unknown => {
        const code = errorCode(error);
        if (code === 'FST_REQ_FILE_TOO_LARGE') {
          return new AppError(413, `Файл слишком большой. Максимальный размер: ${maxSizeMb} МБ`);
        }
        if (code === 'FST_FILES_LIMIT') {
          return badRequest('Можно загрузить только один файл за запрос');
        }
        if (code === 'FST_INVALID_MULTIPART_CONTENT_TYPE') {
          return badRequest('Ожидается multipart/form-data с файлом в поле "file"');
        }
        return error;
      };

      let part;
      try {
        part = await request.file();
      } catch (error) {
        throw mapMultipartError(error);
      }

      if (!part) {
        throw badRequest('Файл не передан: добавьте поле "file"');
      }
      if (part.fieldname !== 'file') {
        part.file.resume();
        throw badRequest('Файл должен быть передан в поле "file"');
      }
      if (!ALLOWED_IMAGE_MIME_TYPES.has(part.mimetype)) {
        part.file.resume();
        throw badRequest('Неподдерживаемый формат файла. Допустимы: JPEG, PNG, WebP, GIF');
      }

      let buffer: Buffer;
      try {
        buffer = await part.toBuffer();
      } catch (error) {
        throw mapMultipartError(error);
      }
      if (buffer.length === 0) {
        throw badRequest('Файл пустой');
      }

      const uploaded = await storage.uploadImage({
        buffer,
        mimetype: part.mimetype,
        filename: part.filename,
      });

      return reply.code(201).send({
        url: uploaded.url,
        path: uploaded.path,
        bucket: uploaded.bucket,
        content_type: part.mimetype,
        size: buffer.length,
      });
    },
  );
};
