import { randomBytes } from 'node:crypto';
import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { parse } from 'dotenv';

const env = new URL('../.env', import.meta.url);
try {
  await copyFile(new URL('../.env.example', import.meta.url), env, constants.COPYFILE_EXCL);
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
}

const source = await readFile(env, 'utf8');
if (!process.env.JWT_SECRET && !parse(source).JWT_SECRET) {
  const secret = randomBytes(48).toString('base64url');
  const remaining = source.split(/\r?\n/).filter(line => !/^\s*(?:export\s+)?JWT_SECRET\s*=/.test(line));
  await writeFile(env, remaining.join('\n').trimEnd() + '\nJWT_SECRET=' + secret + '\n');
}

// Первое подключение создаёт файл SQLite до применения миграций.
const { prisma } = await import('../src/config/index.js');
await prisma.$connect();
await prisma.$disconnect();
