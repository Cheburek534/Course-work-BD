# Схема бази даних (`Course-work-BD`)

Схема спроєктована у **третій нормальній формі (3НФ)** та складається із 7 таблиць у PostgreSQL 17.

## ER-діаграма

```mermaid
erDiagram
    users ||--o{ poems : "writes (author_id)"
    users ||--o{ collections : "owns (user_id)"
    users ||--o{ reviews : "leaves (user_id)"
    poems ||--o{ poem_tags : "tagged"
    tags ||--o{ poem_tags : "assigned"
    collections ||--o{ collection_poems : "contains"
    poems ||--o{ collection_poems : "saved in"
    poems ||--o{ reviews : "reviewed"

    users {
        int user_id PK
        varchar username UK
        varchar email UK
        varchar password_hash
        text bio
        timestamp created_at
        timestamp deleted_at
    }

    poems {
        int poem_id PK
        int author_id FK
        varchar title
        text content
        PoemStatus status
        int views_count
        int version
        timestamp created_at
        timestamp updated_at
    }

    tags {
        int tag_id PK
        varchar name UK
    }

    poem_tags {
        int poem_id PK, FK
        int tag_id PK, FK
    }

    collections {
        int collection_id PK
        int user_id FK
        varchar title
        text description
        boolean is_public
        timestamp created_at
        timestamp updated_at
    }

    collection_poems {
        int collection_id PK, FK
        int poem_id PK, FK
        timestamp added_at
    }

    reviews {
        int review_id PK
        int poem_id FK
        int user_id FK
        int rating
        text comment
        timestamp created_at
    }
```

## Опис таблиць та ключових рішень

1. **`users`:** зберігає авторів та читачів. Підтримує **Soft Delete** через поле `deleted_at` (`NULL` — активний акаунт), що зберігає цілісність посилань та історію віршів.
2. **`poems`:** центральна таблиця віршів. Використовує `ENUM PoemStatus` (`draft`, `published`, `archived`) та поле `version` для **Optimistic Locking**.
3. **`tags` та `poem_tags`:** нормалізований зв'язок `M:N` між віршами та тегами. Складений ключ `(poem_id, tag_id)` виключає дублікати, а `ON DELETE CASCADE` автоматично очищує зв'язки.
4. **`collections` та `collection_poems`:** читацькі добірки з прапорцем публічності `is_public` та зв'язком `M:N` із каскадним видаленням.
5. **`reviews`:** відгуки та оцінки читачів. Складений унікальний індекс `(poem_id, user_id)` дозволяє одному користувачу залишити лише один відгук на конкретний вірш.

## Обмеження цілісності (`CHECK`) та індекси

* **`chk_poems_views_non_negative`:** `CHECK ("views_count" >= 0)` у таблиці `poems`.
* **`chk_reviews_rating_range`:** `CHECK ("rating" >= 1 AND "rating" <= 5)` у таблиці `reviews`.
* **`idx_poems_author_status`:** складений індекс на `poems(author_id, status)` — прискорює вибірку опублікованих віршів конкретного автора.
* **Унікальні індекси:** `users(username)`, `users(email)`, `tags(name)`, `reviews(poem_id, user_id)`.