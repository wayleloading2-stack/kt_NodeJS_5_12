import { prisma } from '../config/index.js';
import { verifyToken } from '../services/tokenService.js';
import { HttpError } from './errorHandler.js';

export const profileFields = { id: true, email: true, name: true, avatar: true, role: true, createdAt: true };

export async function auth(req, res, next) {
  const match = /^Bearer\s+(\S+)$/i.exec(req.get('Authorization') || '');
  if (!match) throw new HttpError(401, 'Требуется Bearer-токен.');
  let payload;
  try {
    payload = verifyToken(match[1]);
  } catch {
    throw new HttpError(401, 'Недействительный или просроченный токен.');
  }
  if (!Number.isInteger(payload.id) || payload.id <= 0 || payload.id > 2147483647) {
    throw new HttpError(401, 'Некорректный пользователь в токене.');
  }
  req.user = await prisma.user.findUnique({ where: { id: payload.id }, select: profileFields });
  if (!req.user) throw new HttpError(401, 'Пользователь не найден.');
  next();
}
