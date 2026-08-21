# LUKE AI — Data Model & Entity Contracts

This document outlines the core data models for LUKE AI. All components and UI layouts must consume data conforming to these defined interface contracts.

---

## 1. IDENTITY & WORKSPACES

### User
```typescript
interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  createdAt: number;
}
```

## 2. SQLITE SCHEMA DECLARATIONS

The gateway server persists data locally using a structured SQL schema matching the following contracts:

### Projects Table
```sql
CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  instructions TEXT DEFAULT '',
  created_at INTEGER NOT NULL
);
```

### Conversations Table
```sql
CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  project_id TEXT,
  title TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
```

### Messages Table
```sql
CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  sender TEXT NOT NULL, -- 'user', 'assistant'
  content TEXT NOT NULL,
  citations TEXT, -- JSON array of references
  created_at INTEGER NOT NULL
);
```

### Documents Table
```sql
CREATE TABLE documents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
```

### Document Chunks Table
```sql
CREATE TABLE document_chunks (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  embedding TEXT NOT NULL, -- JSON array of embeddings
  created_at INTEGER NOT NULL
);
```

### Memories Table
```sql
CREATE TABLE memories (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  project_id TEXT, -- Scoped to a project or NULL for global
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
```

### Library Table
```sql
CREATE TABLE library (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  project_id TEXT,
  type TEXT NOT NULL, -- 'image', 'document', 'file'
  name TEXT NOT NULL,
  url TEXT NOT NULL, -- Base64 payload or storage path
  created_at INTEGER NOT NULL
);
```

