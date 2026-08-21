# LUKE AI — Product UI Specifications

This document outlines the layout structures and navigation boundaries of the LUKE workspace interfaces.

---

## 1. PUBLIC MARKETING HERO VIEWS

The public interface (/ marketing container) exposes a premium landing space:
*   **Header Navigation**: Links to `/product`, `/capabilities`, `/security`, and `/download`, with a sign-in popup button on the right.
*   **Interactive Workspace Mockup**: Renders a live simulated prompt chat workspace showing the active intelligence stages (Intent Classification -> Web Search -> Grounded citations mapping).
*   **Problem Statement visual**: Explains LUKE's consolidated workspace vision (replacing separate tabs for chat, search, document reading, and tool permissions).
*   **"How LUKE Thinks" Pipeline**: Node chart tracing steps from user query down to authorized write actions.

---

## 2. AUTHENTICATED WORKSPACE SHELL

The active workspace runtime contains three primary panels:
1.  **Left Sidebar Nav**: Home, Chat, Projects, Library, Skills, Connectors, Memory, Tasks, and Settings routes.
2.  **Center Conversation space**: Composer input area, telemetry Latency stats, and document-style output answers.
3.  **Right Developer Context Inspector Drawer**: Displays active project rules, memories loaded, relevant text chunks, budget estimations, and crawl domains list.
