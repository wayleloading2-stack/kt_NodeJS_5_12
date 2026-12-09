import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { fileTypeFromBuffer } from 'file-type';
import { filesDir } from '../config/index.js';
import { HttpError } from '../middleware/errorHandler.js';

const maxBytes = 5 * 1024 * 1024;
const extensions = new Map([['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp']]);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxBytes + 1, files: 1, fields: 24, fieldSize: 64 * 1024, parts: 26 },
});

export function receiveImage({ profile = false } = {}) {
  const fields = [{ name: 'image', maxCount: 1 }];
  if (profile) fields.push({ name: 'avatar', maxCount: 1 });
  const parse = upload.fields(fields);
  return (req, res, next) => {
    parse(req, res, (error) => {
      if (error) {
        const message = error.code === 'LIMIT_FILE_SIZE' ? 'Изображение превышает 5 МиБ.' : 'Некорректная multipart-форма или лишнее поле файла.';
        return next(new HttpError(400, message));
      }
      req.file = req.files?.image?.[0] ?? req.files?.avatar?.[0];
      next();
    });
  };
}

async function saveImage(file) {
  if (file.size > maxBytes) throw new HttpError(400, 'Изображение превышает 5 МиБ.');
  let detected;
  try {
    detected = await fileTypeFromBuffer(file.buffer);
  } catch {
    throw new HttpError(400, 'Не удалось определить формат файла.');
  }
  const extension = extensions.get(detected?.mime);
  if (!extension || detected.mime !== file.mimetype) {
    throw new HttpError(400, 'Разрешены JPEG, PNG и WebP. MIME-тип должен совпадать с содержимым.');
  }
  await mkdir(filesDir, { recursive: true });
  const name = randomUUID() + '.' + extension;
  try {
    await writeFile(path.join(filesDir, name), file.buffer, { flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST') await removeImage(name);
    throw error;
  }
  return name;
}

async function removeImage(name) {
  if (!name) return;
  await unlink(path.join(filesDir, path.basename(name))).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
}

// Ссылка на старый файл берётся в той же транзакции, что и изменение записи.
export async function withImage(file, commit) {
  const newName = file ? await saveImage(file) : undefined;
  let result;
  try {
    result = await commit(newName);
  } catch (error) {
    await removeImage(newName);
    throw error;
  }
  await removeImage(result.oldFile);
  return result.value;
}
