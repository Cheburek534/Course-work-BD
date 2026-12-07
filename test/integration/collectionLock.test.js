
const prisma = require('../../src/db');
const { Pool } = require('pg');
const collectionService = require('../../src/services/collectionService');

const lockPool = new Pool({
  connectionString: process.env.TEST_DATABASE_URL,
});

describe('Collection FOR UPDATE Lock Tests', () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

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
    await lockPool.end();
    await prisma.$disconnect();
  });

  test('блокує оновлення колекції до завершення іншої транзакції', async () => {
    // Створюємо власника колекції
    const owner = await prisma.user.create({
      data: {
        username: 'lock_owner',
        email: 'lock_owner@example.com',
        passwordHash: 'test-password-hash',
      },
    });

    // Створюємо колекцію
    const collection = await collectionService.createCollection({
      userId: owner.userId,
      title: 'Початкова назва',
    });

    // Відкриваємо окреме підключення до PostgreSQL
    const client = await lockPool.connect();
    let transactionOpen = false;

    try {
      // Починаємо транзакцію та блокуємо колекцію
      await client.query('BEGIN');
      transactionOpen = true;

      await client.query(
        `SELECT collection_id
         FROM collections
         WHERE collection_id = $1
         FOR UPDATE`,
        [collection.collectionId]
      );

      // Запускаємо оновлення з іншого підключення через Prisma
      const updatePromise = collectionService.updateCollection({
        collectionId: collection.collectionId,
        userId: owner.userId,
        title: 'Оновлена назва',
      });

      // Перевіряємо, чи завершилося оновлення до зняття блокування
      const result = await Promise.race([
        updatePromise.then(
          () => 'completed',
          () => 'failed'
        ),
        new Promise((resolve) => {
          setTimeout(() => resolve('blocked'), 150);
        }),
      ]);

      expect(result).toBe('blocked');

      // Звільняємо блокування
      await client.query('COMMIT');
      transactionOpen = false;

      // Тепер оновлення повинно завершитися
      const updatedCollection = await updatePromise;

      expect(updatedCollection.title).toBe('Оновлена назва');
    } finally {
      // У разі помилки також звільняємо блокування
      if (transactionOpen) {
        await client.query('ROLLBACK');
      }

      client.release();
    }
  });
});
