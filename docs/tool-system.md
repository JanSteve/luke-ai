# LUKE AI — Tool System Architecture

This document describes the design of the modular Tool System and Tool Registry in the LUKE AI platform.

---

## 1. DESIGN RATIONALE

LUKE AI decouples the LLM from direct execution by implementing a **sandboxed Tool System**:
*   **Orchestration**: The model router outputs structured tool calls (using OpenAI-compatible schemas).
*   **Encapsulation**: Every tool is registered inside a central registry with strict schemas and risk levels.
*   **Verification**: The Tool Engine routes requests through a **Permission Engine** before execution.

---

## 2. TOOL PROTOCOL CONTRACT

Every tool implements the standard `Tool` interface:

```typescript
export interface Tool {
  id: string;
  name: string;
  description: string;
  category: 'research' | 'documents' | 'projects' | 'connectors' | 'media' | 'utilities';
  inputSchema: Record<string, any>;
  outputSchema: Record<string, any>;
  riskLevel: 'low' | 'medium' | 'high'; // low = automatic READ, medium = WRITE approval, high = DESTRUCTIVE block
  execute(args: any, context: { userId: string; projectId: string | null }): Promise<any>;
}
```

---

## 3. FIRST-PARTY TOOL REGISTRY

The gateway server registers the following internal tools by default:

| Tool ID | Category | Risk Level | Description |
| :--- | :--- | :--- | :--- |
| `search_project_documents` | documents | low | Scans document chunks scoped to the active project. |
| `get_project_context` | projects | low | Fetches active project instructions and memories. |
| `search_library` | media | low | Queries assets registered in the project library. |
| `create_project` | projects | medium | Initializes a new project workspace. |
| `create_memory` | projects | medium | Saves an explicit memory context. |
| `generate_image` | media | medium | Generates base64 images and archives them in the library. |
