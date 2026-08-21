# Architecture Decision Record (ADR-006)
## Security Strategy: Server-Side AI Gateway

### Context & Problem
In Phase 1, we established client-side code structures but noted that private credentials (such as Groq/Gemini developer keys) were hardcoded. Moving into real integrations, we need to hide these secrets from browser network inspector screens and verify API requests securely.

### Options Considered
1.  **Option A: Direct Client-to-API Calls**: Requires storing keys in client bundles, which makes them extractable.
2.  **Option B: Server-Side AI Gateway**: Creating a Node.js + Express backend middleware that verifies Firebase ID tokens, processes requests, injects credentials, and pipes streams back to the client.

### Decision
*   **Selected Option**: Option B (Server-Side AI Gateway).
*   **Rationale**: Placing all developer API keys behind a server boundary ensures they are never exposed to the client. Using a middleware proxy allows us to parse and verify the user's Firebase ID token on every call, protecting our servers from unauthorized access.

### Consequences
*   *Pros*: Complete API key isolation, backend security validation, rate limiting, and centralized telemetry tracking.
*   *Cons*: Requires maintaining a separate server process and adds a slight latency overhead.
