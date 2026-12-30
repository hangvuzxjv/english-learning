# Entity Relationship Diagram

Sơ đồ thể hiện các bảng nội dung, tiến độ, nhiệm vụ định kỳ, rương quà và lịch sử mua hàng trong `database/init.sql`.

```mermaid
erDiagram
  users {
    BIGINT id PK
    VARCHAR email UK
    VARCHAR password_hash
    VARCHAR display_name
    VARCHAR role
    VARCHAR avatar
    TINYINT is_active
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
    SMALLINT hearts
    INT daily_goal_xp
    INT gems
    INT gems_earned
    TINYINT streak_freezes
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
  user_daily_activity {
    BIGINT user_id PK, FK
    DATE activity_date PK
    INT xp_earned
    INT lessons_completed
  }
  user_wrong_questions {
    BIGINT user_id PK, FK
    BIGINT question_id PK, FK
    INT wrong_count
    TIMESTAMP last_wrong_at
    TINYINT resolved
  }
  question_attempts {
    BIGINT id PK
    BIGINT user_id FK
    BIGINT question_id FK
    TINYINT is_correct
    TIMESTAMP created_at
  }
  quests {
    BIGINT id PK
    VARCHAR code UK
    VARCHAR title
    VARCHAR description
    ENUM period
    ENUM metric
    INT target
    ENUM chest
    TINYINT is_active
  }
  user_quests {
    BIGINT user_id PK, FK
    BIGINT quest_id PK, FK
    VARCHAR period_key PK
    INT progress
    TIMESTAMP completed_at
    TIMESTAMP claimed_at
  }
  user_period_bonus {
    BIGINT user_id PK, FK
    ENUM period PK
    VARCHAR period_key PK
    TIMESTAMP claimed_at
  }
  user_purchases {
    BIGINT id PK
    BIGINT user_id FK
    VARCHAR item_code
    INT cost_gems
    TIMESTAMP created_at
  }
  admin_action_logs {
    BIGINT id PK
    BIGINT admin_id FK
    BIGINT target_user_id FK
    VARCHAR action_type
    JSON details_json
    TIMESTAMP created_at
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
  users ||--o{ user_daily_activity : studies_on
  users ||--o{ user_wrong_questions : reviews
  questions ||--o{ user_wrong_questions : marked_wrong
  users ||--o{ question_attempts : answers
  questions ||--o{ question_attempts : attempted
  quests ||--o{ user_quests : progressed
  users ||--o{ user_quests : completes
  users ||--o{ user_period_bonus : claims
  users ||--o{ user_purchases : buys
  users ||--o{ admin_action_logs : receives_grant
  users ||--o{ admin_action_logs : performs_admin_action
```

Các quan hệ nội dung và người dùng dùng khóa ngoại InnoDB. Xóa user hoặc bản ghi cha sẽ cascade tới các bản ghi phụ thuộc. `user_progress` có unique key theo `(user_id, lesson_id)`; `user_achievements` có khóa chính ghép `(user_id, achievement_id)`.

`user_quests` khóa theo `(user_id, quest_id, period_key)` để tiến độ được tách riêng theo kỳ. `period_key` dùng tuần ISO `YYYY-Www` hoặc tháng `YYYY-MM`, tính theo `Asia/Ho_Chi_Minh`; `user_period_bonus` giới hạn một rương thưởng mỗi người mỗi kỳ.
