# LUKE AI — Secure AI Gateway Architecture

This document describes the design of the server-side AI Gateway, which secures provider credentials and manages routing requests.

---

## 1. DESIGN RATIONALE

Exposing AI provider API keys (Groq, Gemini, OpenRouter) to client applications is a major security risk. Users can extract keys from bundles or network traffic and exhaust quotas. 

To solve this, LUKE AI implements a **Secure AI Gateway**:
*   **Encapsulation**: The client application (Web, Desktop, Mobile) only communicates with the LUKE API.
*   **Key Isolation**: Private keys live exclusively as environment variables on the backend server.
*   **Verification**: The gateway validates the user's Firebase ID token on every request, enforcing server-side rate limits and quotas.

---

## 2. API REQUEST & RESPONSE FLOW

```text
  LUKE Client App
  (Vite Web / Tauri)
          │
          ├─► POST /api/chat
          ├─► Headers: Authorization: Bearer <Firebase_ID_Token>
          ├─► Body: { prompt: "Explain neural networks" }
          │
          ▼
   LUKE AI Gateway
  (Node.js Express)
          │
          ├─► Step 1: Verify Firebase ID Token
          ├─► Step 2: Classify intent (Static, Live, Media)
          ├─► Step 3: Select optimal model or tool
          ├─► Step 4: Inject API key & dispatch stream request
          │
          ▼
  Provider Endpoint
  (OpenRouter, Groq)
          │
          ├─► Returns Server-Sent Events (SSE) stream
          │
          ▼
   LUKE AI Gateway
          │
          ├─► Streams tokens back in real-time (text/event-stream)
          │
          ▼
  LUKE Client App
  (Renders streaming content card)
```

---

## 3. PROV-IDER ABSTRACTION INTERFACES

The gateway abstracts providers through standardized interfaces:

```typescript
export interface AIModelRequest {
  messages: Array<{ role: string; content: string }>;
  stream: boolean;
}

export interface AIProvider {
  chat(request: AIModelRequest): Promise<Response>;
  stream(request: AIModelRequest): Promise<ReadableStream>;
}
```
This contract allows us to easily add or hot-swap providers (OpenRouter, Gemini, Groq, local llama) without changing client code.
