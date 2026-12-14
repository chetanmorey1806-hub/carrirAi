import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { SERVER_ROOT } from '../config/env.js';
import { badRequest } from '../utils/ApiError.js';

const ROOT = path.join(SERVER_ROOT, 'uploads');
const TYPES = {
  '.pdf': { mime: 'application/pdf', magic: (b) => b.subarray(0, 5).toString('latin1') === '%PDF-' },
  '.docx': { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', magic: (b) => b.readUInt32BE(0) === 0x504b0304 },
  '.jpg': { mime: 'image/jpeg', magic: (b) => b.readUInt16BE(0) === 0xffd8 },
  '.png': { mime: 'image/png', magic: (b) => b.readUInt32BE(0) === 0x89504e47 },
};
TYPES['.jpeg'] = TYPES['.jpg'];

/** Files stay in memory until their extension AND signature are verified. */
export const acceptFile = (field, maxMb, extensions) => [
  multer({ storage: multer.memoryStorage(), limits: { fileSize: maxMb * 1024 * 1024, files: 1 } }).single(field),
  (req, res, next) => {
    if (!req.file) throw badRequest('Please choose a file');
    const ext = path.extname(req.file.originalname).toLowerCase();
    const type = TYPES[ext];
    if (!extensions.includes(ext) || !type || req.file.size < 8 || !type.magic(req.file.buffer))
      throw badRequest(`Only valid ${extensions.join(', ')} files are accepted`);
    req.file.ext = ext;
    req.file.mimetype = type.mime;
    // multer decodes names as latin1; restore UTF-8
    req.file.originalname = Buffer.from(req.file.originalname, 'latin1').toString('utf8').slice(-190);
    next();
  },
];

export const filePath = (folder, name) => path.join(ROOT, folder, path.basename(name));
export async function storeFile(folder, file) {
  const name = `${randomUUID()}${file.ext}`;
  await fs.mkdir(path.join(ROOT, folder), { recursive: true });
  await fs.writeFile(filePath(folder, name), file.buffer, { mode: 0o600 });
  return name;
}
export const removeFile = (folder, name) => (name ? fs.rm(filePath(folder, name), { force: true }) : undefined);
export const mimeOf = (name) => TYPES[path.extname(name).toLowerCase()]?.mime ?? 'application/octet-stream';
