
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

    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error('Некоректний ID користувача');
    }

    if (typeof title !== 'string' || title.trim().length === 0) {
      throw new Error('Назва колекції не може бути порожньою');
    }

    if (title.trim().length > 120) {
      throw new Error('Назва колекції не може перевищувати 120 символів');
    }

    if (description !== null && typeof description !== 'string') {
      throw new Error('Опис колекції має бути текстом');
    }

    if (typeof isPublic !== 'boolean') {
      throw new Error('Параметр isPublic має бути логічним значенням');
    }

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

    if (!Number.isInteger(collectionId) || collectionId <= 0) {
      throw new Error('Некоректний ID колекції');
    }

    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error('Некоректний ID користувача');
    }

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

    if (Object.prototype.hasOwnProperty.call(data, 'isPublic')) {
      if (typeof data.isPublic !== 'boolean') {
        throw new Error('Параметр isPublic має бути логічним значенням');
      }

      updateData.isPublic = data.isPublic;
    }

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

    if (!Number.isInteger(collectionId) || collectionId <= 0) {
      throw new Error('Некоректний ID колекції');
    }

    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error('Некоректний ID користувача');
    }

    return collectionRepository.deleteCollection({
      collectionId,
      userId,
    });
  },

  // 4. Отримання публічних колекцій користувача
  async getPublicCollectionsByUser(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Параметри запиту мають бути об’єктом');
    }

    const {
      userId,
      page = 1,
      limit = 10,
    } = data;

    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error('Некоректний ID користувача');
    }

    if (!Number.isInteger(page) || page < 1) {
      throw new Error('Номер сторінки має бути додатним цілим числом');
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new Error('Кількість записів має бути від 1 до 100');
    }

    // Розраховуємо зміщення для пагінації
    const skip = (page - 1) * limit;

    return collectionRepository.getPublicCollectionsByUser({
      userId,
      skip,
      take: limit,
    });
  },
};

module.exports = collectionService;
