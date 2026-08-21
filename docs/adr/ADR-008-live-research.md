# Architecture Decision Record (ADR-008)
## Execution Model: Modular Research Engine

### Context & Problem
To answer questions where freshness matters, LUKE requires live information. However, placing search, fetch, parsing, and ranking code directly inside the Express gateway server causes monolithic bloat and slows down basic chat executions.

### Options Considered
1.  **Option A: Direct Gateway Search**: Write all Wikipedia and Tavily fetch endpoints directly inside the `/api/chat` router in `server/index.js`.
2.  **Option B: Browser Rendering Agent (Puppeteer/JSDOM)**: Load full headless browsers to scrape website pages. High operational cost, slower load times, and risk of anti-bot blocks.
3.  **Option C: Decoupled Research Pipeline**: Separate concerns into a dedicated module `server/research.js` using light HTTP fetch controls, Abort controllers, and custom ranking heuristics.

### Decision
*   **Selected Option**: Option C (Decoupled Research Pipeline).
*   **Rationale**: Isolating query classification, SearchProvider adapters, deduplication, and ranking in `research.js` keeps the Express server fast, makes search providers pluggable, and allows us to easily test research components in isolation.

### Consequences
*   *Pros*: Lightweight, easily testable search provider adapters, zero Puppeteer dependency overhead.
*   *Cons*: Simple regex parsing might skip content embedded inside dynamic client-rendered JavaScript frameworks (SPAs).
