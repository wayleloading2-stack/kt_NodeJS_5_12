import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

export const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || Buffer.byteLength(jwtSecret) < 32) {
  throw new Error('Для JWT_SECRET нужно минимум 32 байта. При первой установке выполните npm run setup.');
}

export const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Некорректный PORT.');
export const filesDir = fileURLToPath(new URL('../../files/', import.meta.url));
export const prisma = new PrismaClient();
