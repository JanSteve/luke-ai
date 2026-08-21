# LUKE AI — Product Vision & Core Guidelines

This document outlines the product direction for the next generation of LUKE AI.

---

## 1. THE LONG-TERM VISION

> **LUKE is a personal AI operating layer that turns human intent into verified information, useful outputs, and permissioned real-world actions.**

LUKE is **not** another generic chatbot. The product interface, workflows, and tools must focus on executing tasks autonomously, grounding information in evidence, and acting on the user's behalf.

---

## 2. KEY CAPABILITY MODULES

Eventually, the system will support the following product capabilities:

*   **Live/Current Web Research**: Answering questions with real-time dynamic queries, separating static model knowledge from live information.
*   **Source Verification & Citations**: Ensuring all outputs are grounded in verifiable, structured citations.
*   **AI Model Routing**: Intelligently routing user requests to the most efficient model or provider (e.g., Groq, Google, OpenRouter).
*   **Dynamic Image Generation**: Routing image prompts to different generators (Gemini, Pollinations, Imagen) based on cost, speed, and capabilities.
*   **Projects & Library**: A persistent context workspace to organize chats, files, and outputs into workspace project directories.
*   **Skills & Connectors**: Extendable agent tools allowing users to plug in external services (APIs, calendars, local file editors).
*   **Memory**: A long-term semantic memory module that remembers key user details, preferences, and developer notes across conversations.
*   **Permissioned Actions & Long-Running Tasks**: Running tasks (like web scraping or API syncing) in the background with user permissions required for destructive actions.
*   **Voice Integration**: Natural, native voice input and speech synthesis controls.

---

## 3. EVENTUAL PRODUCT VIEWS

The redesign layout will eventually support:
*   **Home**: The primary personalized bento starting space.
*   **Chat**: The conversational and agent execution interface.
*   **Projects**: Workspaces grouping documents and files.
*   **Library**: Persistent saved outputs, code segments, and generated assets.
*   **Skills**: Catalog of enabled tools and user scripts.
*   **Connectors**: External integrations and API links.
*   **Memory**: Observability panel showing stored user profiles.
*   **Tasks**: Background execution monitoring.
*   **Activity**: Telemetry logs and analytics dashboards.
*   **Settings**: Model configuration, key vaults, and theme preferences.

---

## 4. CROSS-PLATFORM SYSTEM

The future platform strategy targets native desktop and mobile application frameworks:
*   **macOS / Windows**: Native desktop builds via **Tauri 2** to support local filesystem access, background tasks, and low latency.
*   **iOS / Android**: Responsive mobile applications.
*   **Web**: Desktop-optimized SaaS dashboard.
