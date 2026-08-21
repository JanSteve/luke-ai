# LUKE AI — Proposed System Architecture

This document describes the proposed modular architecture for the next generation of LUKE AI.

---

## 1. CONCEPTUAL ARCHITECTURE

The core design principle is complete modularity. Every external service (AI models, web search, image generators, database storage) must be replaceable through standardized interfaces.

```text
LUKE AI Core Layer
│
├── UI (Modular UI Views: Home, Chat, Projects, Settings)
│
├── Intent / Orchestrator (Analyzes intent, creates plans, invokes actions)
│
├── Model Router (Routes prompts to best-fit API: Groq, Gemini, OpenRouter)
│
├── Live Research Engine (Performs concurrent web queries + extracts text)
│
├── Evidence / Citation Engine (Verifies facts and builds structured footnotes)
│
├── Memory (Vector storage for long-term user preferences and context)
│
├── Projects (Workspace context containers linking files and prompts)
│
├── Library (Persistent directory of user-created outputs)
│
├── Skills (Custom tool definitions and executable scripts)
│
├── Tool System (Standardized function calling interface)
│
├── Connector System (API gateways to external platforms: GitHub, Drive, etc.)
│
├── Media / Image Generation (Dynamically routes text-to-image prompts)
│
├── Permission System (User confirmation gate for remote actions)
│
├── Task System (Background job scheduler for long-running workflows)
│
├── Storage (SQLite / LocalStorage abstraction layer)
│
├── Authentication (Firebase Authentication / OAuth adapters)
│
└── Platform Adapters (Tauri Core for desktop; WebView for web/mobile)
```

---

## 2. MODULAR INTERFACES

### replaceable Model Providers
All text generation requests pass through a `ModelRouter` interface:
```typescript
interface ModelRouter {
  route(prompt: string, options: RouteOptions): Promise<AsyncIterable<StreamChunk>>;
}
```
Changing providers from Groq to OpenRouter or a local llama model will only require registering a new provider class matching this interface.

### replaceable Image Providers
Image generation requests are routed through a `MediaGenerator` engine:
```typescript
interface MediaGenerator {
  generate(prompt: string, provider: 'gemini' | 'pollinations' | 'imagen'): Promise<ImageResult>;
}
```

### replaceable Research Engines
Live research is separated from standard text completions. If the Orchestrator detects a request requiring live information, it routes it to the `LiveResearchEngine`:
```typescript
interface ResearchEngine {
  search(query: string): Promise<ResearchReport>;
}
```

---

## 3. PLATFORM ADAPTER STRATEGY

To target macOS, Windows, iOS, Android, and Web, LUKE AI will employ a unified codebase:
1.  **Core Core Logic**: Written in TypeScript (framework-agnostic), containing state management, RAG processing, and API wrappers.
2.  **Platform Adapters**:
    *   **Desktop (macOS/Windows)**: Bound via **Tauri 2**, allowing the core logic to communicate with Rust bindings for native local file access and system notifications.
    *   **Mobile (iOS/Android)**: Bundled using responsive WebView containers or native wrappers.
    *   **Web**: Run as a secure client-side build accessing the backend API proxy.
