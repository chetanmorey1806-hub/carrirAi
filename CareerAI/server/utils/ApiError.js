export class ApiError extends Error {
  constructor(status, message, code = 'ERROR', details) {
    super(message);
    Object.assign(this, { status, code, details });
  }
}
export const notFound = (what = 'Resource') => new ApiError(404, `${what} not found`, 'NOT_FOUND');
export const badRequest = (msg, details) => new ApiError(422, msg, 'VALIDATION_ERROR', details);
