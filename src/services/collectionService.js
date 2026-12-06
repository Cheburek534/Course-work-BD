
const collectionRepository = require('../repositories/collectionRepository');

const collectionService = {
  // Створення колекції з попередньою перевіркою даних
  async createCollection(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Дані колекції мають бути об’єктом');
    }

    const {
      userId,
      title,
      description = null,
      isPublic = true,
      poemIds = [],
    } = data;

    // Перевірка ID власника
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error('Некоректний ID користувача');
    }

    // Перевірка назви колекції
    if (typeof title !== 'string' || title.trim().length === 0) {
      throw new Error('Назва колекції не може бути порожньою');
    }

    if (title.trim().length > 120) {
      throw new Error('Назва колекції не може перевищувати 120 символів');
    }

    // Перевірка опису
    if (description !== null && typeof description !== 'string') {
      throw new Error('Опис колекції має бути текстом');
    }

    // Перевірка публічності
    if (typeof isPublic !== 'boolean') {
      throw new Error('Параметр isPublic має бути логічним значенням');
    }

    // Перевірка списку віршів
    if (!Array.isArray(poemIds)) {
      throw new Error('Список віршів має бути масивом');
    }

    for (const poemId of poemIds) {
      if (!Number.isInteger(poemId) || poemId <= 0) {
        throw new Error('Список містить некоректний ID вірша');
      }
    }

    // Забороняємо повторне додавання одного вірша
    if (new Set(poemIds).size !== poemIds.length) {
      throw new Error('Список містить дублікати ID віршів');
    }

    // Передаємо перевірені дані до репозиторію
    return collectionRepository.createCollectionWithPoems({
      userId,
      title: title.trim(),
      description: description === null ? null : description.trim(),
      isPublic,
      poemIds,
    });
  },
};

module.exports = collectionService;
