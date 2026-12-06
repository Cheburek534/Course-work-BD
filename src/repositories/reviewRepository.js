
const prisma = require('../db');

const reviewRepository = {
  // 1. Створення відгуку з перевіркою умов
  async createReview({ poemId, userId, rating, comment }) {
    return prisma.$transaction(async (tx) => {
      // Перевіряємо, чи існує активний користувач
      const reviewer = await tx.user.findFirst({
        where: {
          userId,
          deletedAt: null,
        },
        select: {
          userId: true,
        },
      });

      if (!reviewer) {
        throw new Error('Активного користувача не знайдено');
      }

      // Перевіряємо, чи існує вірш
      const poem = await tx.poem.findUnique({
        where: {
          poemId,
        },
        select: {
          poemId: true,
          authorId: true,
          status: true,
        },
      });

      if (!poem || poem.status !== 'published') {
        throw new Error('Вірш не знайдено або він не опублікований');
      }

      // Забороняємо автору оцінювати власний вірш
      if (poem.authorId === userId) {
        throw new Error('Не можна залишати відгук на власний вірш');
      }

      // Створюємо відгук
      return tx.review.create({
        data: {
          poemId,
          userId,
          rating,
          comment,
        },
        include: {
          user: {
            select: {
              username: true,
            },
          },
        },
      });
    });
  },

  // 2. Отримання відгуків до конкретного вірша
  async getReviewsByPoem({ poemId }) {
    return prisma.review.findMany({
      where: {
        poemId,
      },
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        user: {
          select: {
            username: true,
          },
        },
      },
    });
  },
};

module.exports = reviewRepository;
