# LUKE AI — Context Engine Specification

This document details the design and execution parameters of the LUKE Context Engine.

---

## 1. INTENT & CONTEXT RESOLUTION FLOW

When a query is dispatched, the Context Engine coordinates the retrieval of user preferences, active project instructions, and semantic document matches:

```text
               User Prompt
             ("Analyze program...")
                   │
                   ▼
            Context Resolver
      ├── Active Project: instructions
      ├── Scoped Memories: keyword lookup
      └── Scoped Document Chunks: vector search
                   │
                   ▼
            Context Assembly
      (Fits details inside token budgets)
                   │
                   ▼
             Model Dispatch
      (System Prompt contains context)
```

---

## 2. DEVELOPER DIAGNOSTICS & TELEMETRY

To verify context assembly, the server returns a metadata payload to the **Context Inspector** view:
*   **projectName**: Name of the active workspace.
*   **memories**: List of matching memory strings injected.
*   **chunks**: List of matching document text segments with their similarity scores.
*   **tokens**: Cumulative token budget estimate.
