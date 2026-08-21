# Architecture Decision Record (ADR-004)
## Model-Agnostic Model Router Architecture

### Context & Problem
We want to protect users from having to select specific LLM configurations or understand model details. We also need to keep the system modular so we can switch between providers (Groq, OpenAI, Google, local models) without updating UI layouts.

### Options Considered
1.  **Option A: Hardcoded Client-Side Provider Calls**: Simple but exposes private keys, is fragile to API shifts, and requires client modifications to update providers.
2.  **Option B: Decoupled Model Router**: A single abstract routing class in TypeScript that routes completions to a secure backend proxy. The proxy handles endpoint integration and API key injection.

### Decision
*   **Selected Option**: Option B (Decoupled Model Router).
*   **Rationale**: This ensures all prompt dispatches occur through a single unified contract. The frontend remains agnostic of the underlying model provider, and private API keys are kept secure behind our backend boundary.

### Consequences
*   *Pros*: Complete modularity, secure credential management, easy hot-swaps of model engines.
*   *Cons*: Imposes a minor request latency overhead due to proxy middleware routing.
