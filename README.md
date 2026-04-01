# Ripple

> Real-time chat where conversations grow naturally. Start 1-on-1, pull anyone in. No groups, no roles — just fluid conversations.

A production-grade real-time messaging platform built with React, Node.js, Socket.IO, MySQL, and Redis. Features fluid conversations that expand organically — no rigid group structures. Supports live presence, read receipts, optimistic UI, offline sync, and file sharing.

---

## What Makes Ripple Different

Most chat apps force you into two rigid modes: **direct messages** or **groups**. Ripple treats every conversation as a **fluid thread**.

- Start chatting with someone — it's a 1-on-1
- Pull another person in — now it's three people, same conversation
- No group names, no admins, no roles — just people talking
- New members see recent history and can load more

Think **iMessage / Messenger** — not WhatsApp groups.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React + TypeScript + Tailwind CSS |
| Backend | Node.js + Express + TypeScript |
| Real-time | Socket.IO |
| Database | MySQL + Prisma ORM |
| Cache | Redis |
| File Storage | MinIO (S3-compatible) |
| Validation | Zod |
| Auth | JWT + Refresh Token Rotation |
| Infra | Docker Compose |
| CI/CD | GitHub Actions |

---

## Features

### Core
- [x] Fluid conversations (1-on-1 that expand naturally)
- [ ] Real-time messaging via WebSocket
- [ ] User authentication (register/login/logout)
- [ ] JWT access tokens + secure refresh token rotation
- [ ] Message history with cursor-based pagination
- [ ] New members see limited history + load more
- [ ] Conversation list with last message preview

### Real-time
- [ ] Live presence (online/offline/last seen)
- [ ] Typing indicators
- [ ] Sent → Delivered → Read receipts
- [ ] Unread message counts
- [ ] Optimistic UI (instant send, async confirm)
- [ ] Offline queue + reconnection sync

### Rich Features
- [ ] File & image sharing (presigned URL upload)
- [ ] Message search
- [ ] Edit & delete messages
- [ ] Link previews
- [ ] Reply to messages

---

## Architecture

```
Client (React)
  ├── REST API (HTTP) ──→ Express Server
  └── WebSocket (WS) ──→ Socket.IO Gateway
                              │
                    ┌─────────┼─────────┐
                    ▼         ▼         ▼
                  MySQL     Redis     MinIO
                (Prisma)  (Presence)  (Files)
```

**Backend follows clean layering:**
```
Controller → Service → Repository → Database
```

No framework magic — architecture is manually structured to demonstrate real engineering.

> Full architecture details: [docs/architecture.md](docs/architecture.md)

---

## Project Structure

```
ripple/
├── packages/shared/       # Shared TypeScript types & validation
├── backend/               # Node.js + Express + Socket.IO
│   ├── src/
│   │   ├── controllers/   # Route handlers (thin)
│   │   ├── services/      # Business logic
│   │   ├── repositories/  # Database access (Prisma)
│   │   ├── middleware/     # Auth, validation, rate limiting
│   │   ├── socket/        # Real-time event handlers
│   │   └── config/        # Environment config
│   └── prisma/            # Schema & migrations
├── frontend/              # React + TypeScript + Tailwind
│   └── src/
│       ├── features/      # Auth, Chat, Profile modules
│       ├── components/    # Reusable UI components
│       ├── hooks/         # Custom React hooks
│       ├── socket/        # Socket.IO client
│       └── store/         # State management
├── docs/                  # Architecture & API docs
├── docker-compose.yml
└── .env.example
```

---

## Getting Started

### Prerequisites

- Docker & Docker Compose
- Node.js 18+ (for local development without Docker)

### Quick Start

```bash
# Clone the repository
git clone https://github.com/<your-username>/ripple.git
cd ripple

# Copy environment variables
cp .env.example .env

# Start everything
docker compose up

# App runs at:
# Frontend → http://localhost:3000
# Backend  → http://localhost:3001
# MinIO    → http://localhost:9001
```

---

## Documentation

| Document | Description |
|---|---|
| [Project Plan](PLAN.md) | Vision, stack decisions, feature priorities |
| [Architecture](docs/architecture.md) | System design, layering, real-time flows |
| [Database Schema](docs/database-schema.md) | Tables, indexes, key queries |
| [API Contract](docs/api-contract.md) | REST endpoints with request/response examples |
| [Socket Contract](docs/socket-contract.md) | WebSocket events and flow diagrams |
| [Dev Phases](docs/dev-phases.md) | Phase-by-phase build checklist |

---

## Design Decisions

| Decision | Why |
|---|---|
| Express over NestJS | Shows ability to architect without framework magic |
| Cursor pagination over offset | Consistent performance regardless of data size |
| Redis for presence | Avoids constant DB writes for ephemeral state |
| Presigned URLs for uploads | Files never pass through Node.js — no memory overhead |
| Shared TypeScript types | Type safety across frontend and backend |
| No group/DM distinction | Simpler data model, unique product concept |

---

## License

MIT

---

Built with purpose — not another tutorial project.
