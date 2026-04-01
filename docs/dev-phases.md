# FlowChat — Development Phases & Tracking

Use this document to track progress through each phase. Check off items as completed.

---

## Phase 1 — Foundation (Days 1-4)

> Goal: Project runs locally with Docker. Auth works. Users can register and login.

### 1.1 Project Setup
- [ ] Initialize monorepo structure (`backend/`, `frontend/`, `packages/shared/`, `docs/`)
- [ ] Setup `backend/` — Node.js + Express + TypeScript
  - [ ] `tsconfig.json` with strict mode
  - [ ] `nodemon` or `tsx` for dev hot-reload
  - [ ] ESLint + Prettier config
  - [ ] Path aliases (`@/controllers`, `@/services`, etc.)
- [ ] Setup `frontend/` — React + TypeScript + Tailwind (Vite)
  - [ ] `tsconfig.json`
  - [ ] ESLint + Prettier config
  - [ ] Tailwind CSS configured
- [ ] Setup `packages/shared/` — Shared types & constants
  - [ ] TypeScript types for User, Message, Conversation
  - [ ] Socket event name constants
  - [ ] Zod schemas for shared validation
- [ ] `.gitignore` for node_modules, .env, dist, etc.
- [ ] `.env.example` with all required environment variables

### 1.2 Docker & Infrastructure
- [ ] `docker-compose.yml` with services:
  - [ ] MySQL 8 (port 3306)
  - [ ] Redis 7 (port 6379)
  - [ ] MinIO (ports 9000, 9001)
  - [ ] Backend (port 3001, hot-reload with volume mount)
  - [ ] Frontend (port 3000, hot-reload with volume mount)
- [ ] Verify `docker compose up` starts everything
- [ ] MySQL init script creates the database
- [ ] Redis accessible from backend

### 1.3 Database Schema
- [ ] Install Prisma in backend
- [ ] Write `schema.prisma` with all tables:
  - [ ] `users` table
  - [ ] `sessions` table
  - [ ] `conversations` table
  - [ ] `conversation_members` table
  - [ ] `messages` table
  - [ ] `message_receipts` table
  - [ ] `attachments` table
- [ ] Run `prisma migrate dev` — verify tables created
- [ ] Generate Prisma Client
- [ ] Seed script with test users (optional but helpful)

### 1.4 Backend Foundation
- [ ] Express app setup (`app.ts`)
  - [ ] JSON body parser
  - [ ] CORS middleware
  - [ ] Helmet middleware
  - [ ] Request logger middleware (correlationId)
  - [ ] Error handler middleware
  - [ ] Route mounting
- [ ] Server bootstrap (`server.ts`)
  - [ ] HTTP server creation
  - [ ] Graceful shutdown handler
- [ ] Config module
  - [ ] Environment variable loading with Zod validation
  - [ ] Database URL, Redis URL, JWT secrets, etc.
- [ ] Health check endpoints
  - [ ] `GET /health/live`
  - [ ] `GET /health/ready` (checks DB + Redis)

### 1.5 Auth Module
- [ ] **Register** — `POST /api/v1/auth/register`
  - [ ] Zod validation (email, password strength, displayName)
  - [ ] Check email uniqueness
  - [ ] Hash password with bcrypt (12 rounds)
  - [ ] Create user in DB
  - [ ] Generate access token (JWT, 15min)
  - [ ] Generate refresh token (random, 7 days)
  - [ ] Store hashed refresh token in sessions table
  - [ ] Return user + access token + set cookie
- [ ] **Login** — `POST /api/v1/auth/login`
  - [ ] Validate credentials
  - [ ] Compare password hash
  - [ ] Generate token pair
  - [ ] Store session
  - [ ] Return user + token + cookie
- [ ] **Refresh** — `POST /api/v1/auth/refresh`
  - [ ] Read refresh token from cookie
  - [ ] Hash and lookup in sessions
  - [ ] Token rotation (delete old, create new pair)
  - [ ] Reuse detection (invalidate all sessions)
- [ ] **Logout** — `POST /api/v1/auth/logout`
  - [ ] Delete session record
  - [ ] Clear cookie
- [ ] **Auth middleware**
  - [ ] Extract Bearer token from Authorization header
  - [ ] Verify JWT
  - [ ] Attach user to request
  - [ ] Skip for public routes
- [ ] **Rate limiter** on auth endpoints (5 requests/minute)

### 1.6 User Module
- [ ] `GET /api/v1/users/me` — get current user profile
- [ ] `PATCH /api/v1/users/me` — update profile (displayName, statusMessage, avatarUrl)
- [ ] `GET /api/v1/users/search?q=` — search users by name/email

### Phase 1 Done When:
> Two users can register, login, refresh tokens, and view their profiles. `docker compose up` starts everything.

---

## Phase 2 — Core Chat (Days 5-9)

> Goal: Two users can send and receive real-time text messages.

### 2.1 Conversation Module (REST)
- [ ] **Create/Get conversation** — `POST /api/v1/conversations`
  - [ ] Accept `memberIds` array
  - [ ] Find existing conversation with exact members (dedup)
  - [ ] If not found, create conversation + add members
  - [ ] Return conversation with members
- [ ] **List conversations** — `GET /api/v1/conversations`
  - [ ] Return user's active conversations
  - [ ] Include last message preview, timestamp, unread count
  - [ ] Cursor pagination by `last_message_at`
  - [ ] Include member info (name, avatar, online status)
- [ ] **Get conversation details** — `GET /api/v1/conversations/:id`
  - [ ] Membership check
  - [ ] Return full member list with join dates

### 2.2 Message Module (REST)
- [ ] **Send message** — `POST /api/v1/conversations/:id/messages`
  - [ ] Membership check
  - [ ] Validate content
  - [ ] Save message to DB
  - [ ] Update conversation's `last_message_at` and `last_message_preview`
  - [ ] Create receipt records for all other members
  - [ ] Emit socket event (via service)
  - [ ] Return created message
- [ ] **Get messages** — `GET /api/v1/conversations/:id/messages`
  - [ ] Membership check
  - [ ] Cursor-based pagination (by `created_at` DESC)
  - [ ] Include sender info
  - [ ] Include attachment info
  - [ ] Return `hasMore` flag

### 2.3 Socket.IO Setup
- [ ] Install Socket.IO on backend
- [ ] Create HTTP server + attach Socket.IO
- [ ] Socket auth middleware (verify JWT on handshake)
- [ ] On connection:
  - [ ] Load user's conversations
  - [ ] Join all conversation rooms
  - [ ] Set presence in Redis
- [ ] On disconnect:
  - [ ] Update `last_seen_at` in DB
  - [ ] Remove presence from Redis
  - [ ] Broadcast offline to contacts

### 2.4 Real-time Message Delivery
- [ ] `message:send` event handler
  - [ ] Validate membership
  - [ ] Save via MessageService
  - [ ] Emit `message:ack` to sender
  - [ ] Emit `message:new` to room (excluding sender)
- [ ] `message:delivered` event handler
  - [ ] Update receipt in DB
  - [ ] Emit `message:status` to sender

### 2.5 Frontend — Auth Pages
- [ ] Login page
  - [ ] Email + password form
  - [ ] Validation feedback
  - [ ] Error handling (wrong credentials)
  - [ ] Redirect to chat on success
- [ ] Register page
  - [ ] Email + password + display name form
  - [ ] Password strength indicator
  - [ ] Redirect to chat on success
- [ ] Auth state management
  - [ ] Store access token in memory
  - [ ] Auto-refresh on 401
  - [ ] Protected route wrapper
- [ ] API client (axios/fetch wrapper)
  - [ ] Base URL config
  - [ ] Auth header interceptor
  - [ ] 401 → refresh → retry logic

### 2.6 Frontend — Chat UI
- [ ] App layout: sidebar + main pane
- [ ] **Conversation sidebar**
  - [ ] List conversations sorted by recency
  - [ ] Show member avatars/names
  - [ ] Show last message preview
  - [ ] Show unread badge
  - [ ] Click to select conversation
  - [ ] Search/filter conversations
- [ ] **Message pane**
  - [ ] Message list with scroll
  - [ ] Messages grouped by sender
  - [ ] Timestamp display
  - [ ] Auto-scroll to bottom on new message
  - [ ] "Load more" on scroll to top
- [ ] **Message composer**
  - [ ] Text input with Enter to send
  - [ ] Shift+Enter for new line
  - [ ] Send button
- [ ] **Socket client setup**
  - [ ] Connect on login
  - [ ] Disconnect on logout
  - [ ] Listen for `message:new`
  - [ ] Update conversation list on new message

### 2.7 Frontend — New Conversation
- [ ] "New conversation" button in sidebar
- [ ] User search modal
- [ ] Select user → create/find conversation → navigate to it

### Phase 2 Done When:
> Two users can login, see their conversations, send real-time text messages, and see messages appear instantly on both sides.

---

## Phase 3 — Fluid Conversations (Days 10-12)

> Goal: Users can add members to conversations. Presence and typing work.

### 3.1 Add Member Feature
- [ ] **Backend** — `POST /api/v1/conversations/:id/members`
  - [ ] Any member can add (no admin check)
  - [ ] Set `joined_at` to now
  - [ ] Record `added_by`
  - [ ] Join new member's socket to room
  - [ ] Emit `conversation:updated` with `member_added` event
  - [ ] Create system message "X added Y to the conversation"
- [ ] **Backend** — Message history for new members
  - [ ] Messages after `joined_at` → always returned
  - [ ] Messages before `joined_at` → return last 50 (configurable)
  - [ ] Cursor pagination for "load more" going further back
  - [ ] Return `historyLimited: true` flag when applicable
- [ ] **Frontend** — Add member UI
  - [ ] "Add people" button in conversation header
  - [ ] User search within modal
  - [ ] Confirm add → API call → UI updates
  - [ ] Show system message "X added Y"
- [ ] **Frontend** — Conversation header
  - [ ] Show all member avatars
  - [ ] Show member count
  - [ ] Click to view member list
  - [ ] Member list shows who added whom and when

### 3.2 Presence System
- [ ] **Backend** — Presence via Redis
  - [ ] Set `presence:{userId}` on connect (TTL 30s)
  - [ ] Refresh on `presence:heartbeat` (every 25s from client)
  - [ ] On key expiry → user is offline
  - [ ] Update `last_seen_at` in DB on disconnect
  - [ ] Broadcast `presence:update` to user's contacts
- [ ] **Frontend** — Presence display
  - [ ] Green dot for online users
  - [ ] "Last seen X ago" for offline users
  - [ ] Heartbeat interval (25s)
  - [ ] Update UI on `presence:update` events

### 3.3 Typing Indicators
- [ ] **Backend** — Typing via Redis
  - [ ] `typing:start` → set Redis key (TTL 3s)
  - [ ] `typing:stop` → delete Redis key
  - [ ] Broadcast `typing:update` to room
- [ ] **Frontend** — Typing display
  - [ ] Debounce `typing:start` emission (2s)
  - [ ] Show "X is typing..." below messages
  - [ ] Show "X and Y are typing..." for multiple
  - [ ] Auto-clear after 3s (matches Redis TTL)

### Phase 3 Done When:
> A user can add someone to an existing 1-on-1 conversation. New member sees limited history. Typing and presence indicators work.

---

## Phase 4 — Delivery & Reliability (Days 13-15)

> Goal: Read receipts, unread counts, offline handling, optimistic UI.

### 4.1 Read Receipts
- [ ] **Backend** — Receipt pipeline
  - [ ] On `message:delivered` → update `delivered_at` in receipts
  - [ ] On `message:read` → batch update `read_at` for conversation
  - [ ] Update `conversation_members.last_read_at`
  - [ ] Emit `message:status` to sender with counts
- [ ] **Frontend** — Receipt display
  - [ ] Single check = sent
  - [ ] Double check = delivered
  - [ ] Blue double check = read
  - [ ] Show "Seen by X, Y" on hover (optional)

### 4.2 Unread Counts
- [ ] **Backend** — Calculate unread count
  - [ ] Count messages where `created_at > last_read_at` and `sender != me`
  - [ ] Return in conversation list response
  - [ ] Emit updated count via socket when it changes
- [ ] **Frontend** — Unread badge
  - [ ] Show count on conversation in sidebar
  - [ ] Clear when conversation is opened
  - [ ] Total unread in page title / favicon badge

### 4.3 Reconnection & Offline Sync
- [ ] **Backend** — `sync:request` handler
  - [ ] Accept `lastTimestamp`
  - [ ] Query messages since that timestamp across all user's conversations
  - [ ] Include any new conversations user was added to while offline
  - [ ] Return via `sync:messages`
- [ ] **Frontend** — Reconnection flow
  - [ ] Socket.IO auto-reconnect (already configured)
  - [ ] On reconnect → emit `sync:request` with last known timestamp
  - [ ] Merge received messages into local state
  - [ ] Update conversation list
  - [ ] Show "Reconnecting..." banner during disconnection

### 4.4 Optimistic UI
- [ ] **Frontend** — Optimistic message sending
  - [ ] Generate `tempId` on send
  - [ ] Add message to UI immediately with "sending" state
  - [ ] On `message:ack` → replace temp with real message, state = "sent"
  - [ ] On timeout (10s) → state = "failed", show retry button
  - [ ] Retry button re-emits the message
- [ ] **Frontend** — Offline message queue
  - [ ] If socket disconnected → queue messages locally
  - [ ] On reconnect → send queued messages in order
  - [ ] Show "pending" state for queued messages

### Phase 4 Done When:
> Messages show sent/delivered/read status. Unread counts work. Disconnecting and reconnecting syncs missed messages. Messages appear instantly with optimistic UI.

---

## Phase 5 — Rich Features (Days 16-18)

> Goal: File sharing, search, edit/delete, link previews.

### 5.1 File & Image Sharing
- [ ] **Backend** — MinIO setup
  - [ ] Configure MinIO client
  - [ ] Create bucket on startup
  - [ ] `POST /api/v1/uploads/presign` — generate presigned PUT URL
  - [ ] Mime type whitelist validation
  - [ ] File size limits (10MB images, 25MB docs)
- [ ] **Frontend** — File upload UI
  - [ ] Attachment button in composer
  - [ ] File picker (images + documents)
  - [ ] Upload progress bar
  - [ ] Image preview before send
  - [ ] Drag & drop support
- [ ] **Frontend** — File display in chat
  - [ ] Inline image preview (with lightbox on click)
  - [ ] File attachment card (name, size, download button)
  - [ ] Image lazy loading

### 5.2 Message Search
- [ ] **Backend** — Search endpoint
  - [ ] `GET /api/v1/search/messages?q=&conversationId=`
  - [ ] MySQL FULLTEXT search on `messages.content`
  - [ ] Scope to user's conversations only
  - [ ] Optional conversation filter
  - [ ] Cursor pagination
  - [ ] Return highlighted matches
- [ ] **Frontend** — Search UI
  - [ ] Search icon in sidebar header
  - [ ] Search input with debounced query
  - [ ] Results list (message preview + conversation + date)
  - [ ] Click result → navigate to conversation + scroll to message

### 5.3 Edit & Delete Messages
- [ ] **Backend**
  - [ ] `PATCH /api/v1/messages/:id` — edit (sender only)
  - [ ] `DELETE /api/v1/messages/:id` — soft delete (sender only)
  - [ ] Emit `message:updated` to room
  - [ ] Set `edited_at` or `deleted_at`
- [ ] **Frontend**
  - [ ] Long-press or hover menu on own messages
  - [ ] "Edit" → inline edit mode
  - [ ] "Delete" → confirm dialog → show "deleted" placeholder
  - [ ] Show "(edited)" tag on edited messages

### 5.4 Link Previews (Stretch)
- [ ] **Backend** — OG metadata parser
  - [ ] Detect URLs in message content
  - [ ] Fetch and parse Open Graph tags (title, description, image)
  - [ ] Cache results in Redis (1 hour TTL)
  - [ ] Return preview data with message
- [ ] **Frontend** — Link preview card
  - [ ] Show below message with URL
  - [ ] Title, description, thumbnail
  - [ ] Click to open in new tab

### Phase 5 Done When:
> Users can share images and files. Messages are searchable. Messages can be edited and deleted.

---

## Phase 6 — Polish & Ship (Days 19-21)

> Goal: Tests, CI, docs, README. Project is demo-ready.

### 6.1 Testing
- [ ] **Backend unit tests** (Jest)
  - [ ] AuthService (register, login, refresh, token rotation)
  - [ ] MessageService (send, pagination, history limits)
  - [ ] ConversationService (create, add member, dedup)
  - [ ] Middleware tests (auth guard, validation)
- [ ] **Backend integration tests** (Jest + Supertest)
  - [ ] Auth flow end-to-end
  - [ ] Message send + receive via API
  - [ ] Conversation create + add member
  - [ ] Unauthorized access attempts
- [ ] **Socket tests**
  - [ ] Connection with valid/invalid token
  - [ ] Message delivery to room members
  - [ ] Presence update on connect/disconnect
- [ ] **Frontend tests** (optional but impressive)
  - [ ] Component tests for key UI (message list, composer)
  - [ ] Hook tests (useSocket, useAuth)

### 6.2 CI Pipeline (GitHub Actions)
- [ ] Workflow file: `.github/workflows/ci.yml`
  - [ ] Trigger on push and PR to main
  - [ ] Backend: lint → type-check → test
  - [ ] Frontend: lint → type-check → build
  - [ ] Docker build verification
- [ ] Badge in README showing CI status

### 6.3 API Documentation
- [ ] Swagger/OpenAPI spec auto-generated or manually written
- [ ] Accessible at `/api/docs` in development
- [ ] Covers all endpoints with request/response examples

### 6.4 Structured Logging
- [ ] Use `pino` or `winston` for structured JSON logs
- [ ] Correlation ID on every request (via middleware)
- [ ] Log levels: debug, info, warn, error
- [ ] Request/response logging (method, path, status, duration)
- [ ] Socket event logging (event name, userId, conversationId)

### 6.5 README
- [ ] Project intro and what makes it different (fluid conversations)
- [ ] Architecture diagram (from docs/)
- [ ] Tech stack with reasoning
- [ ] Screenshots / GIF demo
- [ ] Setup instructions (`docker compose up`)
- [ ] Environment variables explanation
- [ ] API documentation link
- [ ] Testing instructions
- [ ] Project structure overview
- [ ] Trade-offs and design decisions
- [ ] Future improvements

### 6.6 Demo Script
- [ ] Login as User A and User B side by side
- [ ] Send real-time messages
- [ ] Show typing indicator
- [ ] Add User C to the conversation (fluid expand)
- [ ] User C sees limited history + load more
- [ ] Share an image
- [ ] Search messages
- [ ] Show online/offline transitions
- [ ] Show read receipts

### Phase 6 Done When:
> Project has tests, CI, docs, and a polished README. `docker compose up` → working demo in under 2 minutes. Code is clean and portfolio-ready.

---

## Progress Summary

| Phase | Status | Days |
|---|---|---|
| Phase 1 — Foundation | ⬜ Not Started | 1-4 |
| Phase 2 — Core Chat | ⬜ Not Started | 5-9 |
| Phase 3 — Fluid Conversations | ⬜ Not Started | 10-12 |
| Phase 4 — Delivery & Reliability | ⬜ Not Started | 13-15 |
| Phase 5 — Rich Features | ⬜ Not Started | 16-18 |
| Phase 6 — Polish & Ship | ⬜ Not Started | 19-21 |

---

*Update this document as you complete each item. This is your execution tracker.*
