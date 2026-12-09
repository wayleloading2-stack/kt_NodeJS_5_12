import { Router } from 'express';
import { prisma } from '../config/index.js';
import { auth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { parseId, validate } from '../middleware/validate.js';
import { receiveImage, withImage } from '../services/fileService.js';

// Товары и публикации подчиняются одним правилам доступа и работы с файлами.
export function resourceRouter({ model, ownerKey, schema, include, fields = data => data, present = value => value }) {
  const router = Router();
  router.param('id', parseId);
  const options = include ? { include } : {};
  const upload = receiveImage();

  async function editableRecord(tx, id, user) {
    const record = await tx[model].findUnique({ where: { id }, select: { [ownerKey]: true, image: true } });
    if (!record) throw new HttpError(404, 'Запись не найдена.');
    if (record[ownerKey] !== user.id && user.role !== 'ADMIN') throw new HttpError(403, 'Нет прав на эту запись.');
    return record;
  }

  router.get('/', async (req, res) => {
    const records = await prisma[model].findMany({ ...options, orderBy: { id: 'asc' } });
    res.json(records.map(present));
  });

  router.get('/:id', async (req, res) => {
    const record = await prisma[model].findUniqueOrThrow({ where: { id: req.recordId }, ...options });
    res.json(present(record));
  });

  router.post('/', auth, upload, validate(schema), async (req, res) => {
    const record = await withImage(req.file, async (image) => ({
      value: await prisma[model].create({
        data: { ...fields(req.input, false), image, [ownerKey]: req.user.id },
        ...options,
      }),
    }));
    res.status(201).json(present(record));
  });

  router.patch('/:id', auth, upload, validate(schema.partial(), { patch: true }), async (req, res) => {
    if (req.file && req.input.image === null) throw new HttpError(400, 'Выберите замену или удаление картинки.');
    const record = await withImage(req.file, newName => prisma.$transaction(async tx => {
      const current = await editableRecord(tx, req.recordId, req.user);
      const data = fields(req.input, true);
      if (newName) data.image = newName;
      const value = await tx[model].update({ where: { id: req.recordId }, data, ...options });
      return { value, oldFile: data.image !== undefined ? current.image : null };
    }));
    res.json(present(record));
  });

  router.delete('/:id', auth, async (req, res) => {
    await withImage(null, () => prisma.$transaction(async tx => {
      const current = await editableRecord(tx, req.recordId, req.user);
      await tx[model].delete({ where: { id: req.recordId } });
      return { oldFile: current.image };
    }));
    res.json({ message: 'Запись удалена.' });
  });

  return router;
}
