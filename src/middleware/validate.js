import { z } from 'zod';
import { HttpError } from './errorHandler.js';

z.config(z.locales.ru());

export const textField = (max) => z.string().trim().min(1).max(max);

export function validate(schema, { patch = false } = {}) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body === undefined ? {} : req.body);
    if (!result.success) {
      const details = result.error.issues.map(({ path, message }) => ({ field: path.join('.'), message }));
      return res.status(400).json({ message: 'Проверьте поля запроса.', details });
    }
    if (patch && !req.file && Object.keys(result.data).length === 0) {
      throw new HttpError(400, 'Передайте хотя бы одно поле для изменения.');
    }
    req.input = result.data;
    next();
  };
}

export function parseId(req, res, next, raw) {
  const id = Number(raw);
  if (!/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(id) || id > 2147483647) {
    throw new HttpError(400, 'ID должен быть положительным целым числом в диапазоне Int.');
  }
  req.recordId = id;
  next();
}
