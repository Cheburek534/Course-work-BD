
const collectionRepository = require('../repositories/collectionRepository');

const collectionService = {
  // 1. Створення колекції з перевіркою даних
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

    // Перевіряємо ID власника
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error('Некоректний ID користувача');
    }

    // Перевіряємо назву колекції
    if (typeof title !== 'string' || title.trim().length === 0) {
      throw new Error('Назва колекції не може бути порожньою');
    }

    if (title.trim().length > 120) {
      throw new Error('Назва колекції не може перевищувати 120 символів');
    }

    // Перевіряємо опис
    if (description !== null && typeof description !== 'string') {
      throw new Error('Опис колекції має бути текстом');
    }

    // Перевіряємо публічність
    if (typeof isPublic !== 'boolean') {
      throw new Error('Параметр isPublic має бути логічним значенням');
    }

    // Перевіряємо список віршів
    if (!Array.isArray(poemIds)) {
      throw new Error('Список віршів має бути масивом');
    }

    for (const poemId of poemIds) {
      if (!Number.isInteger(poemId) || poemId <= 0) {
        throw new Error('Список містить некоректний ID вірша');
      }
    }

    if (new Set(poemIds).size !== poemIds.length) {
      throw new Error('Список містить дублікати ID віршів');
    }

    return collectionRepository.createCollectionWithPoems({
      userId,
      title: title.trim(),
      description: description === null ? null : description.trim(),
      isPublic,
      poemIds,
    });
  },

  // 2. Оновлення колекції з перевіркою даних
  async updateCollection(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Дані оновлення мають бути об’єктом');
    }

    const { collectionId, userId } = data;

    // Перевіряємо ID колекції
    if (!Number.isInteger(collectionId) || collectionId <= 0) {
      throw new Error('Некоректний ID колекції');
    }

    // Перевіряємо ID користувача
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error('Некоректний ID користувача');
    }

    // Перевіряємо, чи передано хоча б одне поле для зміни
    const fields = ['title', 'description', 'isPublic', 'poemIds'];

    const hasChanges = fields.some((field) =>
      Object.prototype.hasOwnProperty.call(data, field)
    );

    if (!hasChanges) {
      throw new Error('Не вказано жодного поля для оновлення');
    }

    const updateData = {
      collectionId,
      userId,
    };

    // Перевіряємо назву
    if (Object.prototype.hasOwnProperty.call(data, 'title')) {
      if (
        typeof data.title !== 'string' ||
        data.title.trim().length === 0
      ) {
        throw new Error('Назва колекції не може бути порожньою');
      }

      if (data.title.trim().length > 120) {
        throw new Error(
          'Назва колекції не може перевищувати 120 символів'
        );
      }

      updateData.title = data.title.trim();
    }

    // Перевіряємо опис
    if (Object.prototype.hasOwnProperty.call(data, 'description')) {
      if (
        data.description !== null &&
        typeof data.description !== 'string'
      ) {
        throw new Error('Опис колекції має бути текстом');
      }

      updateData.description =
        data.description === null ? null : data.description.trim();
    }

    // Перевіряємо публічність
    if (Object.prototype.hasOwnProperty.call(data, 'isPublic')) {
      if (typeof data.isPublic !== 'boolean') {
        throw new Error('Параметр isPublic має бути логічним значенням');
      }

      updateData.isPublic = data.isPublic;
    }

    // Перевіряємо список віршів
    if (Object.prototype.hasOwnProperty.call(data, 'poemIds')) {
      if (!Array.isArray(data.poemIds)) {
        throw new Error('Список віршів має бути масивом');
      }

      for (const poemId of data.poemIds) {
        if (!Number.isInteger(poemId) || poemId <= 0) {
          throw new Error('Список містить некоректний ID вірша');
        }
      }

      if (new Set(data.poemIds).size !== data.poemIds.length) {
        throw new Error('Список містить дублікати ID віршів');
      }

      updateData.poemIds = data.poemIds;
    }

    return collectionRepository.updateCollection(updateData);
  },

  // 3. Видалення колекції з перевіркою ідентифікаторів
  async deleteCollection(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Дані видалення мають бути об’єктом');
    }

    const { collectionId, userId } = data;

    // Перевіряємо ID колекції
    if (!Number.isInteger(collectionId) || collectionId <= 0) {
      throw new Error('Некоректний ID колекції');
    }

    // Перевіряємо ID користувача
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error('Некоректний ID користувача');
    }

    return collectionRepository.deleteCollection({
      collectionId,
      userId,
    });
  },
};

module.exports = collectionService;
