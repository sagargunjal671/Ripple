# Chat Application Build Guide (Resume + GitHub Showcase)

This document is a step-by-step blueprint to build a production-style real-time chat app you can confidently showcase on your resume and GitHub profile.

## 1. Goal and Positioning

Build a **mini production Slack/WhatsApp-style system** that demonstrates:

- real-time engineering
- backend architecture and data modeling
- security and reliability
- DevOps and delivery maturity

This should feel like a serious product, not a toy CRUD app.

## 2. What You Will Build

### User-facing capabilities

- Authentication (register/login/logout, refresh tokens)
- User profiles (name, avatar, status)
- 1:1 conversations
- Group conversations (create/manage members)
- Real-time messaging (text + attachments)
- Typing indicator
- Presence (`online`, `last_seen`)
- Message states (`sent`, `delivered`, `read`)
- Conversation list with unread counts
- Search messages
- Notifications (in-app first)

### Engineering capabilities

- Modular backend architecture
- API validation + error handling
- Socket event contracts
- Database indexing + pagination strategy
- Redis pub/sub and presence cache
- Dockerized local development
- CI pipeline (lint + tests)
- API docs (OpenAPI/Swagger)

## 3. Recommended Tech Stack

- Frontend: `React + TypeScript + Tailwind`
- Backend: `Node.js + TypeScript + NestJS` (or Express if preferred)
- Real-time: `Socket.IO`
- Database: `PostgreSQL`
- Cache / pub-sub: `Redis`
- File storage: `S3-compatible` (AWS S3 / MinIO)
- Infra: `Docker Compose`, `Nginx` (optional reverse proxy)
- CI/CD: `GitHub Actions`
- Testing: `Jest`, `Supertest`, `Playwright` (optional e2e UI)

## 4. High-Level Architecture

### Backend modules

- `auth`: registration, login, refresh, session tracking
- `users`: profile, avatar, status
- `conversations`: create/list/update groups and members
- `messages`: send/list/edit/delete messages
- `receipts`: delivered/read receipts
- `realtime`: socket auth, rooms, event emission
- `notifications`: unread counters and in-app notifications
- `health`: liveness/readiness endpoints

### Data flow (message send)

1. Client sends `POST /messages` or socket event
2. Server validates auth + membership
3. Message saved in PostgreSQL
4. Emit `message:new` to conversation room
5. Recipients ack delivery; server updates receipt table
6. Read events update status and unread counts

## 5. Project Structure

```text
chat-app/
  backend/
    src/
      modules/
        auth/
        users/
        conversations/
        messages/
        receipts/
        notifications/
        realtime/
        health/
      common/
      config/
    prisma/ or migrations/
    test/
    Dockerfile
  frontend/
    src/
      app/
      features/
        auth/
        chat/
        profile/
      components/
      services/
      socket/
      types/
    Dockerfile
  docs/
    architecture.md
    api-contract.md
    socket-contract.md
  docker-compose.yml
  .env.example
  README.md
```

## 6. Database Schema (Core Tables)

### `users`

- `id` (uuid, pk)
- `email` (unique, indexed)
- `password_hash`
- `display_name`
- `avatar_url` (nullable)
- `status_message` (nullable)
- `last_seen_at`
- `created_at`, `updated_at`

### `sessions`

- `id` (uuid, pk)
- `user_id` (fk users.id, indexed)
- `refresh_token_hash`
- `device_info`
- `ip_address`
- `expires_at`
- `created_at`

### `conversations`

- `id` (uuid, pk)
- `type` (`direct` | `group`)
- `title` (nullable for direct)
- `created_by` (fk users.id)
- `created_at`, `updated_at`

### `conversation_members`

- `conversation_id` (fk, indexed)
- `user_id` (fk, indexed)
- `role` (`owner` | `admin` | `member`)
- `joined_at`
- composite unique (`conversation_id`, `user_id`)

### `messages`

- `id` (uuid, pk)
- `conversation_id` (fk, indexed)
- `sender_id` (fk users.id, indexed)
- `content` (text, nullable when only attachment)
- `message_type` (`text` | `image` | `file` | `system`)
- `reply_to_message_id` (nullable fk)
- `edited_at` (nullable)
- `deleted_at` (nullable soft delete)
- `created_at` (indexed for pagination)

### `message_receipts`

- `message_id` (fk, indexed)
- `user_id` (fk, indexed)
- `delivered_at` (nullable)
- `read_at` (nullable)
- composite unique (`message_id`, `user_id`)

### `attachments`

- `id` (uuid, pk)
- `message_id` (fk, indexed)
- `file_name`
- `mime_type`
- `file_size`
- `file_url`
- `created_at`

### `notifications`

- `id` (uuid, pk)
- `user_id` (fk, indexed)
- `type`
- `payload` (jsonb)
- `is_read` (bool, default false)
- `created_at`

## 7. API Contract (Initial)

### Auth

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`

### Users

- `GET /api/v1/users/me`
- `PATCH /api/v1/users/me`
- `GET /api/v1/users/search?q=...`

### Conversations

- `POST /api/v1/conversations` (create direct/group)
- `GET /api/v1/conversations` (list user conversations)
- `GET /api/v1/conversations/:id`
- `POST /api/v1/conversations/:id/members`
- `DELETE /api/v1/conversations/:id/members/:userId`

### Messages

- `GET /api/v1/conversations/:id/messages?cursor=...&limit=...`
- `POST /api/v1/conversations/:id/messages`
- `PATCH /api/v1/messages/:messageId` (edit)
- `DELETE /api/v1/messages/:messageId` (soft delete)

### Receipts & Search

- `POST /api/v1/messages/:messageId/read`
- `GET /api/v1/search/messages?q=...&conversationId=...`

### Health

- `GET /health/live`
- `GET /health/ready`

## 8. Socket Event Contract (Initial)

Namespace suggestion: `/chat`

### Client -> Server

- `conversation:join` `{ conversationId }`
- `conversation:leave` `{ conversationId }`
- `message:send` `{ conversationId, tempId, content, type }`
- `message:delivered` `{ messageId }`
- `message:read` `{ messageId }`
- `typing:start` `{ conversationId }`
- `typing:stop` `{ conversationId }`
- `presence:update` `{ status }`

### Server -> Client

- `message:new` `{ conversationId, message }`
- `message:ack` `{ tempId, messageId, createdAt }`
- `message:status` `{ messageId, deliveredCount, readCount }`
- `typing:update` `{ conversationId, userId, isTyping }`
- `presence:update` `{ userId, isOnline, lastSeenAt }`
- `conversation:updated` `{ conversationId }`
- `notification:new` `{ notification }`
- `error:event` `{ code, message }`

## 9. Security and Reliability Checklist

- Password hash with `argon2` or `bcrypt` (strong rounds)
- JWT access token short TTL + refresh token rotation
- Refresh token stored hashed in DB
- Request DTO validation (`zod` or `class-validator`)
- Rate limit auth and message endpoints
- Helmet + strict CORS policy
- Input sanitization for message content
- File upload mime/size validation + signed URL strategy
- Authorization checks on every conversation/message action
- Structured logging with request IDs
- Graceful shutdown and health checks

## 10. Performance and Scale Baseline

- Cursor pagination for messages (`created_at`, `id`)
- DB indexes:
  - `messages(conversation_id, created_at desc)`
  - `conversation_members(user_id, conversation_id)`
  - `message_receipts(message_id, user_id)`
- Redis for:
  - active user presence (`online:{userId}`)
  - socket fanout with adapter
  - short-lived typing keys
- Keep payloads small; lazy-load older messages

## 11. 3-Week Delivery Plan

## Week 1: Foundation + 1:1 Chat

- Setup monorepo folders (`frontend`, `backend`, `docs`)
- Docker Compose (Postgres + Redis + backend + frontend)
- Implement auth module (register/login/refresh/logout)
- User profile endpoints
- Direct conversation creation/list
- Basic message send/list APIs
- Socket auth + direct message delivery
- Basic chat UI (conversation list + message pane)

Definition of done:

- Two users can login and exchange real-time text messages in direct chat.

## Week 2: Group + Realtime UX

- Group conversations + member management
- Typing indicators
- Presence (`online`, `last_seen`)
- Delivery/read receipts
- Unread counts
- Attachment upload (image/file)
- Better UI states (empty, loading, errors)

Definition of done:

- Group chat works with typing, presence, and read receipt flow end-to-end.

## Week 3: Production Polish

- Message search
- In-app notifications
- Unit + integration tests
- E2E happy-path test (optional but ideal)
- OpenAPI/Swagger docs
- CI pipeline (lint + test)
- README screenshots + architecture diagram
- Deploy preview/demo environment

Definition of done:

- Recruiter can run with one command and understand architecture from docs in 5 minutes.

## 12. Step-by-Step Build Checklist

Use this as your execution tracker:

1. Initialize frontend and backend apps with TypeScript.
2. Add linters, formatter, and Git hooks.
3. Add Docker Compose with Postgres and Redis.
4. Create DB migrations for all core tables.
5. Implement auth and session management.
6. Implement user profile APIs.
7. Implement conversations module.
8. Implement messages module with cursor pagination.
9. Add Socket.IO gateway with auth middleware.
10. Add typing/presence/receipt events.
11. Add attachments module with storage adapter.
12. Build chat UI with reusable components.
13. Add search endpoint + UI.
14. Add notifications endpoint + UI badge.
15. Write tests (auth, messages, sockets).
16. Add health checks and structured logging.
17. Add OpenAPI docs and example requests.
18. Add CI workflow.
19. Create README with architecture, setup, and demo flow.
20. Record demo video and add to repository.

## 13. Demo Script (For Interviews)

1. Login as User A and User B in separate windows.
2. Send real-time messages and show instant updates.
3. Start typing on A and show typing indicator on B.
4. Mark read on B and show receipt update on A.
5. Create a group and add third member.
6. Upload an image/file and preview/download.
7. Search a keyword in message history.
8. Show offline/online transition and last-seen updates.

## 14. GitHub README Outline

- Project intro and value proposition
- Live demo link + screenshots
- Architecture diagram
- Tech stack and why selected
- Feature list
- Local setup steps
- API and socket contract links
- Testing instructions
- Trade-offs and future improvements

## 15. Resume-Ready Impact Bullets (Template)

- Built a real-time chat platform using `Socket.IO`, `PostgreSQL`, and `Redis`, supporting direct and group messaging with presence and read receipts.
- Designed modular backend architecture with secure auth (JWT + refresh rotation), input validation, and role-based access control.
- Implemented cursor-based message pagination and indexed queries for efficient conversation history retrieval.
- Improved delivery reliability with containerized services, health checks, and CI automation for lint/test gates.

Replace generic statements with your actual measured numbers once benchmarking is done.

## 16. Stretch Goals (Optional)

- End-to-end encryption prototype
- Voice notes
- Threaded replies
- Pinned messages
- Multi-device sync conflict handling
- Message reactions
- Dark/light theme and accessibility audit

## 17. Success Criteria for Showcase

Your project is ready for resume showcase when:

- setup is reproducible with minimal steps
- core chat flows are stable and demo-friendly
- architecture and trade-offs are clearly documented
- tests provide confidence on critical paths
- repository quality reflects production discipline

---

If you want, next step is to create:

- `docs/architecture.md`
- `docs/api-contract.md`
- `docs/socket-contract.md`
- `docker-compose.yml` starter
- backend and frontend scaffolding checklist mapped to actual commands
