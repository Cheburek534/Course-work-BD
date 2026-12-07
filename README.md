# Course-work-BD — Платформа для публікації поезії

Бекенд-система платформи для публікації поезії, розроблена в межах курсової роботи з дисципліни «Бази даних» (КПІ ім. Ігоря Сікорського, ФІОТ, група ІМ-55).

## Стек технологій

* **Runtime:** Node.js
* **СУБД:** PostgreSQL 17 (Docker Compose — окремі контейнери для основної та тестової БД)
* **ORM:** Prisma 7 (`@prisma/client`, `@prisma/adapter-pg`, `pg`)
* **Тестування:** Jest (57 модульних та інтеграційних тестів)

## Архітектура проєкту

Система реалізована за трирівневою архітектурою:
* `prisma/` — декларативна схема БД (`schema.prisma`), міграції (`migrations/`) та скрипт наповнення (`seed.js`).
* `src/db.js` — єдина точка підключення (Singleton) з автоматичним перемиканням між основною (`5434`) та тестовою (`5433`) базами даних.
* `src/repositories/` — шар доступу до даних (транзакції, Optimistic/Pessimistic Locking, Soft/Hard Delete, прості та аналітичні SQL-запити).
* `src/services/` — сервісний шар (валідація вхідних даних та бізнес-правила).
* `test/unit/` та `test/integration/` — модульні та інтеграційні тести.

## Швидкий старт (після клонування репозиторію)

### 1. Встановлення залежностей
```bash
npm install
```

### 2. Налаштування змінних середовища
Оскільки `.env` ігнорується Git, створіть його в корені проєкту:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5434/poetry_db?schema=public"
TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5433/poetry_test_db?schema=public"
```

### 3. Запуск баз даних (Docker Compose)
```bash
docker compose up -d db db_test
```

### 4. Міграції, генерація клієнта та наповнення (Seeding)
```bash
npx prisma migrate dev
npx prisma generate
npx prisma db seed
```

### 5. Запуск демонстраційного скрипта
```bash
node src/index.js
```

### 6. Запуск тестів (Unit + Integration)
Перед першим запуском тестів (або після перезапуску `db_test`, оскільки тестова БД працює в `tmpfs`) накатіть міграції на тестову БД:
```powershell
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5433/poetry_test_db?schema=public"
npx prisma migrate deploy
Remove-Item Env:DATABASE_URL
npm test
```

## Документація

* [Схема бази даних та ER-діаграма](docs/schema.md)
* [Опис складних та аналітичних SQL-запитів](docs/queries.md)
* [Розподіл роботи в команді](CONTRIBUTIONS.md)