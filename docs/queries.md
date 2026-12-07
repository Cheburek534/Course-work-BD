# Аналітичні та транзакційні запити

У проєкті реалізовано два складні аналітичні SQL-запити (`$queryRaw`) та два механізми контролю конкурентності.

---

## 1. Аналітика: Топ-3 вірші за рейтингом у кожному тегу (`poemAuthorRepository.getTopPoemsByTag`)

**Бізнес-питання:** які топ-3 найрейтинговіші опубліковані вірші представлені в кожному тематичному тегу (за умови наявності не менше `minReviews` відгуків)?

```sql
WITH ranked_poems AS (
  SELECT
    t.tag_id AS "tagId",
    t.name AS "tagName",
    p.poem_id AS "poemId",
    p.title AS "poemTitle",
    COUNT(r.review_id)::int AS "reviewsCount",
    ROUND(AVG(r.rating)::numeric, 2)::float AS "avgRating",
    ROW_NUMBER() OVER (
      PARTITION BY t.tag_id
      ORDER BY AVG(r.rating) DESC, COUNT(r.review_id) DESC
    )::int AS "rankInTag"
  FROM tags t
  JOIN poem_tags pt ON t.tag_id = pt.tag_id
  JOIN poems p ON pt.poem_id = p.poem_id
  JOIN reviews r ON p.poem_id = r.poem_id
  WHERE p.status = 'published'
  GROUP BY t.tag_id, t.name, p.poem_id, p.title
  HAVING COUNT(r.review_id) >= $1
)
SELECT *
FROM ranked_poems
WHERE "rankInTag" <= 3
ORDER BY "tagName" ASC, "rankInTag" ASC;
```

**Ключові конструкції:** об'єднання 4 таблиць (`INNER JOIN`), `CTE` (`WITH`), агрегації `COUNT`/`AVG`, фільтрація груп `HAVING`, віконна функція `ROW_NUMBER() OVER (PARTITION BY ...)` та приведення типів (`::int`, `::float`).

---

## 2. Аналітика: Рейтинг авторів платформи (`reviewRepository.getAuthorRanking`)

**Бізнес-питання:** які активні автори мають найвищий середній рейтинг опублікованих віршів та найбільшу кількість збережень у колекціях інших читачів?

```sql
WITH published_poems AS (
  SELECT poem_id, author_id
  FROM poems
  WHERE status = 'published'
),
author_rating_stats AS (
  SELECT
    pp.author_id,
    ROUND(AVG(r.rating)::numeric, 2) AS average_rating,
    COUNT(r.review_id)::int AS review_count
  FROM published_poems pp
  JOIN reviews r ON r.poem_id = pp.poem_id
  GROUP BY pp.author_id
  HAVING COUNT(r.review_id) >= $1
),
author_collection_stats AS (
  SELECT
    pp.author_id,
    COUNT(DISTINCT c.collection_id)::int AS collection_count,
    COUNT(*)::int AS poem_saves_count
  FROM published_poems pp
  JOIN collection_poems cp ON cp.poem_id = pp.poem_id
  JOIN collections c ON c.collection_id = cp.collection_id
  WHERE c.user_id <> pp.author_id
  GROUP BY pp.author_id
)
SELECT
  u.user_id AS "userId",
  u.username,
  ars.average_rating AS "averageRating",
  ars.review_count AS "reviewCount",
  COALESCE(acs.collection_count, 0)::int AS "collectionCount",
  COALESCE(acs.poem_saves_count, 0)::int AS "poemSavesCount",
  DENSE_RANK() OVER (
    ORDER BY ars.average_rating DESC, COALESCE(acs.collection_count, 0) DESC
  )::int AS rank
FROM author_rating_stats ars
JOIN users u ON u.user_id = ars.author_id
LEFT JOIN author_collection_stats acs ON acs.author_id = ars.author_id
WHERE u.deleted_at IS NULL
ORDER BY rank, u.username;
```

**Ключові конструкції:** багатокроковий `CTE`, `LEFT JOIN` із `COALESCE`, фільтрація `Soft Delete` (`deleted_at IS NULL`), `COUNT(DISTINCT ...)` та віконна функція `DENSE_RANK()`.

---

## 3. Контроль конкурентності (Concurrency Control)

* **Optimistic Locking (`poemAuthorRepository.updatePoem`):** атомарний `UPDATE ... WHERE poem_id = $1 AND version = $2` з інкрементом `version + 1` для захисту від втрачених оновлень (*Lost Update*).
* **Pessimistic Locking (`collectionRepository.updateCollection`):** блокування рядка колекції через `SELECT ... FOR UPDATE` на час транзакції оновлення.