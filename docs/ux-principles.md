# LUKE AI — UX Principles & Design Philosophy

This document outlines the design core principles governing interface interactions, command palette structures, and authorization dialogs.

---

## 1. PRINCIPLE 1: TELEMETRY & CONTEXT TRANSPARENCY

Modern AI users require full visibility into the AI's data retrieval and latency metrics:
*   **Token Budgets**: The Context Drawer exposes estimated prompt tokens to prevent user budget surprises.
*   **Latencies Display**: Header metrics display active request response durations in milliseconds.
*   **Indexed References**: Users can inspect similarity matching scores and document snippets retrieved.

---

## 2. PRINCIPLE 2: COMMAND-FIRST ENVIRONMENT

LUKE provides keyboard navigation to keep developer workflows fast:
*   **Command Palette**: The `Cmd+K` / `Ctrl+K` command panel lists quick navigation links to project routes, connectors, theme toggles, and new chats.
*   **Shortcuts Map**: Accessible shortcuts map inside system settings.

---

## 3. PRINCIPLE 3: VERIFIABLE OUTCOMES & PERMISSIONS

When executing external writing actions with real-world side effects (e.g. creating GitHub issues):
*   **Diagnostic Dialogs**: Explicit permission popup modals act like operating-system authorization windows, displaying exact parameters (target repo, description, write scopes) and authorization buttons.
*   **Verifiable Citations**: Clickable source popups provide direct original URLs and crawl excerpts.
