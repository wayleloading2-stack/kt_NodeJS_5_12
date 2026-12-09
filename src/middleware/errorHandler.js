import { Prisma } from '@prisma/client';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof HttpError) return res.status(error.status).json({ message: error.message });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Некорректный JSON.' });
  if (error.type === 'entity.too.large') return res.status(400).json({ message: 'Слишком большой запрос.' });
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') return res.status(400).json({ message: 'Такое значение уже используется.' });
    if (error.code === 'P2025') return res.status(404).json({ message: 'Запись не найдена.' });
  }
  if (error.status === 404) return res.status(404).json({ message: 'Файл не найден.' });
  console.error(error);
  res.status(500).json({ message: 'Внутренняя ошибка сервера.' });
}
