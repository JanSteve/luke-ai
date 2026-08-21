# Architecture Decision Record (ADR-001)
## Frontend Architecture Choice: Vite + TypeScript

### Context & Problem
The initial LUKE AI prototype was built as a single 90KB `script.js` file with raw CSS and HTML, served statically. This monolith is difficult to maintain, lacks compile-time safety, doesn't support modular component sharing, and makes cross-platform compilation difficult. We need to modularize the application for scale.

### Options Considered
1.  **Option A: Keep Vanilla Monolith**: Simple to serve but doesn't scale.
2.  **Option B: Transition to React / Next.js**: Full-featured framework but adds heavy dependencies, slowing down runtime performance.
3.  **Option C: Vite + TypeScript (Vanilla TS)**: Simple, lightning-fast bundler with typescript compiler support and minimal dependency overhead.

### Decision
*   **Selected Option**: Option C (Vite + TypeScript).
*   **Rationale**: Vite is extremely fast, launches instantly, and compiles static assets cleanly. TypeScript adds robust compile-time validation of our data model interfaces without imposing framework opinions. This keeps our runtime performance high and allows for seamless Tauri integration.

### Consequences
*   *Pros*: Fast boot, strict type checks, easy deployment, low bundle sizes, platform portability.
*   *Cons*: Developers must manage DOM rendering manually (no reactive JSX by default).
