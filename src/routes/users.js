import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/index.js';
import { auth, profileFields } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { textField, validate } from '../middleware/validate.js';
import { receiveImage, withImage } from '../services/fileService.js';
import passwordService from '../services/passwordService.js';
import { generateToken } from '../services/tokenService.js';

const router = Router();
const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const password = z.string().min(6).refine(value => Buffer.byteLength(value) <= 72, 'Максимум 72 байта UTF-8.');
const credentials = z.strictObject({ email, password: z.string().min(1).max(1024) });
const registration = z.strictObject({ name: textField(120), email, password, avatar: z.null().optional() });
const profile = registration.partial().extend({ oldPassword: z.string().min(1).max(1024).optional() });
const avatarUpload = receiveImage({ profile: true });

router.post('/auth/register', avatarUpload, validate(registration), async (req, res) => {
  const { name, email, password } = req.input;
  const passwordHash = await passwordService.hashPassword(password);
  const user = await withImage(req.file, async (avatar) => ({
    value: await prisma.user.create({ data: { name, email, passwordHash, avatar }, select: profileFields }),
  }));
  res.status(201).json({ token: generateToken(user.id), user });
});

router.post('/auth/login', validate(credentials), async (req, res) => {
  const { email, password } = req.input;
  const account = await prisma.user.findUnique({ where: { email }, select: { ...profileFields, passwordHash: true } });
  if (!account || Buffer.byteLength(password) > 72 || !await passwordService.comparePassword(password, account.passwordHash)) {
    throw new HttpError(401, 'Неверный email или пароль.');
  }
  const { passwordHash, ...user } = account;
  res.json({ token: generateToken(user.id), user });
});

router.get('/profile', auth, (req, res) => res.json(req.user));

router.patch('/profile', auth, avatarUpload, validate(profile, { patch: true }), async (req, res) => {
  const { password, oldPassword, ...changes } = req.input;
  if (Boolean(password) !== Boolean(oldPassword)) {
    throw new HttpError(400, 'Для смены пароля передайте password и oldPassword.');
  }
  if (req.file && changes.avatar === null) throw new HttpError(400, 'Выберите замену или удаление аватара.');

  const where = { id: req.user.id };
  let checkedHash;
  if (password) {
    const current = await prisma.user.findUniqueOrThrow({ where, select: { passwordHash: true } });
    checkedHash = current.passwordHash;
    if (Buffer.byteLength(oldPassword) > 72 || !await passwordService.comparePassword(oldPassword, checkedHash)) {
      throw new HttpError(403, 'Старый пароль неверен.');
    }
    changes.passwordHash = await passwordService.hashPassword(password);
  }

  const user = await withImage(req.file, (newName) => prisma.$transaction(async tx => {
    const current = await tx.user.findUniqueOrThrow({ where, select: { avatar: true, passwordHash: true } });
    if (checkedHash && current.passwordHash !== checkedHash) throw new HttpError(403, 'Старый пароль уже изменился.');
    if (newName) changes.avatar = newName;
    const value = await tx.user.update({ where, data: changes, select: profileFields });
    return { value, oldFile: changes.avatar !== undefined ? current.avatar : null };
  }));
  res.json(user);
});

export default router;
