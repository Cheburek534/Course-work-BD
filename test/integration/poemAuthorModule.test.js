const prisma = require('../../src/db');
const { poemAuthorService } = require('../../src/services/poemAuthorService');

describe('Інтеграційні тести: модуль Автори, Вірші та Теги', () => {
  // Очищаємо тестову БД перед кожним тестом для повної ізоляції
  beforeEach(async () => {
    await prisma.review.deleteMany();
    await prisma.collectionPoem.deleteMany();
    await prisma.collection.deleteMany();
    await prisma.poemTag.deleteMany();
    await prisma.tag.deleteMany();
    await prisma.poem.deleteMany();
    await prisma.user.deleteMany();
  });

  // Закриваємо з'єднання з PostgreSQL після завершення всіх тестів
  afterAll(async () => {
    await prisma.$disconnect();
  });

  // Сценарій 1: транзакційне створення вірша з тегами + відкат при помилці
  test('1. Створює вірш разом із новими тегами в одній транзакції', async () => {
    const author = await prisma.user.create({
      data: {
        username: 'yaroslav_test',
        email: 'yaroslav@test.ua',
        passwordHash: 'hash123',
      },
    });

    const poem = await poemAuthorService.createPoem({
      authorId: author.userId,
      title: 'Нічний блюз',
      content: 'Ліхтарі відбиваються в мокрому асфальті...',
      status: 'published',
      tagNames: ['верлібр', 'місто', 'Верлібр'], // дублікат у різному регістрі має об'єднатися
    });

    expect(poem.poemId).toBeDefined();
    expect(poem.version).toBe(1);
    expect(poem.tags).toHaveLength(2);
    expect(poem.author.username).toBe('yaroslav_test');
  });

  test('1.1 Робить ROLLBACK транзакції, якщо автор не існує (теги не створюються)', async () => {
    await expect(
      poemAuthorService.createPoem({
        authorId: 99999,
        title: 'Неіснуючий автор',
        content: 'Текст вірша',
        tagNames: ['примарний_тег'],
      })
    ).rejects.toThrow('Автора не знайдено або обліковий запис деактивовано');

    const tagsCount = await prisma.tag.count();
    const poemsCount = await prisma.poem.count();
    expect(tagsCount).toBe(0);
    expect(poemsCount).toBe(0);
  });

  // Сценарій 2: оптимістичне блокування при оновленні
  test('2. Оновлює вірш, піднімає version і блокує застарілу версію (race condition)', async () => {
    const author = await prisma.user.create({
      data: { username: 'poet_opt', email: 'opt@test.ua', passwordHash: 'hash' },
    });

    const poem = await poemAuthorService.createPoem({
      authorId: author.userId,
      title: 'Чернетка',
      content: 'Початковий текст',
      status: 'draft',
    });

    // Перше оновлення з правильною version = 1 проходить успішно
    const updated = await poemAuthorService.updatePoem({
      poemId: poem.poemId,
      expectedVersion: 1,
      title: 'Опублікований вірш',
      status: 'published',
    });

    expect(updated.version).toBe(2);
    expect(updated.status).toBe('published');

    // Другий запит зі старою version = 1 отримує помилку конфлікту версій
    await expect(
      poemAuthorService.updatePoem({
        poemId: poem.poemId,
        expectedVersion: 1,
        content: 'Спроба перезаписати стару версію',
      })
    ).rejects.toThrow('Конфлікт версій');
  });

  // Сценарій 3: Soft Delete користувача
  test('3. Soft Delete деактивує користувача і приховує його вірші зі звичайних вибірок', async () => {
    const author = await prisma.user.create({
      data: { username: 'soft_user', email: 'soft@test.ua', passwordHash: 'hash' },
    });

    await poemAuthorService.createPoem({
      authorId: author.userId,
      title: 'Вірш перед видаленням',
      content: 'Текст вірша',
      status: 'published',
    });

    const deactivated = await poemAuthorService.deactivateUser(author.userId);
    expect(deactivated.status).toBe('deleted');
    expect(deactivated.deletedAt).not.toBeNull();

    // Звичайний SELECT не повертає вірші деактивованого автора
    const visiblePoems = await poemAuthorService.getAuthorPoems({ authorId: author.userId });
    expect(visiblePoems).toHaveLength(0);

    // Але сам запис у БД зберігся для історії та аналітики
    const userInDb = await prisma.user.findUnique({ where: { userId: author.userId } });
    expect(userInDb).not.toBeNull();
    expect(userInDb.status).toBe('deleted');
  });

  // Сценарій 4: два простих SELECT-запити
  test('4. Повертає опубліковані вірші автора (з пагінацією) та шукає за ключовим словом', async () => {
    const author = await prisma.user.create({
      data: { username: 'search_poet', email: 'search@test.ua', passwordHash: 'hash' },
    });

    await poemAuthorService.createPoem({
      authorId: author.userId,
      title: 'Світанок над морем',
      content: 'Хвилі шепочуть про свободу',
      status: 'published',
    });

    await poemAuthorService.createPoem({
      authorId: author.userId,
      title: 'Тихий вечір',
      content: 'Зорі запалюють небо',
      status: 'published',
    });

    await poemAuthorService.createPoem({
      authorId: author.userId,
      title: 'Секретна чернетка про море',
      content: 'Ще не готова',
      status: 'draft',
    });

    // SELECT №1: пагінація по 1 віршу
    const page1 = await poemAuthorService.getAuthorPoems({
      authorId: author.userId,
      limit: 1,
      offset: 0,
    });
    expect(page1).toHaveLength(1);

    // SELECT №2: пошук за словом "море" (draft не має потрапити у вибірку)
    const found = await poemAuthorService.searchPoems({ keyword: 'МОРЕ' });
    expect(found).toHaveLength(1);
    expect(found[0].title).toBe('Світанок над морем');
    expect(found[0].author.username).toBe('search_poet');
  });

  // Сценарій 5: складний аналітичний запит ($queryRaw)
  test('5. Аналітика: визначає топ-3 рейтингові вірші в кожному тегу', async () => {
    const author = await prisma.user.create({
      data: { username: 'top_author', email: 'top@test.ua', passwordHash: 'hash' },
    });
    const reviewer = await prisma.user.create({
      data: { username: 'critic', email: 'critic@test.ua', passwordHash: 'hash' },
    });

    const poemBest = await poemAuthorService.createPoem({
      authorId: author.userId,
      title: 'Шедевр',
      content: 'Текст 1',
      status: 'published',
      tagNames: ['філософія'],
    });

    const poemGood = await poemAuthorService.createPoem({
      authorId: author.userId,
      title: 'Добрий вірш',
      content: 'Текст 2',
      status: 'published',
      tagNames: ['філософія'],
    });

    await prisma.review.createMany({
      data: [
        { poemId: poemBest.poemId, userId: reviewer.userId, rating: 5, comment: 'Геніально' },
        { poemId: poemGood.poemId, userId: reviewer.userId, rating: 4, comment: 'Гарно' },
      ],
    });

    const analytics = await poemAuthorService.getTopPoemsByTag(1);

    expect(analytics).toHaveLength(2);
    expect(analytics[0]).toMatchObject({
      tagName: 'філософія',
      poemTitle: 'Шедевр',
      avgRating: 5,
      rankInTag: 1,
    });
    expect(analytics[1]).toMatchObject({
      tagName: 'філософія',
      poemTitle: 'Добрий вірш',
      avgRating: 4,
      rankInTag: 2,
    });
  });
});
