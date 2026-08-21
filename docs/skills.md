# LUKE AI — Skills & Cognitive Workflows

This document describes the design of Skills in the LUKE AI platform and how they differ from Connectors.

---

## 1. CONCEPTUAL ARCHITECTURE: SKILLS VS. CONNECTORS

*   **Connector**: A bridge to an external API (such as GitHub or Google Drive). Connectors handle OAuth authentications, session configurations, and raw endpoint payloads.
*   **Skill**: A higher-level cognitive capability or workflow (such as Research Analyst, Resume Analyzer, or Document Analyst). A skill orchestrates multiple tools, context layers, and system prompt instructions to achieve a specific user goal.

---

## 2. SKILL DATA STRUCTURE

```typescript
export interface Skill {
  id: string;
  name: string;
  description: string;
  instructions: string; // Specialized system instructions
  tools: string[]; // List of tool IDs this skill is authorized to invoke
  status: 'active' | 'available';
}
```

---

## 3. PHASE 4 ACTIVE SKILLS

LUKE AI registers three active reference skills by default:
1.  **Research Analyst**: Combines Wikipedia search with evidence extraction to answer current events queries.
2.  **Document Analyst**: Scours project document RAG chunks to answer queries on uploaded files.
3.  **Image Designer**: Connects text prompts to generative adapters (Gemini / Pollinations) and routes files to the library.
