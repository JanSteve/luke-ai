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

### Workspace
```typescript
interface Workspace {
  id: string;
  ownerId: string;
  name: string;
  createdAt: number;
  projects: string[]; // List of Project IDs
}
```

---

## 2. CHATS & KNOWLEDGE REPRESENTATIONS

### Project
```typescript
interface Project {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  documentIds: string[];
  conversationIds: string[];
  createdAt: number;
  updatedAt: number;
}
```

### Conversation
```typescript
interface Conversation {
  id: string;
  projectId: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}
```

### Message
```typescript
interface Message {
  id: string;
  conversationId: string;
  sender: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  citations?: Citation[];
  toolCalls?: ToolCall[];
}
```

### Citation
```typescript
interface Citation {
  index: number;
  title: string;
  url: string;
  extractedSnippet: string;
}
```

---

## 3. ASSETS & SKILLS

### LibraryItem
```typescript
interface LibraryItem {
  id: string;
  projectId: string;
  name: string;
  category: 'document' | 'image' | 'file' | 'research';
  url: string;
  fileSize: number;
  mimeType: string;
  uploadedAt: number;
}
```

### Skill
```typescript
interface Skill {
  id: string;
  name: string;
  description: string;
  status: 'active' | 'inactive';
  systemInstructions: string;
}
```

### Connector
```typescript
interface Connector {
  id: string;
  provider: 'google' | 'github' | 'slack';
  status: 'connected' | 'disconnected' | 'auth_required';
  scopes: string[];
  linkedEmail?: string;
}
```

---

## 4. BACKGROUND TASKS & AUDIT TRAILS

### Task
```typescript
interface Task {
  id: string;
  name: string;
  progressPercent: number;
  status: 'pending' | 'running' | 'completed' | 'failed';
  startedAt: number;
  completedAt?: number;
}
```

### Activity
```typescript
interface Activity {
  id: string;
  userId: string;
  actionText: string;
  timestamp: number;
  metadata?: Record<string, any>;
}
```
