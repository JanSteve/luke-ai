# LUKE AI — Grounded Citation & Source Verification System

This document outlines the citation compiling system that grounds responses in verified sources.

---

## 1. EVIDENCE GROUNDING ARCHITECTURE

To prevent model hallucinations, any request categorized as `LIVE_RESEARCH` goes through an extraction pipeline before querying the LLM:

```text
                  User Query
                      │
                      ▼
            Web Search Query Planner
                      │
                      ▼
             Candidate Document Fetch
            (Wikipedia, DuckDuckGo)
                      │
                      ▼
         Document Chunking & Matching
         (Extract paragraphs containing
             relevance metrics)
                      │
                      ▼
           Compile Evidence Context
                      │
                      ▼
        Synthesize Grounded Response
        (Model references exact [index])
```

---

## 2. CITATION METADATA CONTRACT

Every research-grounded response contains a JSON metadata block mapping inline references to original source URLs:

```json
{
  "response": "The latest version of the model is v2.5 [1]. It introduced dynamic fallbacks [2].",
  "citations": [
    {
      "index": 1,
      "title": "Google AI Studio Release Notes",
      "url": "https://ai.google.dev/release-notes",
      "snippet": "Gemini 2.5 is now generally available on free tiers."
    },
    {
      "index": 2,
      "title": "Tauri v2.0 Platform Integration",
      "url": "https://v2.tauri.app/changelog",
      "snippet": "Tauri 2 introduces support for mobile platforms and custom notifications."
    }
  ]
}
```

## 3. UI RENDERING CONTRACTS
*   **Inline Links**: Inline numbers (e.g. `[1]`) are rendered as clickable buttons. Clicking on them highlights the matching source card in the chat viewport.
*   **No Hallucinated Citations**: The backend must never generate a citation unless a matching document was retrieved and parsed during the research cycle.
