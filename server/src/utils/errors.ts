import { STATUS_CODES } from 'node:http';

export class AppError extends Error {
  readonly statusCode: number;
  readonly details?: unknown;

  constructor(statusCode: number, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    if (details !== undefined) this.details = details;
    Error.captureStackTrace?.(this, AppError);
  }
}

export const badRequest = (message: string, details?: unknown): AppError =>
  new AppError(400, message, details);

export const unauthorized = (message = 'Требуется авторизация'): AppError => new AppError(401, message);

export const forbidden = (message = 'Недостаточно прав для выполнения операции'): AppError =>
  new AppError(403, message);

export const notFound = (message = 'Ресурс не найден'): AppError => new AppError(404, message);

export const conflict = (message: string): AppError => new AppError(409, message);

export const payloadTooLarge = (message: string): AppError => new AppError(413, message);

export const serviceUnavailable = (message: string): AppError => new AppError(503, message);

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export function statusText(statusCode: number): string {
  return STATUS_CODES[statusCode] ?? 'Error';
}
