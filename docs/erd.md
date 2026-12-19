# Entity Relationship Diagram

Sơ đồ thể hiện 11 bảng trong `database/init.sql`, bao gồm `xp_history` dùng để tính XP leaderboard theo tuần.

```mermaid
erDiagram
  users {
    BIGINT id PK
    VARCHAR email UK
    VARCHAR password_hash
    VARCHAR display_name
    VARCHAR role
    VARCHAR avatar
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }
  courses {
    BIGINT id PK
    VARCHAR title
    VARCHAR language_code
    TEXT description
    INT order_index
    BOOLEAN is_published
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }
  units {
    BIGINT id PK
    BIGINT course_id FK
    VARCHAR title
    INT order_index
    BOOLEAN is_published
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }
  lessons {
    BIGINT id PK
    BIGINT unit_id FK
    VARCHAR title
    INT order_index
    BOOLEAN is_published
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }
  questions {
    BIGINT id PK
    BIGINT lesson_id FK
    TEXT question_text
    VARCHAR type
    TEXT explanation
    TEXT audio_text
    INT order_index
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }
  question_options {
    BIGINT id PK
    BIGINT question_id FK
    VARCHAR option_text
    BOOLEAN is_correct
    VARCHAR match_left
    VARCHAR match_right
    INT order_index
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }
  user_progress {
    BIGINT id PK
    BIGINT user_id FK
    BIGINT lesson_id FK
    TIMESTAMP completed_at
    INT score
    INT attempt_count
    BOOLEAN is_completed
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }
  user_stats {
    BIGINT user_id PK, FK
    INT xp
    INT streak
    TINYINT hearts
    TIMESTAMP hearts_updated_at
    DATE last_activity_date
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }
  xp_history {
    BIGINT id PK
    BIGINT user_id FK
    INT xp
    VARCHAR source
    TIMESTAMP created_at
  }
  achievements {
    BIGINT id PK
    VARCHAR name UK
    VARCHAR title
    VARCHAR description
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }
  user_achievements {
    BIGINT user_id PK, FK
    BIGINT achievement_id PK, FK
    TIMESTAMP earned_at
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }

  courses ||--o{ units : contains
  units ||--o{ lessons : contains
  lessons ||--o{ questions : contains
  questions ||--o{ question_options : offers
  users ||--o{ user_progress : earns
  lessons ||--o{ user_progress : tracks
  users ||--|| user_stats : has
  users ||--o{ xp_history : records
  users ||--o{ user_achievements : earns
  achievements ||--o{ user_achievements : awarded_as
```

Các quan hệ nội dung và người dùng dùng khóa ngoại InnoDB. Xóa user hoặc bản ghi cha sẽ cascade tới các bản ghi phụ thuộc. `user_progress` có unique key theo `(user_id, lesson_id)`; `user_achievements` có khóa chính ghép `(user_id, achievement_id)`.
