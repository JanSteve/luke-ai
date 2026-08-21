# LUKE AI — Citation & Grounding Pipeline

This document outlines the strict citation grounding rules and visual hoverable tooltip layouts.

---

## 1. STRICT GROUNDING ASSURANCE

LUKE enforces strict factual grounding to prevent hallucinations:
*   **Retrieved Check**: A citation is only allowed if its source URL was actually retrieved and returned by the active `SearchProvider`. Citations cannot be synthesized or fabricated.
*   **System Prompts Grounding**: The resolved text segments are appended directly as grounding context inside the system instruction space.

---

## 2. CITATION UX LAYOUT

The client application renders a premium visual interaction:
1.  **Inline Markers**: Citation tags (e.g. `[1]`) in the chat text block are parsed and converted to clickable marker anchors:
    ```html
    <a href="#" class="chat-citation-marker" data-index="1">[1]</a>
    ```
2.  **Preview Modal Details**: Clicking a marker anchors a fixed modal details popup `#citation-popup` next to the trigger node showing:
    *   Source Title
    *   Domain name
    *   Excerpts of crawled text matching user query terms
    *   Publication Date (if detected)
    *   Link to visit the original source url
3.  **Sources Panel**: Users can expand the **Research Sources** panel inside the Context Drawer to view all references, domain listings, and relevancy rankings.
