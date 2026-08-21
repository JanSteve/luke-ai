# LUKE AI — Document Ingestion & Hybrid Retrieval Engine

This document details the document indexing and hybrid vector-space retrieval mechanisms.

---

## 1. INGESTION PIPELINE

When a document is uploaded:
1.  **Parsing**: Client-side JavaScript reads file data (TXT/MD/JSON/CSV directly, PDF via PDF.js).
2.  **Normalization**: Cleans text characters and pushes data to `/api/documents`.
3.  **Chunking**: Server splits text into paragraph segments of ~1200 characters.
4.  **Embedding**: Generates embedding arrays (Gemini `text-embedding-004` if key is active; fallback to TF-IDF weights locally).
5.  **Persistence**: Saves chunks and vectors to SQLite `document_chunks`.

---

## 2. HYBRID RETRIEVAL RESOLUTION

LUKE implements a hybrid retrieval ranking workflow:
*   **Semantic Matching**: Computes cosine similarities of high-dimensional vectors for Gemini inputs.
*   **Sparse TF-IDF Cosine Match**: Computes token term overlaps matching query words.
*   **Ranking**: Chunks are ranked by score, returning top 3 matching chunks for context integration.
