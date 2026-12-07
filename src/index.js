const prisma = require('./db');
const { poemAuthorService } = require('./services/poemAuthorService');
const reviewService = require('./services/reviewService');

async function main() {
  console.log('=== Платформа публікації поезії (Course-work-BD) ===\n');

  // Перевірка підключення та базова статистика БД
  const [usersCount, poemsCount, tagsCount, collectionsCount, reviewsCount] =
    await Promise.all([
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.poem.count(),
      prisma.tag.count(),
      prisma.collection.count(),
      prisma.review.count(),
    ]);

  console.log('Статистика БД:');
  console.log(
    `Активних користувачів: ${usersCount} | Віршів: ${poemsCount} | Тегів: ${tagsCount} | Збірок: ${collectionsCount} | Відгуків: ${reviewsCount}\n`
  );

  //Ярослав: топ-3 вірші за рейтингом у кожному тегу
  const topByTag = await poemAuthorService.getTopPoemsByTag(1);
  console.log('Топ-3 вірші за рейтингом у кожному тегу:');
  console.table(topByTag);

  //Нікіта: загальний рейтинг авторів
  const authorRanking = await reviewService.getAuthorRanking({ minReviews: 1 });
  console.log('Рейтинг авторів платформи:');
  console.table(authorRanking);
}

main()
  .catch((err) => {
    console.error('Помилка виконання:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });