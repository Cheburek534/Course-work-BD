
jest.mock('../../src/repositories/reviewRepository', () => ({
  createReview: jest.fn(),
  getReviewsByPoem: jest.fn(),
  getAuthorRanking: jest.fn(),
}));

const reviewRepository = require('../../src/repositories/reviewRepository');
const reviewService = require('../../src/services/reviewService');

describe('Review Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // 1. Тести створення відгуку
  describe('createReview', () => {
    const validData = {
      poemId: 1,
      userId: 2,
      rating: 5,
      comment: '  Чудовий вірш!  ',
    };

    test('створює відгук з коректними даними', async () => {
      const createdReview = { reviewId: 1 };

      reviewRepository.createReview.mockResolvedValue(createdReview);

      const result = await reviewService.createReview(validData);

      expect(result).toEqual(createdReview);
      expect(reviewRepository.createReview).toHaveBeenCalledWith({
        poemId: 1,
        userId: 2,
        rating: 5,
        comment: 'Чудовий вірш!',
      });
    });

    test('відхиляє некоректний ID вірша', async () => {
      await expect(
        reviewService.createReview({
          ...validData,
          poemId: 0,
        })
      ).rejects.toThrow('Некоректний ID вірша');
    });

    test('відхиляє некоректний ID користувача', async () => {
      await expect(
        reviewService.createReview({
          ...validData,
          userId: -1,
        })
      ).rejects.toThrow('Некоректний ID користувача');
    });

    test('відхиляє рейтинг менше 1', async () => {
      await expect(
        reviewService.createReview({
          ...validData,
          rating: 0,
        })
      ).rejects.toThrow('від 1 до 5');
    });

    test('відхиляє рейтинг більше 5', async () => {
      await expect(
        reviewService.createReview({
          ...validData,
          rating: 6,
        })
      ).rejects.toThrow('від 1 до 5');
    });

    test('відхиляє нецілий рейтинг', async () => {
      await expect(
        reviewService.createReview({
          ...validData,
          rating: 4.5,
        })
      ).rejects.toThrow('від 1 до 5');
    });

    test('відхиляє коментар неправильного типу', async () => {
      await expect(
        reviewService.createReview({
          ...validData,
          comment: 123,
        })
      ).rejects.toThrow('Коментар має бути текстом');
    });
  });

  // 2. Тести отримання відгуків
  describe('getReviewsByPoem', () => {
    test('отримує відгуки до вірша', async () => {
      const reviews = [
        { reviewId: 1, rating: 5 },
        { reviewId: 2, rating: 4 },
      ];

      reviewRepository.getReviewsByPoem.mockResolvedValue(reviews);

      const result = await reviewService.getReviewsByPoem({
        poemId: 1,
      });

      expect(result).toEqual(reviews);
      expect(reviewRepository.getReviewsByPoem).toHaveBeenCalledWith({
        poemId: 1,
      });
    });

    test('відхиляє некоректний ID вірша', async () => {
      await expect(
        reviewService.getReviewsByPoem({
          poemId: 0,
        })
      ).rejects.toThrow('Некоректний ID вірша');
    });
  });

  // 3. Тести аналітичного рейтингу авторів
  describe('getAuthorRanking', () => {
    test('отримує рейтинг із параметром за замовчуванням', async () => {
      const ranking = [
        { userId: 1, username: 'author1', rank: 1 },
      ];

      reviewRepository.getAuthorRanking.mockResolvedValue(ranking);

      const result = await reviewService.getAuthorRanking();

      expect(result).toEqual(ranking);
      expect(reviewRepository.getAuthorRanking).toHaveBeenCalledWith({
        minReviews: 1,
      });
    });

    test('отримує рейтинг із заданою мінімальною кількістю відгуків', async () => {
      reviewRepository.getAuthorRanking.mockResolvedValue([]);

      await reviewService.getAuthorRanking({
        minReviews: 5,
      });

      expect(reviewRepository.getAuthorRanking).toHaveBeenCalledWith({
        minReviews: 5,
      });
    });

    test('відхиляє нульову кількість відгуків', async () => {
      await expect(
        reviewService.getAuthorRanking({
          minReviews: 0,
        })
      ).rejects.toThrow('додатним цілим числом');
    });

    test('відхиляє нецілу кількість відгуків', async () => {
      await expect(
        reviewService.getAuthorRanking({
          minReviews: 1.5,
        })
      ).rejects.toThrow('додатним цілим числом');
    });

    test('відхиляє некоректні параметри рейтингу', async () => {
      await expect(
        reviewService.getAuthorRanking(null)
      ).rejects.toThrow('Параметри рейтингу мають бути об’єктом');
    });
  });
});
