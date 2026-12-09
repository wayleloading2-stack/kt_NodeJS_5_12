import { z } from 'zod';
import { textField } from '../middleware/validate.js';
import { resourceRouter } from './resourceRouter.js';

const tags = z.preprocess(value => {
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch { return value; }
}, z.array(textField(80)).max(32));

const schema = z.strictObject({
  title: textField(240),
  content: z.string().max(60000).nullable().optional(),
  published: z.union([z.boolean(), z.enum(['true', 'false']).transform(value => value === 'true')]).optional(),
  tags: tags.optional(),
  image: z.null().optional(),
});

function postFields({ tags, ...data }, editing) {
  if (tags !== undefined) {
    const names = [...new Set(tags)];
    data.tags = {
      ...(editing ? { set: [] } : {}),
      connectOrCreate: names.map(name => ({ where: { name }, create: { name } })),
    };
  }
  return data;
}

export default resourceRouter({
  model: 'post',
  ownerKey: 'authorId',
  schema,
  include: { tags: { orderBy: { name: 'asc' } } },
  fields: postFields,
});
