
const reviewRepository = require('../repositories/reviewRepository');

const reviewService = {
  // 1. Створення відгуку з перевіркою даних
  async createReview(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Дані відгуку мають бути об’єктом');
    }

    const { poemId, userId, rating, comment } = data;

    // Перевіряємо ID вірша
    if (!Number.isInteger(poemId) || poemId <= 0) {
      throw new Error('Некоректний ID вірша');
    }

    // Перевіряємо ID користувача
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error('Некоректний ID користувача');
    }

    // Перевіряємо рейтинг
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new Error('Рейтинг має бути цілим числом від 1 до 5');
    }

    // Перевіряємо коментар
    if (typeof comment !== 'string') {
      throw new Error('Коментар має бути текстом');
    }

    return reviewRepository.createReview({
      poemId,
      userId,
      rating,
      comment: comment.trim(),
    });
  },

  // 2. Отримання відгуків до вірша
  async getReviewsByPoem(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Параметри запиту мають бути об’єктом');
    }

    const { poemId } = data;

    if (!Number.isInteger(poemId) || poemId <= 0) {
      throw new Error('Некоректний ID вірша');
    }

    return reviewRepository.getReviewsByPoem({ poemId });
  },
};

module.exports = reviewService;
