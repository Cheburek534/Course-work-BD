const poemAuthorRepository = require('../repositories/poemAuthorRepository');

const VALID_STATUSES = ['draft', 'published', 'archived'];

// Перевірка даних перед створенням вірша
function validatePoemData({ authorId, title, content, status = 'draft', tagNames = [] }) {
  if (!Number.isInteger(authorId) || authorId <= 0) {
    throw new Error('Некоректний ID автора');
  }

  if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 150) {
    throw new Error('Заголовок має містити від 1 до 150 символів');
  }

  if (typeof content !== 'string' || content.trim().length === 0) {
    throw new Error('Текст вірша не може бути порожнім');
  }

  if (!VALID_STATUSES.includes(status)) {
    throw new Error('Недопустимий статус вірша');
  }

  if (!Array.isArray(tagNames)) {
    throw new Error('Теги мають передаватися масивом');
  }
  
  if (!Array.isArray(tagNames)) {
  throw new Error('Теги мають бути масивом');
}
if (tagNames.length > 10) {
  throw new Error('Максимум 10 тегів на один вірш');
}
if (tagNames.some((t) => typeof t !== 'string' || !t.trim() || t.trim().length > 50)) {
  throw new Error('Некоректна назва тегу');
}

}

// Перевірка даних перед оновленням вірша
function validateUpdateData({ poemId, expectedVersion, title, content, status }) {
  if (!Number.isInteger(poemId) || poemId <= 0) {
    throw new Error('Некоректний ID вірша');
  }

  if (!Number.isInteger(expectedVersion) || expectedVersion <= 0) {
    throw new Error('Некоректна версія вірша');
  }

  if (title === undefined && content === undefined && status === undefined) {
    throw new Error('Потрібно передати хоча б одне поле для оновлення');
  }

  if (title !== undefined && (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 150)) {
    throw new Error('Заголовок має містити від 1 до 150 символів');
  }

  if (content !== undefined && (typeof content !== 'string' || content.trim().length === 0)) {
    throw new Error('Текст вірша не може бути порожнім');
  }

  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    throw new Error('Недопустимий статус вірша');
  }
}

// Перевірка параметрів пагінації (LIMIT / OFFSET)
function validatePagination(limit = 10, offset = 0) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new Error('Ліміт має бути цілим числом від 1 до 100');
  }

  if (!Number.isInteger(offset) || offset < 0) {
    throw new Error('Зсув (offset) не може бути від’ємним');
  }
}

const poemAuthorService = {
  // 1. Створення вірша з тегами
  async createPoem({ authorId, title, content, status = 'draft', tagNames = [] }) {
    validatePoemData({ authorId, title, content, status, tagNames });

    return poemAuthorRepository.createPoemWithTags({
      authorId,
      title: title.trim(),
      content: content.trim(),
      status,
      tagNames,
    });
  },

  // 2. Оновлення вірша з оптимістичним блокуванням
  async updatePoem({ poemId, expectedVersion, title, content, status }) {
    validateUpdateData({ poemId, expectedVersion, title, content, status });

    return poemAuthorRepository.updatePoem({
      poemId,
      expectedVersion,
      ...(title !== undefined && { title: title.trim() }),
      ...(content !== undefined && { content: content.trim() }),
      ...(status !== undefined && { status }),
    });
  },

  // 3. М'яке видалення (Soft Delete) користувача
  async deactivateUser(userId) {
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error('Некоректний ID користувача');
    }

    return poemAuthorRepository.softDeleteUser(userId);
  },

  // 4.1 Отримання опублікованих віршів автора
  async getAuthorPoems({ authorId, limit = 10, offset = 0 }) {
    if (!Number.isInteger(authorId) || authorId <= 0) {
      throw new Error('Некоректний ID автора');
    }
    validatePagination(limit, offset);

    return poemAuthorRepository.getAuthorPoems({ authorId, limit, offset });
  },

  // 4.2 Пошук опублікованих віршів за словом
  async searchPoems({ keyword, limit = 10, offset = 0 }) {
    if (typeof keyword !== 'string' || keyword.trim().length < 2) {
      throw new Error('Пошуковий запит має містити щонайменше 2 символи');
    }
    validatePagination(limit, offset);

    return poemAuthorRepository.searchPoems({
      keyword: keyword.trim(),
      limit,
      offset,
    });
  },

  // 5. Аналітика: топ-3 вірші за рейтингом у кожному тегу
  async getTopPoemsByTag(minReviews = 1) {
    if (!Number.isInteger(minReviews) || minReviews < 1) {
      throw new Error('Мінімальна кількість відгуків має бути не менше 1');
    }

    return poemAuthorRepository.getTopPoemsByTag(minReviews);
  },
};

module.exports = {
  poemAuthorService,
  validatePoemData,
  validateUpdateData,
  validatePagination,
};