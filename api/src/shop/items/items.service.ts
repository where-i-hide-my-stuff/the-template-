import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { audit } from '../../common/audit';
import { imageType } from './image-type';
import { type Page, pageQuery, toPage } from '../../common/page';
import { PrismaService } from '../../database/prisma.service';
import type { ItemEdit, ItemInput } from './item.dto';

const maxImageBytes = 2 * 1024 * 1024;
const withImage = { image: { select: { updatedAt: true } } } as const;
// imageVersion changes with the picture, so browsers do not show an old one
const present = <T extends { image: { updatedAt: Date } | null }>({ image, ...item }: T) => ({
  ...item,
  imageVersion: image ? image.updatedAt.getTime() : null,
});

@Injectable()
export class ItemsService {
  constructor(private db: PrismaService) {}

  async list(page: Page) {
    const rows = await this.db.item.findMany({ ...pageQuery(page, 'asc', {}), include: withImage });
    return toPage(rows.map(present), page);
  }

  async get(id: number) {
    const item = await this.db.item.findUnique({ where: { id }, include: withImage });
    if (!item) throw new NotFoundException();
    return present(item);
  }

  async image(id: number) {
    const image = await this.db.itemImage.findUnique({ where: { itemId: id } });
    if (!image) throw new NotFoundException();
    return image;
  }

  setImage(actorId: number, id: number, base64: string) {
    const data = Buffer.from(base64, 'base64');
    const type = imageType(data);
    if (!type)
      throw new BadRequestException({ code: 'WRONG_PICTURE_TYPE', message: 'Use a JPEG, PNG or WebP picture' });
    if (data.length > maxImageBytes)
      throw new BadRequestException({ code: 'PICTURE_TOO_LARGE', message: 'The picture is larger than 2 MB' });
    return this.db.$transaction(async (tx) => {
      if (!(await tx.item.findUnique({ where: { id } }))) throw new NotFoundException();
      await tx.itemImage.upsert({ where: { itemId: id }, create: { itemId: id, type, data }, update: { type, data } });
      await audit(tx, 'item.image', actorId, id);
      return { ok: true };
    });
  }

  removeImage(actorId: number, id: number) {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.itemImage.deleteMany({ where: { itemId: id } });
      if (!count) throw new NotFoundException();
      await audit(tx, 'item.image.deleted', actorId, id);
      return { ok: true };
    });
  }

  // Each change and its audit entry are saved together
  create(actorId: number, data: ItemInput) {
    return this.db.$transaction(async (tx) => {
      const item = await tx.item.create({ data, include: withImage });
      await audit(tx, 'item.created', actorId, item.id);
      return present(item);
    });
  }

  update(actorId: number, id: number, { version, ...data }: ItemEdit) {
    return this.db.$transaction(async (tx) => {
      // Only save if nobody changed the item since it was loaded
      const { count } = await tx.item.updateMany({
        where: { id, version },
        data: { ...data, version: { increment: 1 } },
      });
      if (!count)
        throw new ConflictException({
          code: 'ITEM_CHANGED',
          message: 'Item was changed or deleted. Reload and try again.',
        });
      await audit(tx, 'item.updated', actorId, id);
      return present(await tx.item.findUniqueOrThrow({ where: { id }, include: withImage }));
    });
  }

  remove(actorId: number, id: number, version: number) {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.item.deleteMany({ where: { id, version } });
      if (!count) {
        if (!(await tx.item.findUnique({ where: { id } }))) throw new NotFoundException();
        throw new ConflictException({
          code: 'ITEM_CHANGED',
          message: 'Item was changed or deleted. Reload and try again.',
        });
      }
      await audit(tx, 'item.deleted', actorId, id);
      return { ok: true };
    });
  }
}
