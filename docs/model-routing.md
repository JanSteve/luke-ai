# LUKE AI — Model & Intent Routing Engine

This document details the routing engine designed to manage model selection, separate static knowledge from live research, and coordinate self-healing fallback generation.

---

## 1. STATIC KNOWLEDGE VS. LIVE INFORMATION

One of LUKE's core future capabilities is separating static model knowledge from live information retrieval to ensure answers are both fast and accurate.

```text
               User Request
                    │
                    ▼
           Intent Detection Classifier
                    │
         ┌──────────┴──────────┐
         ▼                     ▼
  Static Request         Live Request
  (Code, Definitions)    (News, Open Positions, Trends)
         │                     │
         ▼                     ▼
    Groq Router         Research Router
   (Fast/Cheap model)   (Wikipedia/Search Engine)
         │                     │
         │                     ▼
         │             Citations Engine
         │             (Build Footnotes)
         │                     │
         └──────────┬──────────┘
                    ▼
             Synthesized Stream
```

### Static Requests
*   **Definition**: General requests that do not depend on real-time event states.
    *   *Example*: "What is recursion?" or "Write a python regex to parse email addresses."
*   **Routing**: Routed directly to fast, cost-effective models (e.g., Llama 3.1 8B or Gemma 2 9B) via the Groq LPU API.

### Live Requests
*   **Definition**: Questions regarding current events, trends, or specific queries needing lookup.
    *   *Example*: "What are the latest AI models released this month?" or "What AI internships are currently open?"
*   **Routing**:
    1.  The classifier identifies live information intent.
    2.  The **Live Research Engine** dispatches search queries (via search APIs or site parsers).
    3.  The **Evidence & Citation Engine** parses search page results, extracts text, and maps structured source coordinates.
    4.  The final payload (context + verified sources) is sent to the LLM to write a grounded response referencing exact citations.

---

## 2. DYNAMIC IMAGE GENERATION ROUTING

LUKE AI handles image generation tasks by treating image creation as an agentic tool flow with structured fallbacks.

```text
User asks: "Create an image of..."
                 │
                 ▼
         Intent Detected
                 │
                 ▼
        Check Daily Quotas
       (LocalStorage / DB)
                 │
                 ▼
    Dispatch Gemini 2.5 Image
                 │
      ┌──────────┴──────────┐
   Success                Failure (Quota/429)
      │                     │
      ▼                     ▼
Render Base64 image   Activate Fallback
                      (Pollinations API)
                            │
                            ▼
                      Fetch Blob -> Base64
                            │
                            ▼
                      Render Base64 image
```

*   **Try Gemini First**: The image router dispatches the request to the `gemini-2.5-flash-image` API using the Google developer key.
*   **Bypass / Fallback**: If Gemini fails (returning a `429` rate limit or `400` quota limit/`limit: 0` error), the router catches the exception and falls back to **Pollinations AI** text-to-image API.
*   **Consistent Output Interface**: Both providers return raw image payloads, which are rendered inside glassmorphic cards with inline one-click download buttons.
