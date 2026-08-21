# Architecture Decision Record (ADR-005)
## Live Information & Citations Architecture

### Context & Problem
LLMs suffer from static knowledge cutoffs and hallucinations when answering questions about current events or looking up real-time resources. We need a way to verify and cite live information source facts.

### Options Considered
1.  **Option A: Simple System Prompting (Search Tool)**: Passing queries to a search API and appending the raw page results to the prompt context.
2.  **Option B: Grounded Research & Citations Pipeline**: Performing search queries, parsing and chunking retrieved text segments, executing local similarity rankings, and returning only relevant evidence blocks with source coordinates (URL, snippet, title) back to the model.

### Decision
*   **Selected Option**: Option B (Grounded Research & Citations Pipeline).
*   **Rationale**: This keeps LLM token contexts compact and cheap while ensuring every answer is grounded in verifiable evidence. Citations are presented as inline links mapping to visible source cards in the UI, allowing users to verify facts.

### Consequences
*   *Pros*: High factual accuracy, clickable source cards, reduced hallucinations.
*   *Cons*: Multiple web fetches during the research phase can slow down the initial time-to-first-token (TTFT) for live queries.
