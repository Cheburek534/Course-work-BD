
const prisma = require('../db');

const collectionRepository = {
  // 1. Транзакція: створення колекції разом із додаванням віршів
  async createCollectionWithPoems({
    userId,
    title,
    description = null,
    isPublic = true,
    poemIds = [],
  }) {
    return prisma.$transaction(async (tx) => {
      // Перевіряємо, чи існує активний власник колекції
      const owner = await tx.user.findFirst({
        where: {
          userId,
          deletedAt: null,
        },
      });

      if (!owner) {
        throw new Error('Активного користувача не знайдено');
      }

      // Перевіряємо, чи всі додані вірші існують та опубліковані
      if (poemIds.length > 0) {
        const publishedPoems = await tx.poem.findMany({
          where: {
            poemId: { in: poemIds },
            status: 'published',
          },
          select: {
            poemId: true,
          },
        });

        if (publishedPoems.length !== poemIds.length) {
          throw new Error(
            'Один або декілька віршів не знайдені або не опубліковані'
          );
        }
      }

      // Створюємо колекцію
      const collection = await tx.collection.create({
        data: {
          userId,
          title,
          description,
          isPublic,
        },
      });

      // Додаємо вірші до колекції
      if (poemIds.length > 0) {
        await tx.collectionPoem.createMany({
          data: poemIds.map((poemId) => ({
            collectionId: collection.collectionId,
            poemId,
          })),
        });
      }

      // Повертаємо створену колекцію разом із її віршами
      return tx.collection.findUnique({
        where: {
          collectionId: collection.collectionId,
        },
        include: {
          poems: {
            include: {
              poem: true,
            },
          },
        },
      });
    });
  },

  // 2. Оновлення колекції з блокуванням запису
  async updateCollection({
    collectionId,
    userId,
    title,
    description,
    isPublic,
    poemIds,
  }) {
    return prisma.$transaction(async (tx) => {
      // Блокуємо колекцію на час виконання транзакції
      const lockedCollection = await tx.$queryRaw`
        SELECT collection_id
        FROM collections
        WHERE collection_id = ${collectionId}
          AND user_id = ${userId}
        FOR UPDATE
      `;

      // Перевіряємо, чи знайдена колекція та чи належить вона користувачу
      if (lockedCollection.length === 0) {
        throw new Error(
          'Колекцію не знайдено або немає прав на її зміну'
        );
      }

      // Перевіряємо, чи власник колекції активний
      const owner = await tx.user.findFirst({
        where: {
          userId,
          deletedAt: null,
        },
      });

      if (!owner) {
        throw new Error('Активного користувача не знайдено');
      }

      // Формуємо об'єкт із полями, які потрібно оновити
      const updateData = {};

      if (title !== undefined) {
        updateData.title = title;
      }

      if (description !== undefined) {
        updateData.description = description;
      }

      if (isPublic !== undefined) {
        updateData.isPublic = isPublic;
      }

      // Перевіряємо новий список віршів
      if (poemIds !== undefined) {
        const publishedPoems = await tx.poem.findMany({
          where: {
            poemId: { in: poemIds },
            status: 'published',
          },
          select: {
            poemId: true,
          },
        });

        if (publishedPoems.length !== poemIds.length) {
          throw new Error(
            'Один або декілька віршів не знайдені або не опубліковані'
          );
        }

        updateData.updatedAt = new Date();
      }

      // Оновлюємо інформацію про колекцію
      if (Object.keys(updateData).length > 0) {
        await tx.collection.update({
          where: {
            collectionId,
          },
          data: updateData,
        });
      }

      // Якщо список передано, замінюємо всі зв'язки з віршами
      if (poemIds !== undefined) {
        await tx.collectionPoem.deleteMany({
          where: {
            collectionId,
          },
        });

        if (poemIds.length > 0) {
          await tx.collectionPoem.createMany({
            data: poemIds.map((poemId) => ({
              collectionId,
              poemId,
            })),
          });
        }
      }

      // Повертаємо оновлену колекцію
      return tx.collection.findUnique({
        where: {
          collectionId,
        },
        include: {
          poems: {
            include: {
              poem: true,
            },
          },
        },
      });
    });
  },

  // 3. Фізичне видалення колекції з перевіркою власника
  async deleteCollection({ collectionId, userId }) {
    const result = await prisma.collection.deleteMany({
      where: {
        collectionId,
        userId,
      },
    });

    if (result.count === 0) {
      throw new Error(
        'Колекцію не знайдено або немає прав на її видалення'
      );
    }

    return {
      deleted: true,
      collectionId,
    };
  },

  // 4. Отримання публічних колекцій користувача з пагінацією
  async getPublicCollectionsByUser({ userId, skip, take }) {
    return prisma.$transaction(async (tx) => {
      // Перевіряємо, чи існує активний користувач
      const owner = await tx.user.findFirst({
        where: {
          userId,
          deletedAt: null,
        },
        select: {
          userId: true,
        },
      });

      if (!owner) {
        throw new Error('Активного користувача не знайдено');
      }

      // Отримуємо колекції та загальну кількість записів
      const [collections, total] = await Promise.all([
        tx.collection.findMany({
          where: {
            userId,
            isPublic: true,
          },
          orderBy: {
            updatedAt: 'desc',
          },
          skip,
          take,
          include: {
            _count: {
              select: {
                poems: true,
              },
            },
          },
        }),

        tx.collection.count({
          where: {
            userId,
            isPublic: true,
          },
        }),
      ]);

      return {
        collections,
        total,
        skip,
        take,
      };
    });
  },
};

module.exports = collectionRepository;
