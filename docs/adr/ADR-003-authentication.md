# Architecture Decision Record (ADR-003)
## Authentication Layer: Firebase Authentication (Google OAuth 2.0)

### Context & Problem
We require a secure, reliable user authentication mechanism that operates consistently across Web, Desktop, and Mobile interfaces.

### Options Considered
1.  **Option A: Custom JWT Auth Backend**: Requires building and hosting a custom user database, session handling, token rotation, and credential protection.
2.  **Option B: Firebase Authentication**: Standardized SDK providing secure OAuth popups and redirects, token rotations, and session caching in IndexedDB.
3.  **Option C: Supabase Auth**: Alternative OAuth manager with similar features.

### Decision
*   **Selected Option**: Option B (Firebase Authentication).
*   **Rationale**: The existing codebase has a working Google OAuth sign-in flow powered by Firebase SDK. It is highly secure, handles session refreshes automatically, and preserves the user's logged-in status. We keep this architecture to minimize refactoring risk.

### Consequences
*   *Pros*: Zero-maintenance auth database, secure Google popup flows, session state persistence.
*   *Cons*: OAuth popup redirects require custom domain setups in production to mask third-party Firebase URLs.
