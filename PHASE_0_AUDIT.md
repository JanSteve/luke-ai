# LUKE AI — PHASE 0: REPOSITORY AUDIT & ARCHITECTURE RESET

This document contains the principal engineering audit of the current LUKE AI repository and maps out the transition from a client-only chatbot to a cross-platform cognitive operating layer.

---

## 1. REPOSITORY AUDIT

### Framework & Build Configuration
*   **Framework**: None. The project is a 100% pure client-side static web application. No framework wrapper (like React, Vue, Next.js, or Vite) is present.
*   **Build Pipeline / Package Manager**: There is no `package.json`, `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, or `node_modules` directory. The codebase consists of raw static HTML, CSS, and JS files.
*   **Environment Files**: No `.env` or configuration templates are present. Settings, credentials, and API connections are directly configured in the source code.
*   **Serving Heuristics**: The app is served client-only over standard protocols (GitHub Pages at `https://janstevedaniel.github.io/luke-ai/` or locally via `file://`).

### Source File Catalog
*   `index.html` (33 KB): The markup entrypoint housing structural views (Welcome screens, sidebars, settings modals, RAG vector search diagnostics, sandboxed iframe code previewers, and sign-in landing overlays).
*   `script.js` (89.8 KB): The entire core application logic. Manages state, Firebase authentication, Groq API SSE stream processing, Wikipedia tools, Gemini/Pollinations image generators, local storage persistence, and fallbacks.
*   `styles.css` (66.9 KB): Custom CSS custom properties, styling tokens, responsive mobile grid rules, and bento dashboard layouts.
*   `rag-worker.js` (5.4 KB): Background Web Worker executing tokenizer splits, TF-IDF calculation, and Cosine Similarity scoring.

---

## 2. FIREBASE AUDIT

**Classification: WORKING (Auth only) / UNUSED (Database/Storage)**

### Status Details
*   **Initialization**: Firebase is initialized client-side in [script.js](file:///Users/janstevedaniel/Downloads/LUKE%20AI%20ASSISTANT%20/script.js#L188-L197) using imports from the gstatic CDN (`https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js`).
*   **Google OAuth Popup Flow**: Fully implemented. `GoogleAuthProvider` is configured, and users authenticate via `signInWithPopup(auth, provider)`.
*   **Auth Persistence**: Handled automatically by Firebase SDK (persisting session states inside IndexedDB).
*   **Auth Observer**: Active using `onAuthStateChanged(auth, (user) => { ... })` to switch between authenticated vs. guest mode limits, customize the welcome text, and manage header avatar displays.
*   **Firebase Database / Storage**: Completely unused. No Firestore, Realtime Database, or Cloud Storage libraries are imported.
*   **Security Rules**: No security rule configurations (like `firestore.rules`) exist in the repository.
*   **UID Utilization**: The Firebase UID (`currentUser.uid`) is only used client-side to name keys for daily local storage quotas. It is not used for backend access rules.

### Recommendation
*   **Preserve Authentication**: The Firebase Authentication flow is correctly configured and working. It should be kept during the redesign.
*   **Desktop/Mobile Migration**: When migrating to Tauri 2 or mobile architectures, `signInWithPopup` is incompatible with desktop windows/native mobile webviews. It must eventually be refactored to support either OAuth loopback listeners or native Google sign-in integrations.

---

## 3. SECURITY AUDIT

> [!CAUTION]
> **CRITICAL SECURITY THREAT: GITHUB TOKEN EXPOSED**
> The git remote configuration contains an exposed, active GitHub Personal Access Token (`ghp_...`) hardcoded inside the remote URL:
> `origin https://JANSTEVEDANIEL:ghp_...`
> **Action Required**: This token must be rotated/revoked immediately at the account level!

### Security Severity Classifications

#### Critical
*   **GitHub PAT Exposure**: An active Personal Access Token is exposed inside the Git remote config (`.git/config`). This token has read/write permissions to the repository.
*   **API Key Hardcoding**: Private developer API keys are hardcoded in the client-side scripts. String segmentation/dynamic concatenation is used to evade push protection, but this offers **no security** once pages are served or inspection is performed.
    *   **Groq API Key**: Hardcoded using split variables `p1` to `p4` in [script.js](file:///Users/janstevedaniel/Downloads/LUKE%20AI%20ASSISTANT%20/script.js#L13-L17).
    *   **Gemini API Key**: Hardcoded using split variables `gk1` to `gk5` in [script.js](file:///Users/janstevedaniel/Downloads/LUKE%20AI%20ASSISTANT%20/script.js#L28-L33).

#### High
*   **Direct API Key Requests**: Requests to Groq and Gemini originate directly from the client browser. Users can extract these keys from browser network inspectors.

#### Medium
*   **LocalStorage Quota Storage**: Daily quotas are tracked inside client `localStorage`. Users can manually edit values (e.g., set image counters back to `0`) to bypass limit restrictions.
*   **Firebase Client API Key**: Hardcoded inside `firebaseConfig`. (Low risk as Firebase Client keys are public by design, but rules must be set up if databases are ever integrated).

#### Recommendation
*   **Secrets Migration Plan**: Migrate all Groq and Gemini API keys to a backend server or sandboxed proxy. Never deploy API credentials to the client.
*   **Rotate Credentials**: Revoke the exposed GitHub token immediately.

---

## 4. CURRENT AI & API AUDIT

### 1. Groq Inference API
*   **Purpose**: Multi-model text inference (Llama 3.3, Llama 3.1, Mixtral, Gemma).
*   **Endpoint**: `https://api.groq.com/openai/v1/chat/completions`
*   **Execution**: Initiated client-side inside `queryGroqWithStreaming` using browser `fetch`.
*   **Streaming**: Enabled via Server-Sent Events (SSE) parsed line-by-line using `TextDecoder`.
*   **Fallback**: None. If the endpoint fails, the app returns a connection error.

### 2. Google Gemini Image API
*   **Purpose**: Primary AI image generation.
*   **Endpoint**: `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=...`
*   **Execution**: Triggered via `executeImageGeneration` when the LLM issues a `generate_image` tool call.
*   **Resiliency Fallback**: If Gemini fails (such as returning a `429` quota limit or `limit: 0` error), it falls back to **Pollinations AI** text-to-image API (`https://image.pollinations.ai/prompt/...`), downloads the blob, and converts it to a Base64 string.
*   **Quotas**: Enforces 1 image/day for Guests, 10 images/day for Signed-In users, and a 6-second cooldown gap lock.

### 3. Wikipedia API (Agentic Web Search Tool)
*   **Purpose**: Retrieves real-time knowledge extracts when the LLM makes a `web_search` tool call.
*   **Endpoint**: `https://en.wikipedia.org/w/api.php`
*   **Execution**: Dispatched client-side via `searchWikipedia(query)`.

---

## 5. CURRENT RAG AUDIT

### Implementation
*   **Supported Formats**: PDFs (extracted page-by-page via PDF.js on the UI thread) and TXT, Markdown, JSON, CSV (processed as plain text via `FileReader`).
*   **Worker Architecture**: Background thread (`Worker('rag-worker.js')`) handles indexing, chunking, and similarity calculations. A main-thread synchronous fallback structures calculations if Web Worker construction fails.
*   **Chunking Logic**: Splits text into paragraphs and aggregates them into blocks of ~1000-1200 characters.
*   **TF-IDF Indexing**: Processes terms to compute Term Frequency (TF) per chunk and Inverse Document Frequency (IDF) with logarithmic smoothing.
*   **Similarity calculation**: Vector Cosine Similarity scores query tokens against chunk vectors.
*   **Context Injection**: Injects the top 3 scored paragraphs into the system instructions template before querying Groq.

### Limitations
*   **No Semantic Embedding**: Relies on literal keyword matching (TF-IDF). Words like "dog" and "canine" will have no vector relationship.
*   **UI Thread Extraction**: Extracting text from massive PDFs happens on the main thread, causing frame drops during document loading.

---

## 6. CURRENT UI AUDIT

| Component | Current Tech | Audit Classification | Recommendation |
| :--- | :--- | :--- | :--- |
| **Onboarding Overlay** | CSS Glassmorphism | **REFACTOR** | Move to structured routes, update login flow to handle secure callbacks |
| **Welcome Bento Grid** | Custom Grid Layout | **KEEP** | Retain dashboard structure but populate with dynamic user-centric data |
| **Chat Bubble Viewport** | DOM Append / Markdown | **REFACTOR** | Migrate to modular visual cards with support for rich text, codes, and citations |
| **Settings Panel** | Sliding CSS Div | **REPLACE** | Create a dedicated Settings route containing integrations, keys, and profiles |
| **Telemetry Chart** | Inline SVG Lines | **KEEP / REFACTOR** | Refactor telemetry calculation to trace backend routing speeds |
| **Arena comparative View**| Grid Split Container | **KEEP** | Highly visual feature; optimize performance during parallel streaming |
| **RAG Vector Inspector** | Sidebar Debug Panel | **MIGRATE / KEEP** | Reposition into a developer diagnostic tool |
| **Sandboxed Code Preview**| Isolated iframe | **KEEP** | Keep sandboxed previewer for safe client-side code validation |

---

## 7. MIGRATION PLAN

Based on the audit, LUKE AI must undergo a **Substantial Rebuild (Option C)**:
1.  **Keep UI Elements**: The CSS design tokens, custom keyframe animations, glassmorphic styles, sandboxed code execution, and telemetry UI should be preserved or ported.
2.  **Rebuild Core State & Routing**: Move away from a single 90KB `script.js` file. Establish a modular framework (Vite + TypeScript) with clean state boundaries.
3.  **Backend Proxy Migration**: Shift Groq, Gemini, and future APIs to a secure middleware/backend proxy (e.g., node servers or serverless functions) to protect API keys.

---

## 8. PHASE 0 CONCLUSION & BLOCKERS

### Blockers for Phase 1
1.  **GitHub Token Revocation**: Revoke and rotate the exposed PAT token immediately.
2.  **API Key Security**: Establish a backend proxy or configure serverless functions to secure the Groq and Gemini API keys.
