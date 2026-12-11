const prisma = require('../db');

const poemAuthorRepository = {
  // 1. INSERT (Транзакція): створення вірша разом із тегами
  async createPoemWithTags({ authorId, title, content, status, tagNames }) {
    return prisma.$transaction(async (tx) => {
      // Перевіряємо, що автор існує, активний (UserStatus) і не видалений (Soft Delete)
      const author = await tx.user.findFirst({
        where: { userId: authorId, status: 'active', deletedAt: null },
      });

      if (!author) {
        throw new Error('Автора не знайдено або обліковий запис деактивовано');
      }

      // Нормалізуємо теги та додаємо їх за 2 батч-запити замість циклу
      const uniqueTags = [
        ...new Set(tagNames.map((t) => t.trim().toLowerCase()).filter(Boolean)),
      ];

      let tagIds = [];
      if (uniqueTags.length > 0) {
        await tx.tag.createMany({
          data: uniqueTags.map((name) => ({ name })),
          skipDuplicates: true,
        });

        const tags = await tx.tag.findMany({
          where: { name: { in: uniqueTags } },
          select: { tagId: true },
        });
        tagIds = tags.map((t) => t.tagId);
      }

      // Створюємо вірш і прив'язуємо теги в проміжній таблиці poem_tags
      return tx.poem.create({
        data: {
          authorId,
          title,
          content,
          status,
          tags: {
            create: tagIds.map((tagId) => ({ tagId })),
          },
        },
        include: {
          author: { select: { userId: true, username: true } },
          tags: { include: { tag: true } },
        },
      });
    });
  },

  // 2. UPDATE (Оптимістичне блокування): оновлення вірша з перевіркою версії
  async updatePoem({ poemId, expectedVersion, title, content, status }) {
    return prisma.$transaction(async (tx) => {
      const poem = await tx.poem.findUnique({ where: { poemId } });

      if (!poem) {
        throw new Error('Вірш не знайдено');
      }

      if (poem.status === 'archived') {
        throw new Error('Архівований вірш не можна редагувати');
      }

      // Оновлюємо тільки якщо версія в БД збігається з expectedVersion
      const updated = await tx.poem.updateMany({
        where: {
          poemId,
          version: expectedVersion,
        },
        data: {
          ...(title !== undefined && { title }),
          ...(content !== undefined && { content }),
          ...(status !== undefined && { status }),
          version: { increment: 1 },
        },
      });

      // Якщо count === 0, інший користувач встиг оновити вірш раніше (race condition)
      if (updated.count === 0) {
        throw new Error('Конфлікт версій: вірш уже було змінено іншим запитом');
      }

      return tx.poem.findUnique({
        where: { poemId },
        include: { tags: { include: { tag: true } } },
      });
    });
  },

  // 3. DELETE (Soft Delete): м'яке видалення користувача через статус deleted та мітку deleted_at
  async softDeleteUser(userId) {
    const user = await prisma.user.findFirst({
      where: { userId, status: 'active', deletedAt: null },
    });

    if (!user) {
      throw new Error('Активного користувача не знайдено');
    }

    return prisma.user.update({
      where: { userId },
      data: {
        status: 'deleted',
        deletedAt: new Date(),
      },
      select: { userId: true, username: true, status: true, deletedAt: true },
    });
  },

  // 4.1 Простий SELECT №1: опубліковані вірші конкретного активного автора з пагінацією
  async getAuthorPoems({ authorId, limit = 10, offset = 0 }) {
    return prisma.poem.findMany({
      where: {
        authorId,
        status: 'published',
        author: { status: 'active', deletedAt: null },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
      include: {
        tags: { include: { tag: true } },
      },
    });
  },

  // 4.2 Простий SELECT №2: пошук опублікованих віршів за словом (ILIKE + JOIN з users)
  async searchPoems({ keyword, limit = 10, offset = 0 }) {
    return prisma.poem.findMany({
      where: {
        status: 'published',
        author: { status: 'active', deletedAt: null },
        OR: [
          { title: { contains: keyword, mode: 'insensitive' } },
          { content: { contains: keyword, mode: 'insensitive' } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
      include: {
        author: { select: { userId: true, username: true } },
      },
    });
  },

  // 5. Аналітичний SELECT ($queryRaw): топ-3 вірші за рейтингом у кожному тегу
  async getTopPoemsByTag(minReviews = 1) {
    return prisma.$queryRaw`
      WITH ranked_poems AS (
        SELECT
          t.tag_id AS "tagId",
          t.name AS "tagName",
          p.poem_id AS "poemId",
          p.title AS "poemTitle",
          COUNT(r.review_id)::int AS "reviewsCount",
          ROUND(AVG(r.rating)::numeric, 2)::float AS "avgRating",
          ROW_NUMBER() OVER (
            PARTITION BY t.tag_id
            ORDER BY AVG(r.rating) DESC, COUNT(r.review_id) DESC
          )::int AS "rankInTag"
        FROM tags t
        JOIN poem_tags pt ON t.tag_id = pt.tag_id
        JOIN poems p ON pt.poem_id = p.poem_id
        JOIN reviews r ON p.poem_id = r.poem_id
        WHERE p.status = 'published'
        GROUP BY t.tag_id, t.name, p.poem_id, p.title
        HAVING COUNT(r.review_id) >= ${minReviews}
      )
      SELECT *
      FROM ranked_poems
      WHERE "rankInTag" <= 3
      ORDER BY "tagName" ASC, "rankInTag" ASC;
    `;
  },
};

module.exports = poemAuthorRepository;
