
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
};

module.exports = collectionRepository;
