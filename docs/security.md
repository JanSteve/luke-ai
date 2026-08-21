# LUKE AI — Security Audit & Remediation Plan

This document details the security vulnerabilities identified during the Phase 0 audit and provides specific remediation instructions.

---

## 1. CRITICAL VULNERABILITY: EXPOSED GITHUB PERSONAL ACCESS TOKEN (PAT)

*   **Location**: Git Remote Configuration (`.git/config` and remote list).
*   **Vulnerability**: The remote push/fetch URL is configured with an active GitHub Personal Access Token (`ghp_...`) hardcoded in plain text.
*   **Impact**: **CRITICAL**. Anyone with local access to the directory, build logs, or environmental dumps can retrieve this token. This grants unauthorized read/write permissions to your GitHub account repositories.
*   **Remediation**:
    1.  **Revoke Immediately**: Log into GitHub, navigate to **Settings** -> **Developer Settings** -> **Personal Access Tokens**, locate the matching token, and click **Revoke**.
    2.  **Reset Git Remote**: Run the following commands to remove the credential from the remote URL:
        ```bash
        git remote set-url origin https://github.com/JANSTEVEDANIEL/luke-ai.git
        ```
    3.  Configure SSH Keys or use OAuth helper managers for secure command-line git push/fetch operations.

---

## 2. HIGH VULNERABILITY: CLIENT-SIDE PRIVATE API KEYS

*   **Location**: `script.js` (Groq key split in variables `p1` to `p4`; Gemini key split in variables `gk1` to `gk5`).
*   **Vulnerability**: Private API credentials (for Groq and Gemini) are embedded directly in client-side code using string segmentation.
*   **Impact**: **HIGH**. Any user visiting the live application can inspect the JavaScript source code files, locate these variables, concatenate them, and steal your keys. This exposes you to quota theft and billing charges.
*   **Remediation**:
    1.  **Revoke Keys**: Rotate both the Groq API key and Gemini API key in their respective provider consoles (Google AI Studio and Groq Developer Dashboard).
    2.  **Backend Proxy Middleware**: Establish a secure node server or serverless API proxy. The client sends chat requests to this proxy, which injects the API key server-side before routing to Groq or Google. The keys remain hidden from the client browser.

---

## 3. MEDIUM VULNERABILITY: LOCALSTORAGE LIMIT MANIPULATION

*   **Location**: `script.js` (Quota counters `luke_img_count_[UID]_[date]` in `localStorage`).
*   **Vulnerability**: Daily quotas for guest and registered users are validated and stored on the client side using standard browser storage.
*   **Impact**: **MEDIUM**. Savvy users can open the browser developer console and change their local storage variables to bypass daily limits.
*   **Remediation**: Move rate-limiting and quota tracking to your backend API proxy. Keep track of daily request metrics in a database or Redis cache associated with the user's Firebase UID.

---

## 4. AUTHENTICATION & BRAND IDENTITY

To present a professional, MNC-grade user experience, all authentication layers must reflect the LUKE AI brand identity. This requires separating control boundaries, securing redirect pathways, and customizing Google/Firebase OAuth branding.

### Control Boundaries & Customization

| Layer | Controlled By | What Can Be Customized | What Cannot Be Customized |
| :--- | :--- | :--- | :--- |
| **LUKE UI** | Client App | UI layout, LUKE branding, logo, "Continue with Google" buttons, returning loaders, and post-auth home workspace. | Native browser redirect chrome, browser security flags. |
| **Google OAuth** | Google | App display name ("LUKE AI"), application logo, support email, privacy policy links. | The structure of the Google account selection/consent window itself. |
| **Firebase Auth** | Firebase | Authorized redirect domains, callback endpoints, custom domain redirects. | Technical session token structures, IndexedDB persistence mechanisms. |

### Technical Integration Requirements

*   **Authorized Domains**: Firebase authentication only permits popups and redirects originating from registered domains. The following domains must be configured in the Firebase Console (Authentication -> Settings -> Authorized Domains) and Google Cloud Console (APIs & Services -> Credentials -> OAuth 2.0 Client IDs):
    *   `localhost` (for local development)
    *   `luke-ai-69270.firebaseapp.com` (default Firebase hosting)
    *   `janstevedaniel.github.io` (current GitHub Pages production host)
*   **Redirect Domain Matching**: To hide internal Firebase project IDs (like `luke-ai-69270`), configure a custom domain redirect in Firebase (e.g., `auth.lukeai.com` or `lukeai.com`) to mask the Firebase auth handler during popup operations.
*   **OAuth Consent Verification**: Complete the Google Cloud OAuth Consent Screen verification process to remove the "Google hasn't verified this app" browser warning screen for users.

---

## 5. SECURITY BY DESIGN & ACCESS PROTOCOLS

### 1. Server-Side Token Verification
The gateway server must reject any requests that do not carry a valid JWT signature.
*   The client app sends the token in the headers: `Authorization: Bearer <ID_TOKEN>`.
*   The server decodes and validates the token signature using Google’s public certificate keys, extracting the user’s authenticated UID (`user.uid`).
*   **Zero Trust**: Never trust client-submitted user IDs or quota variables sent inside request payloads.

### 2. CORS Policy Boundaries
To prevent cross-origin data leaks, the server-side API gateway restricts CORS headers:
*   In development: Allows origins matching `http://localhost:5173` (Vite) and `tauri://localhost`.
*   In production: Strictly restricts origins to `app.luke.ai` or your verified GitHub Pages domain (`janstevedaniel.github.io`).

### 3. Connector & Token Isolation
*   **Encrypted Server Storage**: OAuth tokens for external services (like GitHub) reside exclusively in SQLite (`connector_accounts`) on the server.
*   **Zero Client Exposure**: The client application never receives, logs, or caches tokens in `localStorage`. 
*   **User Ownership Boundary**: All SQL statements verifying connector accounts must match both the `user_id` and the verified Firebase UID, preventing cross-user session hijacking.

### 4. Research Scraping Boundaries
*   **No Credentials Exposure**: API keys for Tavily and Serper are stored strictly on the server-side environment variables and are never sent to the client.
*   **Timeout & Signal Locks**: Web retrievals use strict `AbortController` timeouts of 3000ms. This prevents denial-of-service hanging conditions on unresponsive host servers.
*   **Data Leak Protection**: Local document text chunks and custom memories are never sent to external search providers; queries are scoped purely to the minimum string terms needed.



