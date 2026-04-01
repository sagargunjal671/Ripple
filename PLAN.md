# FlowChat — Project Plan

> A fluid, real-time chat application where conversations grow organically. No formal groups — just people talking.

---

## 1. Vision

Build a **production-grade real-time chat platform** that demonstrates senior-level (3+ years) engineering maturity. Unlike typical chat apps with rigid group structures, FlowChat treats every conversation as a **fluid thread** — start 1-on-1, pull others in naturally, and keep talking.

This is **not** a WhatsApp clone. This is closer to how **iMessage / Messenger** handles conversations — lightweight, natural, no group admin overhead.

---

## 2. Core Concept — Fluid Conversations

| Traditional Group Chat | FlowChat (Our Approach) |
|---|---|
| Create a group with a name | Start chatting with someone |
| Add members to a formal group | Pull someone into an existing conversation |
| Group has admins, roles, settings | No roles — everyone is equal |
| Separate "group" and "DM" types | One conversation type that expands |
| Group feels like an entity | Conversation feels like a thread |

### How it works:
1. **User A** starts a conversation with **User B** — it's a 1-on-1 chat
2. **User A** (or B) adds **User C** into the same conversation
3. Now all 3 see messages going forward
4. **User C** can scroll up and see the last **N messages** before they joined (configurable limit)
5. Scrolling further up shows "Load more" — cursor-based pagination going back before their join time
6. No group name, no admin panel, no roles — just a conversation with people

---

## 3. Tech Stack (Finalized)

| Layer | Technology | Why |
|---|---|---|
| **Frontend** | React + TypeScript + Tailwind CSS | Modern, type-safe, fast styling |
| **Backend** | Node.js + Express + TypeScript | Lightweight, full control over architecture |
| **Real-time** | Socket.IO | Handles reconnection, fallback, rooms out of the box |
| **Database** | MySQL + Prisma ORM | Schema-first, auto-generated types, clean migrations |
| **Cache / Pub-sub** | Redis | Presence, typing indicators, socket adapter for scaling |
| **Validation** | Zod | Runtime validation + TypeScript types from one schema |
| **File Storage** | MinIO (S3-compatible) | Presigned URLs, runs locally via Docker |
| **Auth** | JWT (access + refresh token rotation) | Stateless auth with secure refresh flow |
| **Infra** | Docker Compose | One-command local setup |
| **CI/CD** | GitHub Actions | Lint + test gates on every PR |

---

## 4. Monorepo Structure

```
chat-app/
├── packages/
│   └── shared/                  # Shared TypeScript types & constants
│       ├── src/
│       │   ├── types/           # Message, Conversation, User types
│       │   ├── constants/       # Event names, limits, enums
│       │   └── validators/      # Shared Zod schemas
│       ├── package.json
│       └── tsconfig.json
│
├── backend/
│   ├── src/
│   │   ├── controllers/         # Route handlers (thin — delegate to services)
│   │   ├── services/            # Business logic layer
│   │   ├── repositories/        # Database access layer (Prisma)
│   │   ├── middleware/          # Auth, validation, error handler, rate limiter
│   │   ├── socket/             # Socket.IO gateway, event handlers, auth
│   │   ├── config/             # Environment config with validation
│   │   ├── utils/              # Logger, helpers
│   │   ├── routes/             # Express route definitions
│   │   └── app.ts              # Express app setup
│   │   └── server.ts           # HTTP + Socket server bootstrap
│   ├── prisma/
│   │   ├── schema.prisma       # Database schema
│   │   └── migrations/         # Auto-generated migrations
│   ├── tests/
│   │   ├── unit/
│   │   ├── integration/
│   │   └── helpers/
│   ├── Dockerfile
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/
│   ├── src/
│   │   ├── app/                # App shell, routing, providers
│   │   ├── features/
│   │   │   ├── auth/           # Login, register pages & hooks
│   │   │   ├── chat/           # Conversation list, message pane, compose
│   │   │   └── profile/        # User profile view & edit
│   │   ├── components/         # Reusable UI components
│   │   ├── hooks/              # Custom React hooks
│   │   ├── services/           # API client (axios/fetch wrapper)
│   │   ├── socket/             # Socket.IO client, event listeners
│   │   ├── store/              # State management (Zustand or Context)
│   │   ├── types/              # Frontend-specific types
│   │   └── utils/              # Formatters, helpers
│   ├── public/
│   ├── Dockerfile
│   ├── package.json
│   └── tsconfig.json
│
├── docs/
│   ├── architecture.md
│   ├── database-schema.md
│   ├── api-contract.md
│   ├── socket-contract.md
│   └── dev-phases.md
│
├── docker-compose.yml
├── .env.example
├── .gitignore
├── PLAN.md                     # ← You are here
└── README.md
```

---

## 5. Feature List (Prioritized)

### P0 — Must Have (Week 1-2)
- [ ] User registration & login (email + password)
- [ ] JWT access token + refresh token rotation
- [ ] User profile (display name, avatar, status)
- [ ] Start a 1-on-1 conversation
- [ ] Send & receive real-time text messages
- [ ] Add members to an existing conversation (fluid expansion)
- [ ] Message history with cursor-based pagination
- [ ] New member sees last N messages before join + load more
- [ ] Conversation list with last message preview
- [ ] Unread message count per conversation
- [ ] Online/offline presence indicator

### P1 — Should Have (Week 2-3)
- [ ] Typing indicators (debounced)
- [ ] Sent → Delivered → Read receipt pipeline
- [ ] File & image sharing (presigned URL upload)
- [ ] Image preview in chat
- [ ] Message search within conversations
- [ ] Edit & soft-delete messages
- [ ] "User is typing..." with proper debounce
- [ ] Reconnection handling — sync missed messages on reconnect
- [ ] Optimistic UI — messages appear instantly, confirm async

### P2 — Nice to Have (Week 3+)
- [ ] Link previews (OG metadata parsing)
- [ ] In-app notification badges
- [ ] Reply to specific message (quoted reply)
- [ ] Leave conversation
- [ ] Remove member from conversation
- [ ] Message reactions (emoji)
- [ ] Dark/light theme toggle
- [ ] Mobile responsive layout

---

## 6. Architecture Principles

### Backend Layering (Controller → Service → Repository)

```
Request
  → Middleware (auth, validation, rate limit)
    → Controller (parse input, call service, send response)
      → Service (business logic, orchestration)
        → Repository (database queries via Prisma)
          → Database (MySQL)
```

**Why this matters for a 3+ year dev portfolio:**
- Shows you can structure code without a framework forcing it
- Each layer is independently testable
- Easy to swap database or add caching without touching business logic

### Real-time Architecture

```
Client A sends message
  → Socket.IO emits 'message:send'
    → Server validates auth + membership
      → Message saved to MySQL
        → Emit 'message:new' to conversation room
          → All connected members receive it instantly
            → Recipients ack → delivery receipt updated
              → When recipient opens chat → read receipt updated
```

### Offline & Reconnection Flow

```
Client disconnects
  → Server marks user offline (Redis TTL)
    → Client reconnects
      → Client sends last known message timestamp
        → Server sends all messages since that timestamp
          → Client merges into local state
```

---

## 7. Security Approach

| Area | Implementation |
|---|---|
| Password storage | bcrypt with 12 rounds |
| Auth tokens | Short-lived JWT access (15min) + refresh token rotation |
| Refresh tokens | Stored hashed in DB, single-use, family detection |
| Socket auth | JWT verified on connection handshake |
| Input validation | Zod schemas on every endpoint |
| Rate limiting | express-rate-limit on auth & message endpoints |
| CORS | Strict origin whitelist |
| Headers | Helmet.js for security headers |
| File uploads | Mime type + size validation, presigned URLs (never pipe through server) |
| SQL injection | Prisma parameterized queries (built-in) |
| XSS | Sanitize message content before storage |
| Authorization | Membership check on every conversation/message action |

---

## 8. Performance Strategy

| Area | Approach |
|---|---|
| Message pagination | Cursor-based (created_at + id) — no OFFSET |
| Database indexes | On foreign keys, conversation+timestamp, membership lookups |
| Presence | Redis keys with TTL — no DB writes for online/offline |
| Typing indicators | Redis keys with 3s TTL — fire and forget |
| Socket scaling | Redis adapter for Socket.IO — works across multiple server instances |
| File uploads | Presigned URLs — client uploads directly to MinIO/S3 |
| Connection management | Socket.IO rooms per conversation — efficient broadcast |
| Query optimization | Select only needed fields, avoid N+1 with Prisma includes |

---

## 9. Development Phases — Summary

> Detailed breakdown in [docs/dev-phases.md](docs/dev-phases.md)

### Phase 1 — Foundation (Days 1-4)
Project scaffolding, Docker setup, database schema, auth module, basic user APIs

### Phase 2 — Core Chat (Days 5-9)
Conversations, messages, real-time delivery, basic chat UI, conversation list

### Phase 3 — Fluid Conversations (Days 10-12)
Add member flow, message history for new members, presence, typing indicators

### Phase 4 — Delivery & Reliability (Days 13-15)
Read receipts, unread counts, offline queue, reconnection sync, optimistic UI

### Phase 5 — Rich Features (Days 16-18)
File sharing, message search, edit/delete messages, link previews

### Phase 6 — Polish & Ship (Days 19-21)
Tests, CI pipeline, OpenAPI docs, README, demo script, deployment

---

## 10. What Makes This Portfolio-Worthy

| Signal | How We Demonstrate It |
|---|---|
| **Architecture thinking** | Clean layered backend without framework magic |
| **Real-time expertise** | Socket.IO with proper reconnection, delivery guarantees |
| **Database design** | Normalized schema, cursor pagination, proper indexing |
| **Security awareness** | JWT rotation, input validation, rate limiting, presigned uploads |
| **DevOps maturity** | Docker Compose, CI pipeline, health checks, structured logging |
| **Code quality** | TypeScript everywhere, shared types, Zod validation |
| **Product thinking** | Fluid conversations (unique concept), not just another clone |
| **Testing discipline** | Unit + integration tests on critical paths |

---

## 11. Success Criteria

The project is **resume-ready** when:

- [ ] `docker compose up` starts the entire stack
- [ ] Two users can register, login, and chat in real-time
- [ ] A third user can be pulled into an existing conversation
- [ ] Messages are delivered reliably with read receipts
- [ ] Files can be shared in conversations
- [ ] README explains architecture and setup in under 5 minutes
- [ ] CI pipeline passes on every commit
- [ ] Code is clean, typed, and follows consistent patterns

---

*Next: See detailed docs in the [docs/](docs/) folder for architecture, database schema, API contracts, socket events, and phase-by-phase build plan.*
