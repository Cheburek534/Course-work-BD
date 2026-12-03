const prisma = require('../src/db');

async function main() {
  await prisma.review.deleteMany();
  await prisma.collectionPoem.deleteMany();
  await prisma.collection.deleteMany();
  await prisma.poemTag.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.poem.deleteMany();
  await prisma.user.deleteMany();

  const yaroslav = await prisma.user.create({
    data: {
      username: 'yaroslav_poet',
      email: 'yaroslav@poetry.ua',
      passwordHash: 'hashed_pass_1',
      bio: 'Пишу український верлібр та драматичні поеми.',
    },
  });

  const nikita = await prisma.user.create({
    data: {
      username: 'nikita_reader',
      email: 'nikita@poetry.ua',
      passwordHash: 'hashed_pass_2',
      bio: 'Збираю антології сучасної поезії.',
    },
  });

  const tagVerlibr = await prisma.tag.create({ data: { name: 'верлібр' } });
  const tagLyric = await prisma.tag.create({ data: { name: 'лірика' } });

  const poem1 = await prisma.poem.create({
    data: {
      authorId: yaroslav.userId,
      title: 'Вечір над Дніпром',
      content: 'Тиша лягає на хвилі старого мосту...',
      status: 'published',
      viewsCount: 42,
      tags: {
        create: [{ tagId: tagVerlibr.tagId }, { tagId: tagLyric.tagId }],
      },
    },
  });

  const collection = await prisma.collection.create({
    data: {
      userId: nikita.userId,
      title: 'Осіння добірка',
      description: 'Найкращі вірші для вечірнього читання',
      isPublic: true,
      poems: {
        create: [{ poemId: poem1.poemId }],
      },
    },
  });

  await prisma.review.create({
    data: {
      poemId: poem1.poemId,
      userId: nikita.userId,
      rating: 5,
      comment: 'Дуже атмосферний ритм і точні образи.',
    },
  });

  console.log('Seed completed:', { yaroslav: yaroslav.username, collection: collection.title });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });