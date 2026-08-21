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

---

## 4. AUTHENTICATION & BRAND IDENTITY

To guarantee a unified brand identity across platforms, the system must separate client-controlled authentication UI layouts from native third-party authentication channels, using custom redirect routing.

```text
       LUKE Client
     (Vite UI Layer)
            │
            ├─► Presents: LUKE Logo, Branding elements
            ├─► Triggers: Google Authentication
            │
            ▼
     Secure Redirect
  (Authentication Proxy)
            │
            ├─► Masks: Firebase project details (e.g. luke-ai-69270)
            ├─► Custom Domain: auth.lukeai.com / lukeai.com
            │
            ▼
   Google OAuth Consent
     (Official Dialog)
            │
            ├─► Presents: App Name "LUKE AI" & verified logo
            └─► Action: Returns secure JWT back to the proxy
```

### Technical implementation Guideline
1.  **Proxy domain masking**: Client-side Firebase configurations (such as `authDomain: "luke-ai-69270.firebaseapp.com"`) must be updated in production to use custom branded domains. By setting `authDomain: "auth.lukeai.com"`, browser redirection parameters will display the branded domain instead of the Firebase default subdomain.
2.  **Secure callback handling**: All post-authentication actions (session retrieval, JWT parsing, IndexedDB session storage initialization) must execute inside a branded, custom loading view that verifies the return code and loads the user workspace cleanly without flashing generic authentication states.
3.  **Authorized Host boundaries**: The OAuth credentials setup on Google Cloud Console must strictly define authorized Javascript origins and redirect URIs to prevent host hijacking while keeping local dev routes (`http://localhost:5173`) open.

---

## 5. SECURE AI GATEWAY LAYER

To decouple external LLM providers and secure sensitive API keys, the system introduces a server-side gateway middleware:

```text
  LUKE Client App (Web / Desktop)
                │
                ├─► POST /api/chat (Header: Authorization: Bearer JWT)
                │
                ▼
      Secure AI Gateway Proxy
                │
                ├─► Step 1: Validates JWT signature via Firebase Public Keys
                ├─► Step 2: Injects Server-side Environment Keys
                │
                ▼
        AI Model Provider
```

*   **Token Authentication**: The gateway must verify the signature of the incoming JWT (`Authorization: Bearer <token>`) using Google’s public certificate keys, extracting the user’s authenticated UID safely.
*   **Abuse Prevention**: Introduce server-side IP validation and user session rate-limiting to prevent request exhaustion attacks.

---

## 6. TOOL SYSTEM & CONNECTORS LAYER

LUKE isolates tools (actions) from skills (cognitive workflows) and connectors (external API sessions) to support granular access controls:

*   **Tool Registry**: A central server-side catalog representing executable tasks.
*   **Connectors**: Bridges that store OAuth sessions and credentials securely.
*   **Permission Engine**: Validates every tool execution request against the tool's risk level. MEDIUM-risk WRITE actions are suspended, prompting the user for approval.

---

## 7. LIVE RESEARCH ENGINE

LUKE integrates a pluggable `ResearchEngine` that answers queries using fresh information before dispatching system prompts to reasoning models:
*   **Pluggable Adapters**: Normalizes outputs from Tavily, Serper, and Wikipedia.
*   **Grounding constraint**: Injects ranked snippets into the Context Engine, enforcing strict URL verification to prevent hallucinations.



