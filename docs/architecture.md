# FlowChat — Architecture Document

---

## 1. System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         CLIENT (Browser)                        │
│                                                                 │
│  React + TypeScript + Tailwind                                  │
│  ┌──────────┐  ┌──────────┐  ┌───────────┐  ┌──────────────┐  │
│  │  Auth UI  │  │ Chat UI  │  │ Profile UI│  │ Socket Client│  │
│  └────┬─────┘  └────┬─────┘  └─────┬─────┘  └──────┬───────┘  │
│       │              │              │                │           │
│       └──────────────┴──────────────┘                │           │
│                      │                               │           │
│              REST API (HTTP)                  WebSocket (WS)     │
└──────────────────────┬───────────────────────────────┬──────────┘
                       │                               │
                       ▼                               ▼
┌──────────────────────────────────────────────────────────────────┐
│                       BACKEND (Node.js + Express)                │
│                                                                  │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │                      Middleware Layer                        │ │
│  │  Auth Guard │ Zod Validation │ Rate Limiter │ Error Handler │ │
│  └─────────────────────────────────────────────────────────────┘ │
│                              │                                   │
│  ┌──────────────┐    ┌──────┴──────┐    ┌────────────────────┐  │
│  │  REST Routes  │    │  Socket.IO   │    │  Background Jobs   │  │
│  │  (Express)    │    │  Gateway     │    │  (optional future) │  │
│  └──────┬───────┘    └──────┬──────┘    └────────────────────┘  │
│         │                   │                                    │
│  ┌──────▼───────────────────▼──────────────────────────────────┐ │
│  │                    Controller Layer                          │ │
│  │  AuthController │ UserController │ ConversationController   │ │
│  │  MessageController │ ReceiptController │ SearchController   │ │
│  └─────────────────────────┬───────────────────────────────────┘ │
│                            │                                     │
│  ┌─────────────────────────▼───────────────────────────────────┐ │
│  │                     Service Layer                           │ │
│  │  AuthService │ UserService │ ConversationService            │ │
│  │  MessageService │ ReceiptService │ PresenceService          │ │
│  │  FileService │ SearchService │ NotificationService          │ │
│  └─────────────────────────┬───────────────────────────────────┘ │
│                            │                                     │
│  ┌─────────────────────────▼───────────────────────────────────┐ │
│  │                   Repository Layer                          │ │
│  │  UserRepo │ ConversationRepo │ MessageRepo │ ReceiptRepo   │ │
│  │  SessionRepo │ AttachmentRepo                               │ │
│  └──────┬──────────────────────────────────┬───────────────────┘ │
│         │                                  │                     │
└─────────┼──────────────────────────────────┼─────────────────────┘
          │                                  │
          ▼                                  ▼
┌──────────────────┐              ┌──────────────────┐
│      MySQL       │              │      Redis       │
│   (via Prisma)   │              │                  │
│                  │              │  - Presence      │
│  - Users         │              │  - Typing keys   │
│  - Sessions      │              │  - Socket.IO     │
│  - Conversations │              │    adapter       │
│  - Members       │              │  - Rate limit    │
│  - Messages      │              │    counters      │
│  - Receipts      │              │                  │
│  - Attachments   │              │                  │
└──────────────────┘              └──────────────────┘

          ▲
          │ Presigned URL upload
┌─────────┴────────┐
│   MinIO (S3)     │
│                  │
│  - Avatars       │
│  - Chat files    │
│  - Images        │
└──────────────────┘
```

---

## 2. Backend Architecture — Layer Details

### 2.1 Middleware Layer

Middleware runs on every request before it hits a controller.

| Middleware | Purpose | Details |
|---|---|---|
| **Auth Guard** | Verify JWT access token | Extracts user from token, attaches to `req.user`. Skips public routes (login, register, health). |
| **Zod Validator** | Validate request body/params/query | Reusable middleware factory: `validate(schema)` — returns 400 with structured errors on failure. |
| **Rate Limiter** | Prevent abuse | Stricter limits on auth endpoints (5 req/min), relaxed on messages (60 req/min). Redis-backed for distributed counting. |
| **Error Handler** | Catch-all error formatting | Converts thrown errors into consistent JSON: `{ error: { code, message, details? } }`. Logs stack trace server-side only. |
| **Request Logger** | Structured logging | Logs method, path, status, duration, correlationId for every request. Uses `pino` or `winston`. |
| **CORS** | Cross-origin policy | Whitelist frontend origin only. |
| **Helmet** | Security headers | Sets X-Frame-Options, CSP, HSTS, etc. |

### 2.2 Controller Layer

Controllers are **thin** — they only:
1. Parse and extract validated input from the request
2. Call the appropriate service method
3. Return the HTTP response

```typescript
// Example: MessageController.sendMessage
async sendMessage(req: Request, res: Response) {
  const { conversationId } = req.params;
  const { content, type } = req.body;  // Already validated by Zod middleware
  const senderId = req.user.id;        // Attached by auth middleware

  const message = await messageService.send({
    conversationId,
    senderId,
    content,
    type,
  });

  res.status(201).json({ data: message });
}
```

**No business logic in controllers.** No database calls. No socket emissions. Just HTTP in/out.

### 2.3 Service Layer

Services contain **all business logic**. They:
- Enforce authorization rules (e.g., "is this user a member of this conversation?")
- Orchestrate across repositories (e.g., "save message, then emit socket event")
- Handle business rules (e.g., "new member gets last 50 messages before join")
- Call external services (Redis, file storage, socket emissions)

```typescript
// Example: ConversationService.addMember
async addMember(conversationId: string, newUserId: string, addedBy: string) {
  // 1. Verify the adder is a member
  const isMember = await conversationRepo.isMember(conversationId, addedBy);
  if (!isMember) throw new ForbiddenError('You are not in this conversation');

  // 2. Check if user is already a member
  const alreadyMember = await conversationRepo.isMember(conversationId, newUserId);
  if (alreadyMember) throw new ConflictError('User is already in this conversation');

  // 3. Add member with joined_at timestamp
  const member = await conversationRepo.addMember({
    conversationId,
    userId: newUserId,
    joinedAt: new Date(),
  });

  // 4. Emit socket event to conversation room
  socketGateway.toRoom(conversationId).emit('conversation:member_added', {
    conversationId,
    user: await userRepo.findById(newUserId),
    addedBy,
  });

  // 5. Add the new member's socket to the room
  socketGateway.joinRoom(newUserId, conversationId);

  return member;
}
```

### 2.4 Repository Layer

Repositories are the **only layer that touches the database**. They:
- Use Prisma Client for all queries
- Return plain data objects (no Prisma-specific types leaking up)
- Handle pagination logic (cursor-based)
- Are independently unit-testable with mocked Prisma

```typescript
// Example: MessageRepository.getHistory
async getHistory(conversationId: string, options: {
  cursor?: string;      // message ID to paginate from
  limit: number;        // default 50
  beforeDate?: Date;    // for new member history limit
}) {
  return prisma.message.findMany({
    where: {
      conversationId,
      createdAt: options.beforeDate ? { lte: options.beforeDate } : undefined,
      deletedAt: null,  // exclude soft-deleted
    },
    take: options.limit + 1,  // fetch one extra to determine hasMore
    cursor: options.cursor ? { id: options.cursor } : undefined,
    orderBy: { createdAt: 'desc' },
    include: {
      sender: { select: { id: true, displayName: true, avatarUrl: true } },
      attachments: true,
    },
  });
}
```

---

## 3. Real-time Architecture (Socket.IO)

### 3.1 Connection Flow

```
Client connects to Socket.IO
  → Sends JWT in handshake auth header
    → Server middleware verifies JWT
      → If valid: connection accepted
        → Server loads user's conversations from DB
          → Joins socket to all conversation rooms
            → Sets user presence to "online" in Redis
              → Broadcasts 'presence:update' to contacts
      → If invalid: connection rejected with error
```

### 3.2 Room Strategy

Each conversation has a Socket.IO room named `conversation:{id}`.

- When a user connects → join all their conversation rooms
- When a user is added to a conversation → join that room
- When a user disconnects → automatic room cleanup by Socket.IO
- Broadcasting to a conversation = emitting to its room

### 3.3 Event Flow — Sending a Message

```
1. Client emits 'message:send' { conversationId, content, tempId }
2. Server handler:
   a. Validates user is member of conversation
   b. Saves message to MySQL via MessageService
   c. Emits 'message:ack' back to sender { tempId, messageId, createdAt }
   d. Emits 'message:new' to conversation room (excluding sender)
3. Recipient clients receive 'message:new'
   a. Render message in UI
   b. If chat is open → emit 'message:read' { messageId }
   c. If chat is not open → emit 'message:delivered' { messageId }
4. Server updates receipt table accordingly
5. Server emits 'message:status' to sender with updated counts
```

### 3.4 Presence System

```
Redis keys:
  presence:{userId} = "online"     TTL: 30s (refreshed by heartbeat)

Flow:
  - Client sends heartbeat every 25s
  - Server refreshes Redis TTL on heartbeat
  - When key expires → user is offline
  - Server updates last_seen_at in MySQL
  - Broadcasts 'presence:update' to user's contacts

Why Redis, not DB:
  - Presence changes constantly (every heartbeat)
  - DB writes would be excessive
  - Redis TTL handles "offline" automatically (no cleanup needed)
```

### 3.5 Typing Indicators

```
Redis keys:
  typing:{conversationId}:{userId} = "1"     TTL: 3s

Flow:
  - Client emits 'typing:start' on keypress (debounced to every 2s)
  - Server sets Redis key with 3s TTL
  - Server emits 'typing:update' to room { userId, isTyping: true }
  - When user stops typing → key expires in 3s
  - Server emits 'typing:update' { userId, isTyping: false }

Why TTL instead of explicit stop:
  - If user closes browser, key auto-expires
  - No stale "typing..." indicators
  - Simpler client logic
```

### 3.6 Reconnection & Missed Messages

```
Client disconnects (network drop, tab sleep, etc.)
  → Socket.IO auto-reconnects
    → Client sends 'sync:request' { lastMessageTimestamp }
      → Server queries messages since that timestamp for all user's conversations
        → Server emits 'sync:messages' { messages[] }
          → Client merges into local state
            → Client re-joins all conversation rooms
```

---

## 4. Authentication Architecture

### 4.1 Token Strategy

```
Access Token (JWT):
  - Payload: { userId, email }
  - Expiry: 15 minutes
  - Stored: In-memory (JavaScript variable, NOT localStorage)
  - Used: Authorization header for REST + Socket.IO handshake

Refresh Token:
  - Format: Opaque random string (not JWT)
  - Expiry: 7 days
  - Stored: HttpOnly, Secure, SameSite=Strict cookie
  - DB: Hashed value stored in sessions table
  - Behavior: Single-use — every refresh issues a new pair
```

### 4.2 Refresh Token Rotation

```
1. Client's access token expires
2. Client calls POST /api/v1/auth/refresh (cookie sent automatically)
3. Server:
   a. Reads refresh token from cookie
   b. Hashes it and looks up in sessions table
   c. If found and not expired:
      - Delete old session record
      - Generate new access token + new refresh token
      - Store new refresh token hash in sessions
      - Return new access token + set new cookie
   d. If NOT found (possible token reuse = theft):
      - Delete ALL sessions for this user (force re-login everywhere)
      - Return 401
```

### 4.3 Socket Authentication

```
const socket = io('/chat', {
  auth: {
    token: accessToken,   // JWT
  },
});

// Server middleware
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  try {
    const payload = jwt.verify(token, SECRET);
    socket.data.userId = payload.userId;
    next();
  } catch {
    next(new Error('Authentication failed'));
  }
});
```

---

## 5. File Upload Architecture

### 5.1 Presigned URL Flow

```
1. Client wants to upload a file
2. Client calls POST /api/v1/uploads/presign { fileName, mimeType, fileSize }
3. Server:
   a. Validates mime type (whitelist: image/*, application/pdf, etc.)
   b. Validates file size (max 10MB images, 25MB files)
   c. Generates unique key: uploads/{conversationId}/{uuid}-{sanitizedName}
   d. Generates presigned PUT URL from MinIO (expires in 5 minutes)
   e. Returns { uploadUrl, fileKey, expiresAt }
4. Client uploads file directly to MinIO using the presigned URL
5. Client sends message with attachment reference: { content, attachment: { fileKey, fileName, mimeType, fileSize } }
6. Server saves message + attachment record

Why presigned URLs:
  - File never passes through our Node.js server
  - No memory/CPU overhead on backend
  - Can handle large files without blocking event loop
  - S3/MinIO handles streaming efficiently
```

---

## 6. Error Handling Strategy

### 6.1 Error Classes

```typescript
// Base application error
class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

// Specific errors
class BadRequestError extends AppError {
  constructor(message: string, details?: unknown) {
    super(400, 'BAD_REQUEST', message, details);
  }
}

class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(401, 'UNAUTHORIZED', message);
  }
}

class ForbiddenError extends AppError {
  constructor(message = 'Access denied') {
    super(403, 'FORBIDDEN', message);
  }
}

class NotFoundError extends AppError {
  constructor(resource: string) {
    super(404, 'NOT_FOUND', `${resource} not found`);
  }
}

class ConflictError extends AppError {
  constructor(message: string) {
    super(409, 'CONFLICT', message);
  }
}
```

### 6.2 Response Format

```json
// Success
{
  "data": { ... },
  "meta": {
    "cursor": "next_cursor_value",
    "hasMore": true
  }
}

// Error
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "Validation failed",
    "details": [
      { "field": "content", "message": "Message content is required" }
    ]
  }
}
```

---

## 7. Logging & Observability

### 7.1 Structured Logging

Every log entry includes:
- `timestamp` — ISO 8601
- `level` — info, warn, error, debug
- `correlationId` — unique per request (generated by middleware, threaded through)
- `userId` — if authenticated
- `method`, `path`, `statusCode`, `duration` — for HTTP requests
- `event` — for socket events
- `error` — stack trace for errors (server-side only, never sent to client)

### 7.2 Health Checks

```
GET /health/live   → { status: "ok" }                    // Is the process running?
GET /health/ready  → { status: "ok", db: "ok", redis: "ok" }  // Can it serve traffic?
```

---

## 8. Scaling Considerations (Future)

While the initial build runs as a single server, the architecture is designed to scale:

| Component | Horizontal Scale Strategy |
|---|---|
| Backend servers | Add more instances behind load balancer |
| Socket.IO | Redis adapter shares events across instances |
| MySQL | Read replicas for query-heavy reads |
| Redis | Redis Cluster for high availability |
| File storage | MinIO → AWS S3 (zero code change) |
| Search | MySQL FULLTEXT → Elasticsearch (future) |

---

*This document is the architectural source of truth for FlowChat. Update it as decisions evolve.*
