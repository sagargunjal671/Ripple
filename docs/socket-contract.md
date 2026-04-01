# FlowChat — Socket.IO Event Contract

Namespace: `/chat`

Connection URL: `ws://localhost:3001/chat`

---

## 1. Connection & Authentication

### Connecting

```typescript
import { io } from 'socket.io-client';

const socket = io('http://localhost:3001/chat', {
  auth: {
    token: accessToken,  // JWT access token
  },
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 10000,
});
```

### Server Handshake

On successful connection:
1. Server verifies JWT
2. Loads user's active conversations
3. Joins socket to all conversation rooms (`conversation:{id}`)
4. Sets user presence to online in Redis
5. Broadcasts presence update to contacts

### Connection Error

```typescript
socket.on('connect_error', (err) => {
  // err.message = 'Authentication failed' → redirect to login
  // err.message = 'Token expired' → refresh token and reconnect
});
```

---

## 2. Client → Server Events

### 2.1 `message:send`

Send a new message to a conversation.

```typescript
socket.emit('message:send', {
  conversationId: 'conv-uuid',
  tempId: 'temp-uuid-123',      // Client-generated ID for optimistic UI
  content: 'Hello everyone!',
  messageType: 'text',           // 'text' | 'image' | 'file'
  replyToId: null,               // Optional: message ID being replied to
  attachments: [],               // Optional: file attachments
});
```

**Server response events:**
- `message:ack` → sent back to sender (confirms save)
- `message:new` → sent to all other members in the room

---

### 2.2 `message:delivered`

Acknowledge that a message was received by the client.

```typescript
socket.emit('message:delivered', {
  messageId: 'msg-uuid',
});
```

Sent automatically when client receives a `message:new` event and the conversation is not currently open.

---

### 2.3 `message:read`

Mark messages as read (user has the conversation open).

```typescript
socket.emit('message:read', {
  conversationId: 'conv-uuid',
  upToTimestamp: '2024-03-15T12:35:00Z',  // Read everything up to this time
});
```

Sent when:
- User opens a conversation with unread messages
- New messages arrive while the conversation is open

---

### 2.4 `typing:start`

Indicate that the user is typing. Client should debounce this to emit at most once every 2 seconds.

```typescript
socket.emit('typing:start', {
  conversationId: 'conv-uuid',
});
```

Server sets a Redis key with 3s TTL. No explicit "stop" event needed — the key expires automatically.

---

### 2.5 `typing:stop`

Optionally sent when user clears the input field (instant stop instead of waiting for TTL).

```typescript
socket.emit('typing:stop', {
  conversationId: 'conv-uuid',
});
```

---

### 2.6 `presence:heartbeat`

Keep-alive signal sent every 25 seconds to maintain online status.

```typescript
// Auto-managed by a setInterval on the client
socket.emit('presence:heartbeat');
```

Server refreshes the Redis presence key TTL (30s) on each heartbeat.

---

### 2.7 `sync:request`

Request missed messages after reconnection.

```typescript
socket.emit('sync:request', {
  lastTimestamp: '2024-03-15T12:30:00Z',  // Last message timestamp client has
});
```

Server responds with `sync:messages` containing all messages since that timestamp.

---

### 2.8 `conversation:join`

Join a conversation room (used when a new conversation is created or member is added).

```typescript
socket.emit('conversation:join', {
  conversationId: 'conv-uuid',
});
```

---

### 2.9 `conversation:leave`

Leave a conversation room.

```typescript
socket.emit('conversation:leave', {
  conversationId: 'conv-uuid',
});
```

---

## 3. Server → Client Events

### 3.1 `message:ack`

Confirms that the server received and saved a sent message. Used for optimistic UI — client replaces the temp message with the real one.

```typescript
socket.on('message:ack', (data) => {
  // data:
  {
    tempId: 'temp-uuid-123',       // Client's temporary ID
    messageId: 'msg-uuid',         // Server-assigned real ID
    createdAt: '2024-03-15T12:35:00Z',
  }
});
```

---

### 3.2 `message:new`

A new message in a conversation the user is a member of. Sent to all members except the sender.

```typescript
socket.on('message:new', (data) => {
  // data:
  {
    id: 'msg-uuid',
    conversationId: 'conv-uuid',
    sender: {
      id: 'user-uuid',
      displayName: 'John',
      avatarUrl: '...',
    },
    content: 'Hello everyone!',
    messageType: 'text',
    replyTo: null,              // Or { id, content, senderName } if reply
    attachments: [],
    createdAt: '2024-03-15T12:35:00Z',
  }
});
```

---

### 3.3 `message:updated`

A message was edited or deleted.

```typescript
socket.on('message:updated', (data) => {
  // data:
  {
    messageId: 'msg-uuid',
    conversationId: 'conv-uuid',
    content: 'Updated content',   // New content (or null if deleted)
    editedAt: '2024-03-15T12:40:00Z',
    deletedAt: null,               // Set if message was deleted
  }
});
```

---

### 3.4 `message:status`

Receipt status update for a message the current user sent.

```typescript
socket.on('message:status', (data) => {
  // data:
  {
    messageId: 'msg-uuid',
    conversationId: 'conv-uuid',
    deliveredTo: ['user-uuid-1', 'user-uuid-2'],  // Users who received it
    readBy: ['user-uuid-1'],                        // Users who read it
    deliveredCount: 2,
    readCount: 1,
  }
});
```

---

### 3.5 `typing:update`

Someone is typing (or stopped typing) in a conversation.

```typescript
socket.on('typing:update', (data) => {
  // data:
  {
    conversationId: 'conv-uuid',
    userId: 'user-uuid',
    displayName: 'John',
    isTyping: true,   // or false
  }
});
```

---

### 3.6 `presence:update`

A contact's online status changed.

```typescript
socket.on('presence:update', (data) => {
  // data:
  {
    userId: 'user-uuid',
    isOnline: true,
    lastSeenAt: '2024-03-15T12:30:00Z',  // Only set when going offline
  }
});
```

---

### 3.7 `conversation:updated`

Conversation metadata changed (new member added, member removed, etc.).

```typescript
socket.on('conversation:updated', (data) => {
  // data:
  {
    conversationId: 'conv-uuid',
    event: 'member_added',   // 'member_added' | 'member_removed' | 'member_left'
    member: {
      id: 'user-uuid',
      displayName: 'Jane',
      avatarUrl: '...',
    },
    performedBy: {
      id: 'user-uuid',
      displayName: 'John',
    },
    timestamp: '2024-03-16T08:00:00Z',
  }
});
```

---

### 3.8 `sync:messages`

Response to `sync:request` — contains all missed messages.

```typescript
socket.on('sync:messages', (data) => {
  // data:
  {
    messages: [
      {
        id: 'msg-uuid',
        conversationId: 'conv-uuid',
        sender: { id: '...', displayName: '...', avatarUrl: '...' },
        content: '...',
        messageType: 'text',
        createdAt: '...',
      },
      // ... more messages
    ],
    conversations: [
      // Any new conversations the user was added to while offline
      {
        id: 'conv-uuid',
        members: [...],
        lastMessageAt: '...',
      }
    ],
  }
});
```

---

### 3.9 `error:event`

Server-side error for a socket event.

```typescript
socket.on('error:event', (data) => {
  // data:
  {
    code: 'FORBIDDEN',
    message: 'You are not a member of this conversation',
    originalEvent: 'message:send',  // Which event caused the error
  }
});
```

---

## 4. Event Flow Diagrams

### 4.1 Sending a Message (Optimistic UI)

```
Client A                    Server                     Client B
   │                          │                           │
   │ message:send             │                           │
   │ {tempId, content}        │                           │
   │─────────────────────────>│                           │
   │                          │ Save to MySQL             │
   │                          │ ─────────────             │
   │     message:ack          │                           │
   │ {tempId, messageId}      │                           │
   │<─────────────────────────│                           │
   │                          │      message:new          │
   │  Replace temp msg        │ {messageId, content}      │
   │  with real msg           │──────────────────────────>│
   │                          │                           │
   │                          │    message:delivered       │
   │                          │ {messageId}               │
   │                          │<──────────────────────────│
   │                          │                           │
   │     message:status       │                           │
   │ {deliveredCount: 1}      │                           │
   │<─────────────────────────│                           │
```

### 4.2 Adding a Member

```
Client A                    Server                     Client B (new)
   │                          │                           │
   │ POST /conversations/     │                           │
   │   :id/members            │                           │
   │─────────────────────────>│                           │
   │                          │ Add to DB                 │
   │                          │ Join socket to room       │
   │                          │                           │
   │  conversation:updated    │  conversation:updated     │
   │ {event: member_added}    │ {event: member_added}     │
   │<─────────────────────────│──────────────────────────>│
   │                          │                           │
   │                          │  Client B loads messages  │
   │                          │  (limited history +       │
   │                          │   load more)              │
```

### 4.3 Typing Indicator

```
Client A                    Server (Redis)              Client B
   │                          │                           │
   │ typing:start             │                           │
   │ {conversationId}         │                           │
   │─────────────────────────>│                           │
   │                          │ SET typing:conv:userA     │
   │                          │ TTL 3s                    │
   │                          │                           │
   │                          │     typing:update         │
   │                          │ {userId, isTyping: true}  │
   │                          │──────────────────────────>│
   │                          │                           │
   │  (user stops typing)     │                           │
   │                          │                           │
   │  ... 3 seconds pass ...  │                           │
   │                          │ Key expires               │
   │                          │                           │
   │                          │     typing:update         │
   │                          │ {userId, isTyping: false} │
   │                          │──────────────────────────>│
```

---

## 5. Client Implementation Guide

### 5.1 Socket Manager (Singleton)

```typescript
// socket/manager.ts
class SocketManager {
  private socket: Socket | null = null;

  connect(token: string) { /* ... */ }
  disconnect() { /* ... */ }
  
  // Auto-reconnect with refreshed token
  private handleTokenExpiry() { /* ... */ }
  
  // Heartbeat interval
  private startHeartbeat() { /* ... */ }
  
  // Event listeners
  onMessage(handler: (msg: Message) => void) { /* ... */ }
  onTyping(handler: (data: TypingData) => void) { /* ... */ }
  onPresence(handler: (data: PresenceData) => void) { /* ... */ }
}
```

### 5.2 Optimistic Message Queue

```typescript
// When sending a message:
1. Generate tempId (uuid)
2. Add message to UI immediately with tempId and "sending" status
3. Emit 'message:send' with tempId
4. On 'message:ack' → replace tempId with real messageId, status = "sent"
5. On timeout (10s) → mark as "failed", show retry button
```

### 5.3 Typing Debounce

```typescript
// Debounce typing events to max once every 2 seconds
const emitTyping = debounce((conversationId: string) => {
  socket.emit('typing:start', { conversationId });
}, 2000, { leading: true, trailing: false });

// On input change:
inputElement.addEventListener('input', () => {
  emitTyping(currentConversationId);
});
```

---

*This contract is the source of truth for all real-time communication between client and server.*
