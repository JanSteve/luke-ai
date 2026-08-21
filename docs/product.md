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

---

## 5. AUTHENTICATION & BRAND IDENTITY

LUKE AI must deliver a single cohesive user experience. Internal infrastructure names, Firebase project keys, or implementation details must never be exposed to the user.

### Desired Authentication Flow UX
The authentication flow must follow this progression:
```text
                  LUKE Startup
                       │
                       ▼
      LUKE Branded Onboarding Splash Screen
           (Logo + "Continue with Google")
                       │
                       ▼
     Official Google OAuth Consent Prompt
   (Configured with App Name "LUKE AI" & Logo)
                       │
                       ▼
                Return to LUKE
                       │
                       ▼
       LUKE Branded Loading / Init State
                       │
                       ▼
             User Workspace Dashboard
```

### Brand Presentation Rules
*   **Legitimate Consent Redirection**: During Google sign-in, do not attempt to recreate or mimic Google's official credentials popups or account selection menus. Allow standard system redirection to occur securely.
*   **OAuth Brand Alignment**: The Google OAuth Consent display name must be set explicitly to `LUKE AI`, with matching logos and support documentation links, to guarantee a consistent app identity across third-party screens.
*   **Mask Technical Identifiers**: Remove references to internal project IDs (e.g., `luke-ai-69270`) in browser headers or redirect templates by custom branding client domains.

