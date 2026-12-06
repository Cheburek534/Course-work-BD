
const prisma = require('../../src/db');
const collectionService = require('../../src/services/collectionService');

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

describe('Collection Module Integration Tests', () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

  // Очищення лише тестової бази перед кожним тестом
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

  // 1. Створення колекції з віршами
  test('створює колекцію та додає до неї опубліковані вірші', async () => {
    const owner = await createUser('owner');
    const author = await createUser('author');

    const poem1 = await createPoem(author.userId);
    const poem2 = await createPoem(author.userId);

    const collection = await collectionService.createCollection({
      userId: owner.userId,
      title: 'Моя колекція',
      poemIds: [poem1.poemId, poem2.poemId],
    });

    expect(collection.title).toBe('Моя колекція');
    expect(collection.poems).toHaveLength(2);

    const savedCollection = await prisma.collection.findUnique({
      where: {
        collectionId: collection.collectionId,
      },
    });

    expect(savedCollection).not.toBeNull();
  });

  // 2. Відхилення неопублікованого вірша
  test('не створює колекцію з неопублікованим віршем', async () => {
    const owner = await createUser('owner');
    const author = await createUser('author');

    const draftPoem = await createPoem(author.userId, 'draft');

    await expect(
      collectionService.createCollection({
        userId: owner.userId,
        title: 'Некоректна колекція',
        poemIds: [draftPoem.poemId],
      })
    ).rejects.toThrow('не знайдені або не опубліковані');

    const count = await prisma.collection.count();

    expect(count).toBe(0);
  });

  // 3. Перевірка відкату транзакції
  test('скасовує створення колекції, якщо не вдалося додати вірші', async () => {
    const owner = await createUser('owner');
    const author = await createUser('author');

    const poem = await createPoem(author.userId);

    // Створюємо тестову функцію PostgreSQL,
    // яка штучно викликає помилку під час додавання вірша
    await prisma.$executeRawUnsafe(`
      CREATE OR REPLACE FUNCTION test_reject_collection_poem_insert()
      RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'Forced error for rollback test';
      END;
      $$ LANGUAGE plpgsql;
    `);

    await prisma.$executeRawUnsafe(`
      CREATE TRIGGER test_reject_collection_poem_insert
      BEFORE INSERT ON collection_poems
      FOR EACH ROW
      EXECUTE FUNCTION test_reject_collection_poem_insert();
    `);

    try {
      await expect(
        collectionService.createCollection({
          userId: owner.userId,
          title: 'Колекція для перевірки відкату',
          poemIds: [poem.poemId],
        })
      ).rejects.toThrow();

      const collectionCount = await prisma.collection.count();
      const relationCount = await prisma.collectionPoem.count();

      // Колекція та її зв'язки не повинні залишитися
      expect(collectionCount).toBe(0);
      expect(relationCount).toBe(0);
    } finally {
      // Видаляємо тестовий тригер і функцію
      await prisma.$executeRawUnsafe(`
        DROP TRIGGER IF EXISTS test_reject_collection_poem_insert
        ON collection_poems;
      `);

      await prisma.$executeRawUnsafe(`
        DROP FUNCTION IF EXISTS test_reject_collection_poem_insert();
      `);
    }
  });

  // 4. Оновлення колекції
  test('оновлює колекцію та замінює список віршів', async () => {
    const owner = await createUser('owner');
    const author = await createUser('author');

    const poem1 = await createPoem(author.userId);
    const poem2 = await createPoem(author.userId);

    const collection = await collectionService.createCollection({
      userId: owner.userId,
      title: 'Стара назва',
      poemIds: [poem1.poemId],
    });

    const updated = await collectionService.updateCollection({
      collectionId: collection.collectionId,
      userId: owner.userId,
      title: 'Нова назва',
      poemIds: [poem2.poemId],
    });

    expect(updated.title).toBe('Нова назва');
    expect(updated.poems).toHaveLength(1);
    expect(updated.poems[0].poemId).toBe(poem2.poemId);
  });

  // 5. Заборона зміни чужої колекції
  test('не дозволяє змінювати чужу колекцію', async () => {
    const owner = await createUser('owner');
    const anotherUser = await createUser('another');

    const collection = await collectionService.createCollection({
      userId: owner.userId,
      title: 'Особиста колекція',
    });

    await expect(
      collectionService.updateCollection({
        collectionId: collection.collectionId,
        userId: anotherUser.userId,
        title: 'Чужа назва',
      })
    ).rejects.toThrow('немає прав на її зміну');

    const savedCollection = await prisma.collection.findUnique({
      where: {
        collectionId: collection.collectionId,
      },
    });

    expect(savedCollection.title).toBe('Особиста колекція');
  });

  // 6. Видалення колекції та каскадне видалення зв'язків
  test('видаляє колекцію разом із її зв’язками', async () => {
    const owner = await createUser('owner');
    const author = await createUser('author');

    const poem = await createPoem(author.userId);

    const collection = await collectionService.createCollection({
      userId: owner.userId,
      title: 'Колекція для видалення',
      poemIds: [poem.poemId],
    });

    const result = await collectionService.deleteCollection({
      collectionId: collection.collectionId,
      userId: owner.userId,
    });

    expect(result.deleted).toBe(true);

    const collectionCount = await prisma.collection.count();
    const relationCount = await prisma.collectionPoem.count();

    expect(collectionCount).toBe(0);
    expect(relationCount).toBe(0);
  });

  // 7. Заборона видалення чужої колекції
  test('не дозволяє видаляти чужу колекцію', async () => {
    const owner = await createUser('owner');
    const anotherUser = await createUser('another');

    const collection = await collectionService.createCollection({
      userId: owner.userId,
      title: 'Чужа колекція',
    });

    await expect(
      collectionService.deleteCollection({
        collectionId: collection.collectionId,
        userId: anotherUser.userId,
      })
    ).rejects.toThrow('немає прав на її видалення');

    const savedCollection = await prisma.collection.findUnique({
      where: {
        collectionId: collection.collectionId,
      },
    });

    expect(savedCollection).not.toBeNull();
  });

  // 8. Отримання публічних колекцій із пагінацією
  test('повертає лише публічні колекції з кількістю віршів', async () => {
    const owner = await createUser('owner');
    const author = await createUser('author');

    const poem = await createPoem(author.userId);

    await collectionService.createCollection({
      userId: owner.userId,
      title: 'Публічна колекція 1',
      isPublic: true,
      poemIds: [poem.poemId],
    });

    await collectionService.createCollection({
      userId: owner.userId,
      title: 'Приватна колекція',
      isPublic: false,
    });

    await collectionService.createCollection({
      userId: owner.userId,
      title: 'Публічна колекція 2',
      isPublic: true,
      poemIds: [poem.poemId],
    });

    const result = await collectionService.getPublicCollectionsByUser({
      userId: owner.userId,
      page: 1,
      limit: 1,
    });

    expect(result.total).toBe(2);
    expect(result.collections).toHaveLength(1);
    expect(result.collections[0].isPublic).toBe(true);
    expect(result.collections[0]._count.poems).toBe(1);
  });
});
