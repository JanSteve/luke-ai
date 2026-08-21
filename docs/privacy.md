# LUKE AI — Privacy Center Architecture

This document outlines the privacy-by-design guidelines, user data rights, and control architectures implemented in the LUKE AI platform.

---

## 1. PRIVACY BY DESIGN PRINCIPLES

LUKE AI is designed to protect user privacy through strict client-side data boundary controls:
*   **Local Processing**: Tasks like PDF text extraction, document parsing, and token matches run entirely inside the client (Web Worker threads or browser DOM scripts). No raw documents are sent to external servers unless required by a cloud tool.
*   **Decoupled Intelligence**: Private API keys and user credentials are proxy-masked, preventing third-party model providers from tracking individual IP coordinates.

---

## 2. USER DATA CONTROL CONTRACTS

The application architecture must expose a unified "Privacy Center" setting tab providing:

### 1. Account Deletion
*   **Action**: Purges all user metadata, cloud-backed projects, active subscription details, and persistent files.
*   **Requirement**: Users confirm action via Firebase MFA re-authentication.

### 2. Conversation & Workspace Purge
*   **Action**: Users can delete individual message threads or wipe entire workspace projects.
*   **Callback**: Clears local caches (`localStorage` and IndexedDB) and dispatches delete requests to the backend database.

### 3. Client Memory Settings
*   **Action**: A dedicated "Memory Editor" allows users to inspect, modify, or completely delete stored profile facts and preferences LUKE saves.

### 4. Data Portability
*   **Action**: One-click option to download a structured JSON file containing all user-created conversations, projects, list of document indices, and activity logs.

---

## 3. SEARCH ENGINE & WEB RETRIEVAL PRIVACY BOUNDARIES

When performing live research tasks:
*   **Prompt Sanitization**: Stored workspace documents, instructions, and user memories are strictly withheld from search queries.
*   **Minimalist Queries**: The search query dispatched to Tavily or Serper contains only the immediate query string typed by the user, protecting context databases from crawling profiles.
