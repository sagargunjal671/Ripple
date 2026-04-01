# FlowChat — API Contract

Base URL: `/api/v1`

All endpoints return JSON. All request bodies are JSON (`Content-Type: application/json`).

---

## 1. Authentication

### 1.1 Register

```
POST /api/v1/auth/register
```

**Request Body:**
```json
{
  "email": "sagar@example.com",
  "password": "SecureP@ss123",
  "displayName": "Sagar"
}
```

**Validation (Zod):**
- `email` — valid email format, max 255 chars
- `password` — min 8 chars, at least 1 uppercase, 1 lowercase, 1 number
- `displayName` — 2-100 chars, trimmed

**Success Response (201):**
```json
{
  "data": {
    "user": {
      "id": "uuid",
      "email": "sagar@example.com",
      "displayName": "Sagar",
      "avatarUrl": null,
      "createdAt": "2024-03-15T10:00:00Z"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```
+ Sets `refreshToken` as HttpOnly cookie.

**Error Responses:**
- `400` — Validation failed
- `409` — Email already registered

---

### 1.2 Login

```
POST /api/v1/auth/login
```

**Request Body:**
```json
{
  "email": "sagar@example.com",
  "password": "SecureP@ss123"
}
```

**Success Response (200):**
```json
{
  "data": {
    "user": {
      "id": "uuid",
      "email": "sagar@example.com",
      "displayName": "Sagar",
      "avatarUrl": "https://minio.local/avatars/uuid.jpg",
      "statusMessage": "Building cool stuff",
      "lastSeenAt": "2024-03-15T09:45:00Z"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```
+ Sets `refreshToken` as HttpOnly cookie.

**Error Responses:**
- `400` — Validation failed
- `401` — Invalid email or password

---

### 1.3 Refresh Token

```
POST /api/v1/auth/refresh
```

No request body. Uses HttpOnly cookie.

**Success Response (200):**
```json
{
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```
+ Sets new `refreshToken` cookie (rotation).

**Error Responses:**
- `401` — Invalid or expired refresh token (all sessions invalidated if reuse detected)

---

### 1.4 Logout

```
POST /api/v1/auth/logout
```

**Auth:** Required (Bearer token)

**Success Response (200):**
```json
{
  "data": {
    "message": "Logged out successfully"
  }
}
```
Deletes the session record and clears the refresh token cookie.

---

## 2. Users

### 2.1 Get Current User

```
GET /api/v1/users/me
```

**Auth:** Required

**Success Response (200):**
```json
{
  "data": {
    "id": "uuid",
    "email": "sagar@example.com",
    "displayName": "Sagar",
    "avatarUrl": "https://minio.local/avatars/uuid.jpg",
    "statusMessage": "Building cool stuff",
    "lastSeenAt": "2024-03-15T09:45:00Z",
    "createdAt": "2024-03-01T00:00:00Z"
  }
}
```

---

### 2.2 Update Profile

```
PATCH /api/v1/users/me
```

**Auth:** Required

**Request Body (all fields optional):**
```json
{
  "displayName": "Sagar Kumar",
  "statusMessage": "In a meeting",
  "avatarUrl": "https://minio.local/avatars/new-uuid.jpg"
}
```

**Success Response (200):**
```json
{
  "data": {
    "id": "uuid",
    "displayName": "Sagar Kumar",
    "statusMessage": "In a meeting",
    "avatarUrl": "https://minio.local/avatars/new-uuid.jpg"
  }
}
```

---

### 2.3 Search Users

```
GET /api/v1/users/search?q=john&limit=20
```

**Auth:** Required

**Query Params:**
- `q` — search term (matches displayName or email), min 2 chars
- `limit` — max results (default 20, max 50)

**Success Response (200):**
```json
{
  "data": [
    {
      "id": "uuid",
      "displayName": "John Doe",
      "avatarUrl": "...",
      "statusMessage": "Available"
    }
  ]
}
```

Excludes the current user from results.

---

## 3. Conversations

### 3.1 Start Conversation (or Get Existing)

```
POST /api/v1/conversations
```

**Auth:** Required

**Request Body:**
```json
{
  "memberIds": ["user-uuid-1"]
}
```

**Behavior:**
- If a conversation with **exactly** these members already exists → return it (don't create duplicate)
- Otherwise → create new conversation and add all members

**Success Response (201 or 200):**
```json
{
  "data": {
    "id": "conv-uuid",
    "members": [
      {
        "id": "user-uuid-1",
        "displayName": "John",
        "avatarUrl": "...",
        "joinedAt": "2024-03-15T10:00:00Z"
      },
      {
        "id": "current-user-uuid",
        "displayName": "Sagar",
        "avatarUrl": "...",
        "joinedAt": "2024-03-15T10:00:00Z"
      }
    ],
    "lastMessageAt": null,
    "lastMessagePreview": null,
    "createdAt": "2024-03-15T10:00:00Z"
  }
}
```

---

### 3.2 List My Conversations

```
GET /api/v1/conversations?cursor=2024-03-15T10:00:00Z&limit=30
```

**Auth:** Required

**Query Params:**
- `cursor` — ISO timestamp for pagination (last_message_at of last item)
- `limit` — default 30, max 50

**Success Response (200):**
```json
{
  "data": [
    {
      "id": "conv-uuid",
      "members": [
        { "id": "uuid", "displayName": "John", "avatarUrl": "..." },
        { "id": "uuid", "displayName": "Jane", "avatarUrl": "..." }
      ],
      "lastMessageAt": "2024-03-15T12:30:00Z",
      "lastMessagePreview": "Hey, check this out!",
      "unreadCount": 3,
      "myJoinedAt": "2024-03-15T10:00:00Z"
    }
  ],
  "meta": {
    "cursor": "2024-03-15T12:30:00Z",
    "hasMore": true
  }
}
```

---

### 3.3 Get Conversation Details

```
GET /api/v1/conversations/:conversationId
```

**Auth:** Required (must be a member)

**Success Response (200):**
```json
{
  "data": {
    "id": "conv-uuid",
    "members": [
      {
        "id": "uuid",
        "displayName": "John",
        "avatarUrl": "...",
        "statusMessage": "Available",
        "joinedAt": "2024-03-15T10:00:00Z",
        "addedBy": null,
        "isOnline": true
      },
      {
        "id": "uuid",
        "displayName": "Jane",
        "avatarUrl": "...",
        "statusMessage": null,
        "joinedAt": "2024-03-16T08:00:00Z",
        "addedBy": "John's UUID",
        "isOnline": false
      }
    ],
    "createdBy": "uuid",
    "createdAt": "2024-03-15T10:00:00Z"
  }
}
```

**Error Responses:**
- `403` — Not a member of this conversation
- `404` — Conversation not found

---

### 3.4 Add Member to Conversation

```
POST /api/v1/conversations/:conversationId/members
```

**Auth:** Required (must be a member)

**Request Body:**
```json
{
  "userId": "new-member-uuid"
}
```

**Behavior:**
- Any current member can add someone (no admin required — fluid conversations)
- New member's `joined_at` is set to now
- New member can see last N messages before join + all messages after

**Success Response (201):**
```json
{
  "data": {
    "conversationId": "conv-uuid",
    "member": {
      "id": "new-member-uuid",
      "displayName": "Jane",
      "avatarUrl": "...",
      "joinedAt": "2024-03-16T08:00:00Z",
      "addedBy": "current-user-uuid"
    }
  }
}
```

**Error Responses:**
- `403` — You are not in this conversation
- `409` — User is already a member

---

### 3.5 Remove Member from Conversation

```
DELETE /api/v1/conversations/:conversationId/members/:userId
```

**Auth:** Required (can remove self, or the person who added them can remove them)

**Success Response (200):**
```json
{
  "data": {
    "message": "Member removed"
  }
}
```

---

## 4. Messages

### 4.1 Get Messages (Paginated)

```
GET /api/v1/conversations/:conversationId/messages?cursor=msg-uuid&limit=50
```

**Auth:** Required (must be a member)

**Query Params:**
- `cursor` — message ID to paginate from (load older messages)
- `limit` — default 50, max 100

**Behavior for new members:**
- Messages after `joined_at` → always returned
- Messages before `joined_at` → returned up to configurable limit (default 50)
- Beyond that limit → "load more" returns next batch

**Success Response (200):**
```json
{
  "data": [
    {
      "id": "msg-uuid",
      "conversationId": "conv-uuid",
      "sender": {
        "id": "user-uuid",
        "displayName": "John",
        "avatarUrl": "..."
      },
      "content": "Hey, what's up?",
      "messageType": "text",
      "replyTo": null,
      "attachments": [],
      "editedAt": null,
      "createdAt": "2024-03-15T12:30:00Z",
      "receipts": {
        "deliveredCount": 2,
        "readCount": 1
      }
    }
  ],
  "meta": {
    "cursor": "oldest-msg-uuid",
    "hasMore": true,
    "historyLimited": false
  }
}
```

`historyLimited: true` indicates the user has hit the pre-join history limit.

---

### 4.2 Send Message

```
POST /api/v1/conversations/:conversationId/messages
```

**Auth:** Required (must be a member)

**Request Body:**
```json
{
  "content": "Hey everyone!",
  "messageType": "text",
  "replyToId": null,
  "attachments": []
}
```

**With attachment:**
```json
{
  "content": "Check this out",
  "messageType": "image",
  "attachments": [
    {
      "fileKey": "uploads/conv-uuid/abc123-photo.jpg",
      "fileName": "photo.jpg",
      "mimeType": "image/jpeg",
      "fileSize": 245000
    }
  ]
}
```

**Success Response (201):**
```json
{
  "data": {
    "id": "msg-uuid",
    "conversationId": "conv-uuid",
    "sender": { "id": "uuid", "displayName": "Sagar", "avatarUrl": "..." },
    "content": "Hey everyone!",
    "messageType": "text",
    "replyTo": null,
    "attachments": [],
    "createdAt": "2024-03-15T12:35:00Z"
  }
}
```

Also triggers `message:new` socket event to all members.

---

### 4.3 Edit Message

```
PATCH /api/v1/messages/:messageId
```

**Auth:** Required (must be the sender)

**Request Body:**
```json
{
  "content": "Hey everyone! (edited)"
}
```

**Success Response (200):**
```json
{
  "data": {
    "id": "msg-uuid",
    "content": "Hey everyone! (edited)",
    "editedAt": "2024-03-15T12:40:00Z"
  }
}
```

---

### 4.4 Delete Message (Soft)

```
DELETE /api/v1/messages/:messageId
```

**Auth:** Required (must be the sender)

**Success Response (200):**
```json
{
  "data": {
    "message": "Message deleted"
  }
}
```

Message content replaced with "This message was deleted" in UI. `deleted_at` set in DB.

---

## 5. Receipts

### 5.1 Mark Messages as Read

```
POST /api/v1/conversations/:conversationId/read
```

**Auth:** Required (must be a member)

**Request Body:**
```json
{
  "upToTimestamp": "2024-03-15T12:35:00Z"
}
```

Marks all messages in the conversation up to the given timestamp as read for the current user.

**Success Response (200):**
```json
{
  "data": {
    "markedCount": 5
  }
}
```

---

## 6. Search

### 6.1 Search Messages

```
GET /api/v1/search/messages?q=meeting&conversationId=conv-uuid&cursor=msg-uuid&limit=20
```

**Auth:** Required

**Query Params:**
- `q` — search term (min 2 chars)
- `conversationId` — optional, scope to specific conversation
- `cursor` — message ID for pagination
- `limit` — default 20, max 50

If no `conversationId`, searches across all user's conversations.

**Success Response (200):**
```json
{
  "data": [
    {
      "id": "msg-uuid",
      "conversationId": "conv-uuid",
      "conversationMembers": ["John", "Jane"],
      "sender": { "id": "uuid", "displayName": "John" },
      "content": "Let's schedule the meeting for tomorrow",
      "createdAt": "2024-03-15T12:30:00Z",
      "highlight": "Let's schedule the <mark>meeting</mark> for tomorrow"
    }
  ],
  "meta": {
    "cursor": "msg-uuid",
    "hasMore": false,
    "totalEstimate": 3
  }
}
```

---

## 7. File Uploads

### 7.1 Get Presigned Upload URL

```
POST /api/v1/uploads/presign
```

**Auth:** Required

**Request Body:**
```json
{
  "fileName": "photo.jpg",
  "mimeType": "image/jpeg",
  "fileSize": 245000,
  "conversationId": "conv-uuid"
}
```

**Validation:**
- Allowed mime types: `image/jpeg`, `image/png`, `image/gif`, `image/webp`, `application/pdf`, `text/plain`, `application/zip`
- Max file size: 10MB for images, 25MB for documents
- User must be a member of the conversation

**Success Response (200):**
```json
{
  "data": {
    "uploadUrl": "https://minio.local/chat-uploads/...",
    "fileKey": "uploads/conv-uuid/abc123-photo.jpg",
    "expiresAt": "2024-03-15T12:40:00Z"
  }
}
```

---

## 8. Health

### 8.1 Liveness

```
GET /health/live
```

No auth required.

```json
{ "status": "ok" }
```

### 8.2 Readiness

```
GET /health/ready
```

No auth required.

```json
{
  "status": "ok",
  "services": {
    "database": "ok",
    "redis": "ok",
    "storage": "ok"
  }
}
```

---

## 9. Common Error Format

All errors follow this structure:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      { "field": "email", "message": "Invalid email format" },
      { "field": "password", "message": "Must be at least 8 characters" }
    ]
  }
}
```

### Error Codes

| HTTP Status | Code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Request body/params failed Zod validation |
| 400 | `BAD_REQUEST` | Invalid request (non-validation) |
| 401 | `UNAUTHORIZED` | Missing or invalid token |
| 403 | `FORBIDDEN` | Valid token but no permission |
| 404 | `NOT_FOUND` | Resource doesn't exist |
| 409 | `CONFLICT` | Duplicate (email, member already added) |
| 429 | `RATE_LIMITED` | Too many requests |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

---

*All endpoints (except health and auth) require `Authorization: Bearer <accessToken>` header.*
