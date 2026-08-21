# LUKE AI — Live Research Engine Specification

This document details the modular Live Research Engine implemented in Phase 5.

---

## 1. PIPELINE DECOUPLING

To avoid monolithic growth inside the gateway server, the Live Research pipeline is isolated in `server/research.js` and coordinates several modular components:

```text
               User Query
                   │
                   ▼
            QueryClassifier
      (STATIC | RECENT | LIVE | TODAY | DATE | SOURCE)
                   │
         ┌─────────┴─────────┐
      STATIC                Others
         │                   │
         │                   ▼
         │             SearchProvider
         │             (Tavily | Serper | Wikipedia)
         │                   │
         │                   ▼
         │             SourceFetcher
         │        (Light fetch + 3s limit)
         │                   │
         │                   ▼
         │             Deduplicator
         │       (Clean fragments/query params)
         │                   │
         │                   ▼
         │             SourceRanker
         │      (Relevance + Domain Authority)
         │                   │
         │                   ▼
         └──────────┬────────┘
                    ▼
             Context Assembly
```

---

## 2. ADAPTER DESIGN

The `SearchProvider` coordinates multiple API integrations through normalization adapters:
*   **Tavily Search**: Selected if `TAVILY_API_KEY` is configured.
*   **Serper Google Search**: Selected if `SERPER_API_KEY` is configured.
*   **Wikipedia Search**: Zero-config fallback adapter that runs out-of-the-box.

---

## 3. DOMAIN AUTHORITY HEURISTICS

The `SourceRanker` scores retrieved references using documented heuristics:
*   **Government Sites** (`.gov`): +10 authority points.
*   **Academic Portals** (`.edu`): +8 authority points.
*   **Official Documentation**: +7 authority points.
*   **Verified News Channels**: +5 authority points.
