# LUKE AI — Development & Migration Roadmap

This document outlines the migration phases required to transform the static LUKE AI prototype into an enterprise-grade cognitive operating layer.

---

## MIGRATION PHASES

### Phase 0: Audit & Architecture Reset (CURRENT)
*   [x] Perform deep inspection of repository source files.
*   [x] Document security threats (Exposed GitHub token, hardcoded API keys).
*   [x] Create architecture diagrams and module designs.
*   [x] Establish product direction and target interfaces.

### Phase 1: Security Hardening & Backend Setup
*   [ ] Rotate the compromised GitHub Personal Access Token at the account level.
*   [ ] Establish a secure backend API proxy (using Node.js, Express, or Serverless functions) to house Groq and Gemini API keys.
*   [ ] Modify client-side fetches to route through the secure proxy instead of calling provider endpoints directly.
*   [ ] Port Firebase Authentication popup flows to support secure cross-origin redirection.

### Phase 2: Build Pipeline & TypeScript Migration
*   [ ] Introduce **Vite** as the modern project bundler.
*   [ ] Set up **TypeScript** and configure compiler rules (`tsconfig.json`).
*   [ ] Modularize the single 90KB `script.js` file into clean directories:
    ```text
    src/
    ├── components/
    ├── services/
    ├── store/
    ├── types/
    └── workers/
    ```
*   [ ] Implement a lightweight client-side router (e.g., hash routing) to support page transitions (Home, Chat, Projects, Settings).

### Phase 3: Replaceable Engine Implementations
*   [ ] Implement the modular `ModelRouter` interface to swap between Groq, Gemini, and OpenRouter endpoints.
*   [ ] Set up the `MediaRouter` for image generation, supporting Gemini 2.5 Flash, Pollinations, and Imagen 4.0 models.
*   [ ] Standardize the Tool Calling contracts for agent actions.

### Phase 4: Dense Vector RAG Upgrades
*   [ ] Move PDF text extraction entirely into a background Web Worker process to prevent main thread rendering lag.
*   [ ] Migrate the TF-IDF search to a local dense semantic embedding process (e.g., using ONNX runtime and Transformers.js) to support vector-based semantic search.
*   [ ] Implement vector document persistence inside IndexedDB.

### Phase 5: Tauri 2 Desktop & Mobile Packaging
*   [ ] Add the **Tauri 2** Rust layer to package the Vite front-end as a native macOS and Windows app.
*   [ ] Bind native desktop shortcuts, system tray widgets, and local folder permissions.
*   [ ] Optimize mobile layouts for iOS/Android WebView compilation.
