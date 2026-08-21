# LUKE AI — Live Research & Citations Engine

This document defines the architectural guidelines for separating static model knowledge from live web research, and how citations are compiled and rendered.

---

## 1. STATIC KNOWLEDGE VS. LIVE INFORMATION CLASSIFICATION

To maximize speed and minimize query costs, the orchestrator classifies user prompts into two distinct pathways:

1.  **Static Pathway (Model Knowledge)**:
    *   *Triggers*: Coding questions, general writing help, static definition lookups ("What is binary search?").
    *   *Action*: Prompts are routed directly to the LLM (e.g., Llama 3.1 8B via Groq) without external tools.
2.  **Live Pathway (Live Research)**:
    *   *Triggers*: Real-time lookups, current events, job postings, financial queries, product comparison ("What AI internships are open right now?").
    *   *Action*: The orchestrator dispatches web queries, scrapes relevant search pages, extracts evidence blocks, and presents them as system rules to the model.

---

## 2. CITATION & EVIDENCE EXTRACTION PIPELINE

When a live research session is initiated, the orchestrator performs the following operations:

```text
               User Query
                   │
                   ▼
       Execute Search queries
         (Wikipedia, Google)
                   │
                   ▼
         Scrape Search Pages
                   │
                   ▼
     Sentence Chunking & Text Extraction
                   │
                   ▼
       Relevance Extraction (TF-IDF/Semantic)
                   │
                   ├────────────────────────┐
                   ▼                        ▼
        Grounded Context Chunks      Source Citations
        (Injected into System)     (Title, URL, Segment)
                   │                        │
                   └──────────┬─────────────┘
                              ▼
                        LLM Synthesis
                              │
                              ▼
                      Output with Citations
                       (e.g., "See [1]")
```

### Citation Integrity Rules
*   **No Hallucinations**: Every cited fact must map to a verified text segment in the retrieved source.
*   **Consistent Identifiers**: Inline citations are rendered as indexed tokens (e.g., `[1]`, `[2]`).
*   **Source Cards**: Clicking on an inline token highlights the corresponding card inside the message metadata view, displaying:
    *   Source Title
    *   Original URL
    *   Extracted Text Quote (evidence verification)
    *   Trust Score metrics
