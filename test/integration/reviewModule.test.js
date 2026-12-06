
const prisma = require('../../src/db');
const reviewService = require('../../src/services/reviewService');

// Створення тестового користувача
async function createUser(label) {
  const suffix = `${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;

  return prisma.user.create({
    data: {
      username: `${label}_${suffix}`,
      email: `${label}_${suffix}@example.com`,
      passwordHash: 'test-password-hash',
    },
  });
}

// Створення тестового вірша
async function createPoem(authorId, status = 'published') {
  return prisma.poem.create({
    data: {
      authorId,
      title: 'Тестовий вірш',
      content: 'Текст тестового вірша',
      status,
    },
  });
}

describe('Review Module Integration Tests', () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

  // Очищення тестової бази перед кожним тестом
  beforeEach(async () => {
    await prisma.review.deleteMany();
    await prisma.collectionPoem.deleteMany();
    await prisma.collection.deleteMany();
    await prisma.poemTag.deleteMany();
    await prisma.tag.deleteMany();
    await prisma.poem.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  // 1. Створення відгуку
  test('створює відгук для опублікованого вірша', async () => {
    const author = await createUser('author');
    const reviewer = await createUser('reviewer');

    const poem = await createPoem(author.userId);

    const review = await reviewService.createReview({
      poemId: poem.poemId,
      userId: reviewer.userId,
      rating: 5,
      comment: 'Чудовий вірш!',
    });

    expect(review.rating).toBe(5);
    expect(review.comment).toBe('Чудовий вірш!');
    expect(review.user.username).toBe(reviewer.username);
  });

  // 2. Заборона відгуку на власний вірш
  test('не дозволяє автору оцінювати власний вірш', async () => {
    const author = await createUser('author');
    const poem = await createPoem(author.userId);

    await expect(
      reviewService.createReview({
        poemId: poem.poemId,
        userId: author.userId,
        rating: 5,
        comment: 'Власний відгук',
      })
    ).rejects.toThrow('власний вірш');

    const count = await prisma.review.count();

    expect(count).toBe(0);
  });

  // 3. Заборона відгуку на неопублікований вірш
  test('не дозволяє залишати відгук на чернетку', async () => {
    const author = await createUser('author');
    const reviewer = await createUser('reviewer');

    const poem = await createPoem(author.userId, 'draft');

    await expect(
      reviewService.createReview({
        poemId: poem.poemId,
        userId: reviewer.userId,
        rating: 4,
        comment: 'Тестовий відгук',
      })
    ).rejects.toThrow('не опублікований');

    expect(await prisma.review.count()).toBe(0);
  });

  // 4. Заборона повторного відгуку
  test('не дозволяє одному користувачу залишати повторний відгук', async () => {
    const author = await createUser('author');
    const reviewer = await createUser('reviewer');

    const poem = await createPoem(author.userId);

    const reviewData = {
      poemId: poem.poemId,
      userId: reviewer.userId,
      rating: 5,
      comment: 'Перший відгук',
    };

    await reviewService.createReview(reviewData);

    await expect(
      reviewService.createReview({
        ...reviewData,
        rating: 4,
        comment: 'Повторний відгук',
      })
    ).rejects.toThrow();

    expect(await prisma.review.count()).toBe(1);
  });

  // 5. Перевірка обмеження CHECK у PostgreSQL
  test('база даних забороняє рейтинг поза межами 1–5', async () => {
    const author = await createUser('author');
    const reviewer = await createUser('reviewer');

    const poem = await createPoem(author.userId);

    await expect(
      prisma.review.create({
        data: {
          poemId: poem.poemId,
          userId: reviewer.userId,
          rating: 6,
          comment: 'Некоректний рейтинг',
        },
      })
    ).rejects.toThrow();

    expect(await prisma.review.count()).toBe(0);
  });

  // 6. Отримання відгуків у порядку від найновіших
  test('повертає відгуки у правильному порядку', async () => {
    const author = await createUser('author');
    const reviewer1 = await createUser('reviewer1');
    const reviewer2 = await createUser('reviewer2');

    const poem = await createPoem(author.userId);

    const olderReview = await reviewService.createReview({
      poemId: poem.poemId,
      userId: reviewer1.userId,
      rating: 4,
      comment: 'Старіший відгук',
    });

    const newerReview = await reviewService.createReview({
      poemId: poem.poemId,
      userId: reviewer2.userId,
      rating: 5,
      comment: 'Новіший відгук',
    });

    // Встановлюємо контрольовані дати для перевірки сортування
    await prisma.review.update({
      where: {
        reviewId: olderReview.reviewId,
      },
      data: {
        createdAt: new Date('2026-01-01T10:00:00.000Z'),
      },
    });

    await prisma.review.update({
      where: {
        reviewId: newerReview.reviewId,
      },
      data: {
        createdAt: new Date('2026-01-02T10:00:00.000Z'),
      },
    });

    const reviews = await reviewService.getReviewsByPoem({
      poemId: poem.poemId,
    });

    expect(reviews).toHaveLength(2);
    expect(reviews[0].reviewId).toBe(newerReview.reviewId);
    expect(reviews[1].reviewId).toBe(olderReview.reviewId);
    expect(reviews[0].user.username).toBe(reviewer2.username);
  });

  // 7. Аналітичний рейтинг авторів
  test('правильно розраховує рейтинг автора та популярність його віршів', async () => {
    const author = await createUser('author');
    const reviewer1 = await createUser('reviewer1');
    const reviewer2 = await createUser('reviewer2');
    const reviewer3 = await createUser('reviewer3');
    const reader1 = await createUser('reader1');
    const reader2 = await createUser('reader2');

    const poem1 = await createPoem(author.userId);
    const poem2 = await createPoem(author.userId);

    // Створюємо три відгуки з оцінками 5, 4 і 3
    await reviewService.createReview({
      poemId: poem1.poemId,
      userId: reviewer1.userId,
      rating: 5,
      comment: 'Чудово!',
    });

    await reviewService.createReview({
      poemId: poem1.poemId,
      userId: reviewer2.userId,
      rating: 4,
      comment: 'Добре!',
    });

    await reviewService.createReview({
      poemId: poem2.poemId,
      userId: reviewer3.userId,
      rating: 3,
      comment: 'Непогано!',
    });

    // Створюємо дві колекції інших користувачів
    const collection1 = await prisma.collection.create({
      data: {
        userId: reader1.userId,
        title: 'Колекція першого читача',
      },
    });

    const collection2 = await prisma.collection.create({
      data: {
        userId: reader2.userId,
        title: 'Колекція другого читача',
      },
    });

    // У першій колекції два вірші автора
    await prisma.collectionPoem.createMany({
      data: [
        {
          collectionId: collection1.collectionId,
          poemId: poem1.poemId,
        },
        {
          collectionId: collection1.collectionId,
          poemId: poem2.poemId,
        },
        {
          collectionId: collection2.collectionId,
          poemId: poem1.poemId,
        },
      ],
    });

    const ranking = await reviewService.getAuthorRanking({
      minReviews: 2,
    });

    expect(ranking).toHaveLength(1);
    expect(ranking[0].userId).toBe(author.userId);
    expect(ranking[0].username).toBe(author.username);
    expect(Number(ranking[0].averageRating)).toBe(4);
    expect(ranking[0].reviewCount).toBe(3);
    expect(ranking[0].collectionCount).toBe(2);
    expect(ranking[0].poemSavesCount).toBe(3);
    expect(ranking[0].rank).toBe(1);

    // Перевіряємо фільтр мінімальної кількості відгуків
    const emptyRanking = await reviewService.getAuthorRanking({
      minReviews: 4,
    });

    expect(emptyRanking).toHaveLength(0);
  });
});
