
jest.mock('../../src/repositories/collectionRepository', () => ({
  createCollectionWithPoems: jest.fn(),
  updateCollection: jest.fn(),
  deleteCollection: jest.fn(),
  getPublicCollectionsByUser: jest.fn(),
}));

const collectionRepository = require('../../src/repositories/collectionRepository');
const collectionService = require('../../src/services/collectionService');

describe('Collection Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // 1. Тести створення колекції
  describe('createCollection', () => {
    const validData = {
      userId: 1,
      title: '  Моя колекція  ',
      description: '  Улюблені вірші  ',
      isPublic: true,
      poemIds: [1, 2],
    };

    test('створює колекцію з коректними даними', async () => {
      const createdCollection = { collectionId: 1 };

      collectionRepository.createCollectionWithPoems.mockResolvedValue(
        createdCollection
      );

      const result = await collectionService.createCollection(validData);

      expect(result).toEqual(createdCollection);
      expect(
        collectionRepository.createCollectionWithPoems
      ).toHaveBeenCalledWith({
        userId: 1,
        title: 'Моя колекція',
        description: 'Улюблені вірші',
        isPublic: true,
        poemIds: [1, 2],
      });
    });

    test('відхиляє некоректний ID користувача', async () => {
      await expect(
        collectionService.createCollection({
          ...validData,
          userId: 0,
        })
      ).rejects.toThrow('Некоректний ID користувача');
    });

    test('відхиляє порожню назву', async () => {
      await expect(
        collectionService.createCollection({
          ...validData,
          title: '   ',
        })
      ).rejects.toThrow('Назва колекції не може бути порожньою');
    });

    test('відхиляє надто довгу назву', async () => {
      await expect(
        collectionService.createCollection({
          ...validData,
          title: 'А'.repeat(121),
        })
      ).rejects.toThrow('120 символів');
    });

    test('відхиляє некоректний опис', async () => {
      await expect(
        collectionService.createCollection({
          ...validData,
          description: 123,
        })
      ).rejects.toThrow('Опис колекції має бути текстом');
    });

    test('відхиляє некоректне значення публічності', async () => {
      await expect(
        collectionService.createCollection({
          ...validData,
          isPublic: 'true',
        })
      ).rejects.toThrow('логічним значенням');
    });

    test('відхиляє некоректний список віршів', async () => {
      await expect(
        collectionService.createCollection({
          ...validData,
          poemIds: '1,2',
        })
      ).rejects.toThrow('має бути масивом');
    });

    test('відхиляє дублікати ID віршів', async () => {
      await expect(
        collectionService.createCollection({
          ...validData,
          poemIds: [1, 1],
        })
      ).rejects.toThrow('дублікати');
    });
  });

  // 2. Тести оновлення колекції
  describe('updateCollection', () => {
    test('оновлює колекцію з коректними даними', async () => {
      const updatedCollection = { collectionId: 1 };

      collectionRepository.updateCollection.mockResolvedValue(
        updatedCollection
      );

      const result = await collectionService.updateCollection({
        collectionId: 1,
        userId: 2,
        title: '  Нова назва  ',
      });

      expect(result).toEqual(updatedCollection);
      expect(collectionRepository.updateCollection).toHaveBeenCalledWith({
        collectionId: 1,
        userId: 2,
        title: 'Нова назва',
      });
    });

    test('відхиляє некоректний ID колекції', async () => {
      await expect(
        collectionService.updateCollection({
          collectionId: 0,
          userId: 1,
          title: 'Нова назва',
        })
      ).rejects.toThrow('Некоректний ID колекції');
    });

    test('відхиляє оновлення без змін', async () => {
      await expect(
        collectionService.updateCollection({
          collectionId: 1,
          userId: 1,
        })
      ).rejects.toThrow('Не вказано жодного поля');
    });

    test('відхиляє дублікати ID віршів', async () => {
      await expect(
        collectionService.updateCollection({
          collectionId: 1,
          userId: 1,
          poemIds: [2, 2],
        })
      ).rejects.toThrow('дублікати');
    });
  });

  // 3. Тести видалення колекції
  describe('deleteCollection', () => {
    test('видаляє колекцію з коректними ідентифікаторами', async () => {
      const deletionResult = { deleted: true, collectionId: 1 };

      collectionRepository.deleteCollection.mockResolvedValue(
        deletionResult
      );

      const result = await collectionService.deleteCollection({
        collectionId: 1,
        userId: 2,
      });

      expect(result).toEqual(deletionResult);
      expect(collectionRepository.deleteCollection).toHaveBeenCalledWith({
        collectionId: 1,
        userId: 2,
      });
    });

    test('відхиляє некоректний ID користувача', async () => {
      await expect(
        collectionService.deleteCollection({
          collectionId: 1,
          userId: -1,
        })
      ).rejects.toThrow('Некоректний ID користувача');
    });
  });

  // 4. Тести отримання публічних колекцій
  describe('getPublicCollectionsByUser', () => {
    test('отримує колекції з правильною пагінацією', async () => {
      const resultData = {
        collections: [],
        total: 25,
        skip: 20,
        take: 10,
      };

      collectionRepository.getPublicCollectionsByUser.mockResolvedValue(
        resultData
      );

      const result = await collectionService.getPublicCollectionsByUser({
        userId: 1,
        page: 3,
        limit: 10,
      });

      expect(result).toEqual(resultData);
      expect(
        collectionRepository.getPublicCollectionsByUser
      ).toHaveBeenCalledWith({
        userId: 1,
        skip: 20,
        take: 10,
      });
    });

    test('відхиляє некоректну сторінку', async () => {
      await expect(
        collectionService.getPublicCollectionsByUser({
          userId: 1,
          page: 0,
          limit: 10,
        })
      ).rejects.toThrow('Номер сторінки');
    });

    test('відхиляє надто велике значення limit', async () => {
      await expect(
        collectionService.getPublicCollectionsByUser({
          userId: 1,
          page: 1,
          limit: 101,
        })
      ).rejects.toThrow('від 1 до 100');
    });
  });
});
