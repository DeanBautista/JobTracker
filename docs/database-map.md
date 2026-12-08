# Database map

14 MySQL tables with their primary keys (PK), foreign keys (FK) and relationships. Other columns are not listed.

```mermaid
erDiagram
  users ||--o| user_settings : "user_id"
  users ||--o{ user_tokens : "user_id"
  users ||--o{ sessions : "user_id"
  users ||--o{ oauth_accounts : "user_id"
  users ||--o{ companies : "user_id"
  users ||--o{ applications : "user_id"
  users ||--o{ documents : "user_id"
  users ||--o{ reminders : "user_id"
  users ||--o{ notifications : "user_id"
  companies ||--o{ applications : "company_id"
  applications ||--o{ application_documents : "application_id"
  applications ||--o{ application_notes : "application_id"
  applications ||--o{ status_history : "application_id"
  applications ||--o{ interviews : "application_id"
  applications ||--o{ reminders : "application_id"
  applications ||--o{ notifications : "application_id"
  documents ||--o{ application_documents : "document_id"
  interviews |o--o{ reminders : "interview_id"
  reminders |o--o{ notifications : "reminder_id"

  users {
    bigint id PK
  }
  user_settings {
    bigint user_id PK, FK
  }
  user_tokens {
    bigint id PK
    bigint user_id FK
  }
  sessions {
    bigint id PK
    bigint user_id FK
  }
  oauth_accounts {
    bigint id PK
    bigint user_id FK
  }
  companies {
    bigint id PK
    bigint user_id FK
  }
  applications {
    bigint id PK
    bigint user_id FK
    bigint company_id FK
  }
  documents {
    bigint id PK
    bigint user_id FK
  }
  application_documents {
    bigint application_id PK, FK
    bigint document_id PK, FK
  }
  application_notes {
    bigint id PK
    bigint application_id FK
  }
  status_history {
    bigint id PK
    bigint application_id FK
  }
  interviews {
    bigint id PK
    bigint application_id FK
  }
  reminders {
    bigint id PK
    bigint user_id FK
    bigint application_id FK
    bigint interview_id FK
  }
  notifications {
    bigint id PK
    bigint user_id FK
    bigint application_id FK
    bigint reminder_id FK
  }
```