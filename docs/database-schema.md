# FlowChat — Database Schema

---

## 1. Entity Relationship Overview

```
users ──────┐
  │         │
  │ 1:N     │ 1:N
  ▼         ▼
sessions  conversation_members ◄──── conversations
                │                        │
                │ (user+conv)            │ 1:N
                │                        ▼
                │                    messages ───── attachments
                │                        │            (1:N)
                │                        │
                │                        ▼
                └──────────────► message_receipts
                                   (message+user)
```

---

## 2. Tables

### 2.1 `users`

Stores registered user accounts.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | CHAR(36) / UUID | PK | Generated UUID v4 |
| `email` | VARCHAR(255) | UNIQUE, NOT NULL, INDEX | Login identifier |
| `password_hash` | VARCHAR(255) | NOT NULL | bcrypt hash (12 rounds) |
| `display_name` | VARCHAR(100) | NOT NULL | Shown in UI |
| `avatar_url` | VARCHAR(500) | NULLABLE | MinIO file URL |
| `status_message` | VARCHAR(200) | NULLABLE | Custom status text |
| `last_seen_at` | DATETIME | NULLABLE | Updated on disconnect |
| `is_active` | BOOLEAN | DEFAULT true | Soft deactivation |
| `created_at` | DATETIME | NOT NULL, DEFAULT NOW() | |
| `updated_at` | DATETIME | NOT NULL, ON UPDATE NOW() | |

**Indexes:**
- `idx_users_email` — UNIQUE on `email`
- `idx_users_display_name` — for user search

---

### 2.2 `sessions`

Tracks refresh tokens for secure token rotation.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | CHAR(36) / UUID | PK | |
| `user_id` | CHAR(36) | FK → users.id, INDEX | |
| `refresh_token_hash` | VARCHAR(255) | NOT NULL | SHA-256 of refresh token |
| `device_info` | VARCHAR(255) | NULLABLE | User-Agent string |
| `ip_address` | VARCHAR(45) | NULLABLE | IPv4/IPv6 |
| `expires_at` | DATETIME | NOT NULL | Refresh token expiry |
| `created_at` | DATETIME | NOT NULL, DEFAULT NOW() | |

**Indexes:**
- `idx_sessions_user_id` — on `user_id`
- `idx_sessions_refresh_token_hash` — for token lookup
- `idx_sessions_expires_at` — for cleanup job

**Cleanup:** Expired sessions should be deleted periodically (cron or on login).

---

### 2.3 `conversations`

Represents a conversation thread. **No "type" column** — every conversation starts as 1-on-1 and can expand. There are no formal groups.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | CHAR(36) / UUID | PK | |
| `created_by` | CHAR(36) | FK → users.id | Who initiated the conversation |
| `last_message_at` | DATETIME | NULLABLE, INDEX | For sorting conversation list |
| `last_message_preview` | VARCHAR(200) | NULLABLE | Truncated last message text |
| `created_at` | DATETIME | NOT NULL, DEFAULT NOW() | |
| `updated_at` | DATETIME | NOT NULL, ON UPDATE NOW() | |

**Indexes:**
- `idx_conversations_last_message_at` — for sorting conversation list by recency

**Note:** No `title` or `type` column. The conversation is identified by its members. The UI shows participant names as the conversation title.

---

### 2.4 `conversation_members`

Join table linking users to conversations. The `joined_at` timestamp is critical for the "new member sees limited history" feature.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | CHAR(36) / UUID | PK | |
| `conversation_id` | CHAR(36) | FK → conversations.id, INDEX | |
| `user_id` | CHAR(36) | FK → users.id, INDEX | |
| `joined_at` | DATETIME | NOT NULL, DEFAULT NOW() | When user was added |
| `added_by` | CHAR(36) | FK → users.id, NULLABLE | Who added this member (NULL for creators) |
| `last_read_at` | DATETIME | NULLABLE | Last time user read this conversation |
| `is_active` | BOOLEAN | DEFAULT true | False = left the conversation |
| `created_at` | DATETIME | NOT NULL, DEFAULT NOW() | |

**Indexes:**
- `idx_cm_conversation_user` — UNIQUE composite on (`conversation_id`, `user_id`)
- `idx_cm_user_id` — for "list my conversations" query
- `idx_cm_conversation_id` — for "list members" query

**Key behavior:**
- `joined_at` determines how far back the user can see messages
- History before `joined_at` is accessible up to a configurable limit (e.g., 50 messages)
- `last_read_at` is used to calculate unread counts

---

### 2.5 `messages`

Stores all chat messages.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | CHAR(36) / UUID | PK | |
| `conversation_id` | CHAR(36) | FK → conversations.id, INDEX | |
| `sender_id` | CHAR(36) | FK → users.id, INDEX | |
| `content` | TEXT | NULLABLE | NULL when message is attachment-only |
| `message_type` | ENUM('text', 'image', 'file', 'system') | NOT NULL, DEFAULT 'text' | |
| `reply_to_id` | CHAR(36) | FK → messages.id, NULLABLE | For quoted replies |
| `edited_at` | DATETIME | NULLABLE | Set when message is edited |
| `deleted_at` | DATETIME | NULLABLE | Soft delete timestamp |
| `created_at` | DATETIME | NOT NULL, DEFAULT NOW() | |

**Indexes:**
- `idx_messages_conversation_created` — composite on (`conversation_id`, `created_at` DESC) — **primary query index** for message pagination
- `idx_messages_sender_id` — for "messages by user" queries
- `idx_messages_conversation_id` — for conversation message count
- **FULLTEXT INDEX** on `content` — for message search

**Pagination strategy:**
```sql
-- Cursor-based: "give me 50 messages before this message"
SELECT * FROM messages
WHERE conversation_id = ?
  AND created_at < ?          -- cursor: created_at of last loaded message
  AND deleted_at IS NULL
ORDER BY created_at DESC
LIMIT 51;                     -- 50 + 1 to check if there's more
```

---

### 2.6 `message_receipts`

Tracks delivery and read status per user per message.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | CHAR(36) / UUID | PK | |
| `message_id` | CHAR(36) | FK → messages.id, INDEX | |
| `user_id` | CHAR(36) | FK → users.id, INDEX | Recipient (not sender) |
| `delivered_at` | DATETIME | NULLABLE | When client confirmed receipt |
| `read_at` | DATETIME | NULLABLE | When user opened the conversation |

**Indexes:**
- `idx_mr_message_user` — UNIQUE composite on (`message_id`, `user_id`)
- `idx_mr_user_read` — on (`user_id`, `read_at`) for unread count queries

**Optimization:** Instead of creating receipts for every message individually, batch update:
```sql
-- Mark all messages in conversation as read up to timestamp
UPDATE message_receipts mr
JOIN messages m ON mr.message_id = m.id
SET mr.read_at = NOW()
WHERE m.conversation_id = ?
  AND mr.user_id = ?
  AND mr.read_at IS NULL
  AND m.created_at <= ?;
```

---

### 2.7 `attachments`

File/image metadata for message attachments.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | CHAR(36) / UUID | PK | |
| `message_id` | CHAR(36) | FK → messages.id, INDEX | |
| `file_name` | VARCHAR(255) | NOT NULL | Original file name |
| `file_key` | VARCHAR(500) | NOT NULL | S3/MinIO object key |
| `mime_type` | VARCHAR(100) | NOT NULL | e.g., image/png, application/pdf |
| `file_size` | INT UNSIGNED | NOT NULL | Size in bytes |
| `width` | INT UNSIGNED | NULLABLE | Image width (for layout) |
| `height` | INT UNSIGNED | NULLABLE | Image height (for layout) |
| `created_at` | DATETIME | NOT NULL, DEFAULT NOW() | |

**Indexes:**
- `idx_attachments_message_id` — on `message_id`

---

## 3. Key Query Patterns

### 3.1 Get Conversation List (Sidebar)

```sql
SELECT c.id, c.last_message_at, c.last_message_preview,
       cm.last_read_at, cm.joined_at
FROM conversations c
JOIN conversation_members cm ON cm.conversation_id = c.id
WHERE cm.user_id = :currentUserId
  AND cm.is_active = true
ORDER BY c.last_message_at DESC
LIMIT 50;

-- For each conversation, also fetch member info:
SELECT u.id, u.display_name, u.avatar_url
FROM conversation_members cm
JOIN users u ON u.id = cm.user_id
WHERE cm.conversation_id IN (:conversationIds)
  AND cm.is_active = true;
```

### 3.2 Get Messages (Chat View)

```sql
-- For existing member: all messages since they joined + load more
SELECT m.*, u.display_name, u.avatar_url
FROM messages m
JOIN users u ON u.id = m.sender_id
WHERE m.conversation_id = :conversationId
  AND m.deleted_at IS NULL
  AND m.created_at < :cursor    -- cursor pagination
ORDER BY m.created_at DESC
LIMIT 51;
```

### 3.3 Get Messages for New Member (Limited History)

```sql
-- New member joined at 2024-03-15 10:00:00
-- Show last 50 messages BEFORE their join time + everything after

-- Step 1: Messages after join (always visible)
SELECT * FROM messages
WHERE conversation_id = :convId
  AND created_at >= :joinedAt
ORDER BY created_at ASC;

-- Step 2: Limited history before join (load more)
SELECT * FROM messages
WHERE conversation_id = :convId
  AND created_at < :joinedAt
ORDER BY created_at DESC
LIMIT 51;  -- configurable limit, cursor for more
```

### 3.4 Unread Count

```sql
SELECT COUNT(*) as unread_count
FROM messages m
WHERE m.conversation_id = :conversationId
  AND m.sender_id != :currentUserId
  AND m.deleted_at IS NULL
  AND m.created_at > :lastReadAt;  -- from conversation_members.last_read_at
```

### 3.5 Find or Create Direct Conversation

```sql
-- Check if a 1-on-1 conversation already exists between two users
SELECT cm1.conversation_id
FROM conversation_members cm1
JOIN conversation_members cm2
  ON cm1.conversation_id = cm2.conversation_id
JOIN conversations c
  ON c.id = cm1.conversation_id
WHERE cm1.user_id = :userA
  AND cm2.user_id = :userB
  AND cm1.is_active = true
  AND cm2.is_active = true
GROUP BY cm1.conversation_id
HAVING COUNT(DISTINCT CASE WHEN cm3.is_active = true THEN cm3.user_id END) = 2;
-- Only match if conversation has EXACTLY 2 active members
```

---

## 4. Redis Key Patterns

| Key | Value | TTL | Purpose |
|---|---|---|---|
| `presence:{userId}` | `"online"` | 30s | Online status (refreshed by heartbeat) |
| `typing:{conversationId}:{userId}` | `"1"` | 3s | Typing indicator |
| `ratelimit:{ip}:{endpoint}` | counter | 60s | Rate limiting |

---

## 5. Migration Strategy

Using **Prisma Migrate** for version-controlled schema changes:

```bash
# Create a new migration
npx prisma migrate dev --name init_schema

# Apply migrations in production
npx prisma migrate deploy

# Reset database (dev only)
npx prisma migrate reset
```

Each migration is a SQL file tracked in git under `backend/prisma/migrations/`.

---

*This schema is designed for the fluid conversation model. No group/DM type distinction — just conversations that grow.*
