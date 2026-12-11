const {
  validatePoemData,
  validateUpdateData,
  validatePagination,
} = require('../../src/services/poemAuthorService');

describe('Unit-тести: валідація даних модуля авторів та віршів', () => {
  test('пропускає коректні дані для створення вірша', () => {
    expect(() =>
      validatePoemData({
        authorId: 1,
        title: 'Осінній Київ',
        content: 'Листя падає на бруківку...',
        status: 'published',
        tagNames: ['осінь', 'лірика'],
      })
    ).not.toThrow();
  });

  test('викидає помилку при порожньому заголовку або некоректному authorId', () => {
    expect(() =>
      validatePoemData({
        authorId: -5,
        title: 'Назва',
        content: 'Текст',
      })
    ).toThrow('Некоректний ID автора');

    expect(() =>
      validatePoemData({
        authorId: 1,
        title: '   ',
        content: 'Текст',
      })
    ).toThrow('Заголовок має містити від 1 до 150 символів');
  });

  test('викидає помилку при оновленні без жодного поля або з невірною версією', () => {
    expect(() =>
      validateUpdateData({
        poemId: 1,
        expectedVersion: 0,
        title: 'Нова назва',
      })
    ).toThrow('Некоректна версія вірша');

    expect(() =>
      validateUpdateData({
        poemId: 1,
        expectedVersion: 1,
      })
    ).toThrow('Потрібно передати хоча б одне поле для оновлення');
  });

  test('перевіряє межі пагінації (limit та offset)', () => {
    expect(() => validatePagination(10, 0)).not.toThrow();
    expect(() => validatePagination(150, 0)).toThrow('Ліміт має бути цілим числом від 1 до 100');
    expect(() => validatePagination(10, -1)).toThrow('Зсув (offset) не може бути від’ємним');
  });

  test('не дозволяє додати більше 10 тегів на один вірш', () => {
    expect(() =>
      validatePoemData({
        authorId: 1,
        title: 'Назва',
        content: 'Текст',
        tagNames: ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9', 't10', 't11'],
      })
    ).toThrow('Максимум 10 тегів на один вірш');
  });
});
