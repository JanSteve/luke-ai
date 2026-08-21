# LUKE AI — Explicit Permission & Approval Engine

This document details the permission framework that safeguards user data from arbitrary agent activities.

---

## 1. ACTION RISK LEVEL CLASSIFICATIONS

LUKE groups all tool actions into distinct safety levels:

| Risk Level | Action Type | Safety Gate | Examples |
| :--- | :--- | :--- | :--- |
| **LOW** | READ operations | Auto-run if authenticated. | List repositories, scan project documents, search library. |
| **MEDIUM** | WRITE operations | Presents Approval confirmation card. | Create GitHub issue, create project workspace, add memory. |
| **HIGH** | DESTRUCTIVE actions | Blocked by default in Phase 4. | Delete repository, wipe database. |

---

## 2. APPROVAL CONFIRMATION UX FLOW

When a tool requires explicit consent (Risk Level: Medium):
1.  **Intercept**: The gateway server halts execution, logs a `pending` audit entry, and sends an approval request event to the client:
    ```json
    { "type": "approval_required", "toolId": "github_create_issue", "payload": { "repo": "x", "title": "y" } }
    ```
2.  **Render**: The client presents a custom glassmorphic overlay confirmation card showing:
    *   Target Tool ID & Description
    *   Parameters (Target payload details)
    *   Risk Scope warning alerts
3.  **Callback**: The user clicks **Allow** or **Deny**. The client responds to the server with their choice.
4.  **Execute/Reject**: If approved, the server executes the tool. If denied, it aborts immediately and replies to the chat explaining the denial.
