# LUKE AI — Connector Integration & OAuth Token Isolation

This document outlines the Connector System and the secure server-side token management strategy.

---

## 1. SECURE TOKEN ISOLATION

To prevent token theft and session hijack attacks, the Connector System enforces **Server-Side Token Isolation**:

```text
  Client App (Vite UI)
            │
            ├─► Request: GET /api/connectors/github/repos
            ├─► Header: Authorization: Bearer <Firebase_ID_Token>
            │
            ▼
     LUKE AI Gateway
            │
            ├─► Step 1: Authenticates user UID
            ├─► Step 2: Fetches encrypted access token from SQLite
            ├─► Step 3: Executes call to GitHub REST API with Token
            │
            ▼
    GitHub REST API
```
*   **Zero-Exposure**: The client browser never receives the OAuth access tokens or developer secrets. 
*   **Storage**: Access tokens are stored in the server's SQLite database (`connector_accounts` table).

---

## 2. GITHUB REFERENCE CONNECTOR

LUKE implements **GitHub** as the first reference connector with READ scopes:
*   `github_list_repos`: Lists the authenticated user's repositories.
*   `github_list_issues`: Lists open issues inside a repository.
*   `github_read_file`: Fetches raw file content from a repository branch.

---

## 3. CONNECTOR STATES
*   **Connected**: Access token is present and validated against the provider.
*   **Disconnected**: No credentials stored.
*   **Auth Required**: Credentials expired or revoked.
