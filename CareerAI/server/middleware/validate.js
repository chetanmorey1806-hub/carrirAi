import { validationResult, param } from 'express-validator';
import { badRequest } from '../utils/ApiError.js';

/** Run express-validator chains, then fail with a field -> message map. */
export const validate = (...chains) => [
  ...chains.flat(),
  (req, res, next) => {
    const errors = validationResult(req);
    if (errors.isEmpty()) return next();
    const details = {};
    for (const e of errors.array()) details[e.path || 'form'] ??= e.msg;
    throw badRequest('Please check the highlighted fields', details);
  },
];
export const idParam = (name = 'id') => validate(param(name).isInt({ min: 1 }).withMessage('Invalid id').toInt());
