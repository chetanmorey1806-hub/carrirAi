import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';

export const notFoundHandler = (req, res) =>
  res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Endpoint not found' } });

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  let e = err;
  if (err instanceof multer.MulterError)
    e = new ApiError(422, err.code === 'LIMIT_FILE_SIZE' ? 'That file is too large' : 'Upload failed', 'UPLOAD_ERROR');
  else if (err.type === 'entity.parse.failed') e = new ApiError(400, 'Request body is not valid JSON', 'BAD_JSON');
  else if (err.type === 'entity.too.large') e = new ApiError(413, 'Request is too large', 'TOO_LARGE');
  else if (err.code === 'ER_DUP_ENTRY') e = new ApiError(409, 'That already exists', 'DUPLICATE');
  else if (err.code === 'ER_NO_REFERENCED_ROW_2') e = new ApiError(422, 'A linked record does not exist', 'VALIDATION_ERROR');

  if (!(e instanceof ApiError)) {
    console.error(`[${new Date().toISOString()}] ${req.method} ${req.path}`, err);
    e = new ApiError(500, 'Something went wrong. Please try again.', 'SERVER_ERROR');
  }
  res.status(e.status).json({ success: false, error: { code: e.code, message: e.message, details: e.details } });
}
