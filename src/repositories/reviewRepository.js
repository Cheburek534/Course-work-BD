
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

  // 3. Аналітичний запит: рейтинг авторів
  async getAuthorRanking({ minReviews = 1 } = {}) {
    return prisma.$queryRaw`
      WITH published_poems AS (
        SELECT
          poem_id,
          author_id
        FROM poems
        WHERE status = 'published'
      ),

      -- Обчислюємо середню оцінку та кількість відгуків автора
      author_rating_stats AS (
        SELECT
          pp.author_id,
          ROUND(AVG(r.rating)::numeric, 2) AS average_rating,
          COUNT(r.review_id)::int AS review_count
        FROM published_poems pp
        JOIN reviews r
          ON r.poem_id = pp.poem_id
        GROUP BY pp.author_id
        HAVING COUNT(r.review_id) >= ${minReviews}
      ),

      -- Обчислюємо популярність віршів у колекціях інших користувачів
      author_collection_stats AS (
        SELECT
          pp.author_id,
          COUNT(DISTINCT c.collection_id)::int AS collection_count,
          COUNT(*)::int AS poem_saves_count
        FROM published_poems pp
        JOIN collection_poems cp
          ON cp.poem_id = pp.poem_id
        JOIN collections c
          ON c.collection_id = cp.collection_id
        WHERE c.user_id <> pp.author_id
        GROUP BY pp.author_id
      )

      -- Формуємо підсумковий рейтинг авторів
      SELECT
        u.user_id AS "userId",
        u.username,
        ars.average_rating AS "averageRating",
        ars.review_count AS "reviewCount",
        COALESCE(acs.collection_count, 0)::int AS "collectionCount",
        COALESCE(acs.poem_saves_count, 0)::int AS "poemSavesCount",

        DENSE_RANK() OVER (
          ORDER BY
            ars.average_rating DESC,
            COALESCE(acs.collection_count, 0) DESC
        )::int AS rank

      FROM author_rating_stats ars

      JOIN users u
        ON u.user_id = ars.author_id

      LEFT JOIN author_collection_stats acs
        ON acs.author_id = ars.author_id

      WHERE u.deleted_at IS NULL

      ORDER BY rank, u.username
    `;
  },
};

module.exports = reviewRepository;
