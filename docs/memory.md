# LUKE AI — Semantic Memory Vault Specification

This document details the memory vault system, user control protocols, and isolation boundaries.

---

## 1. MEMORY TYPES & SCOPES

LUKE classifies saved context statements into distinct scopes to ensure privacy:
*   **Global Memories**: User-wide configurations (e.g. "Preferred text editor is Vim"). Retrieved across all project workspaces.
*   **Project Memories**: Scoped strictly to a specific `project_id`. A request inside Project A cannot retrieve Project B scoped memories.

---

## 2. CREDENTIAL PROTECTION FILTER

To prevent security leaks, the memory POST endpoint evaluates text inputs before saving:
*   **Credential Patterns blocked**: Strings containing `ghp_`, `sk-`, `AIza`, `password`, `secret`.
*   **Rejection Response**: Returns a `400 Bad Request` with: `"LUKE memory protection policy blocked saving credential pattern."`

---

## 3. USER MANAGEMENT CONTROLS
*   **Transparency**: Users can view all saved memories inside the **Memory Vault** view.
*   **Deletion**: One-click deletion terminates the memory row from the SQLite database.
