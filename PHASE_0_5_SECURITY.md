# LUKE AI — PHASE 0.5: SECURITY REMEDIATION PLAN

This document contains the remediation plan to address critical security vulnerabilities and establish a secure, branded authentication flow for LUKE AI before entering Phase 1.

---

## 1. GITHUB PERSONAL ACCESS TOKEN (PAT)

### Current State Confirmation
*   **Status**: Confirmed. Running `git remote -v` outputs a plaintext GitHub PAT (`ghp_...`) embedded directly inside the remote repository push/fetch URLs.
*   **Security Action**: 
    1.  The user is manually revoking/rotating this token at the GitHub Account level.
    2.  Once revoked, the remote URL must be transitioned to a secure authentication mechanism (e.g., SSH remote or credential helpers) to avoid storing credentials in plaintext.
*   **Secure Remote Switch Instructions** (to run after token revocation):
    ```bash
    # Switch the git origin URL to use secure SSH access
    git remote set-url origin git@github.com:JANSTEVEDANIEL/luke-ai.git
    ```

---

## 2. AI API KEYS & CLIENT SECURE BOUNDARY

### Affected Client-Side Code Paths
The following code lines hardcode private API keys and must be refactored:
1.  **Groq API Key**: Split into variables `p1` through `p4` in [script.js:13-17](file:///Users/janstevedaniel/Downloads/LUKE%20AI%20ASSISTANT%20/script.js#L13-L17).
2.  **Gemini API Key**: Split into variables `gk1` through `gk5` in [script.js:28-33](file:///Users/janstevedaniel/Downloads/LUKE%20AI%20ASSISTANT%20/script.js#L28-L33).

### Proposed Secure API Proxy Boundary
We will decouple key management from the client browser by routing requests through a secure serverless proxy backend (e.g., Cloud Functions or a lightweight Node.js helper service):

```text
  LUKE Client App
  (Runs in Browser)
         │
         ├─► Request: Chat completions / Image generation prompt
         ├─► Auth: Injects Firebase ID Token (JWT)
         │
         ▼
  Secure API Proxy
  (Server / Serverless)
         │
         ├─► Action 1: Validates the user's Firebase JWT
         ├─► Action 2: Ingests server-side environment keys (Groq/Gemini)
         │
         ▼
  Third-Party Endpoints
  (Groq, Gemini, etc.)
```

*   **API Key Storage**: Keys will be stored in server-side environment variables (`GROQ_API_KEY`, `GEMINI_API_KEY`) and loaded at runtime.
*   **Security Best Practices**:
    *   No `.env` files containing actual secrets will ever be committed to the repository.
    *   Add `.env` explicitly to `.gitignore` before setting up local backend environments.

---

## 3. FIREBASE AUDIT REPORT

### Configuration Metadata
The application is integrated with the following Firebase credentials:
*   **Project ID**: `luke-ai-69270`
*   **Auth Domain**: `luke-ai-69270.firebaseapp.com`
*   **Storage Bucket**: `luke-ai-69270.firebasestorage.app`
*   **Messaging Sender ID**: `154074977301`
*   **App ID**: `1:154074977301:web:05f050e72aec89b00faa1c`

### Settings Details
*   **Google OAuth Provider**: Integrated using Firebase Authentication's Google sign-in configuration.
*   **Auth Persistence**: Sessions are cached client-side in the browser's IndexedDB, managed automatically by the Firebase SDK to prevent logouts on reload.
*   **Authorized Domains**: 
    *   `localhost` (for local development)
    *   `luke-ai-69270.firebaseapp.com` (default auth callback origin)
    *   `janstevedaniel.github.io` (required for GitHub Pages hosting)

---

## 4. AUTHENTICATION & BRAND IDENTITY SPECIFICATIONS

To deliver an enterprise-grade experience, we must ensure that all user-facing login paths represent LUKE AI branding, completely hiding technical Firebase details.

### Desired Authentication Flow UX
The authentication flow follows this sequence:
```text
  1. LUKE Startup: Client launches and checks session persistence.
  2. Branded Auth Screen: Unauthenticated users see the LUKE logo and a "Continue with Google" button.
  3. Official Consent: Clicking "Continue with Google" opens the official Google OAuth prompt.
  4. Return to LUKE: Callback redirects the user back to LUKE.
  5. Branded Loading: A custom LUKE loading screen initializes the session telemetry and workspace.
  6. User Workspace: The personalized dashboard fades in.
```

### Brand Integration Requirements
*   **Application Identity Alignment**: The OAuth Consent Screen display name must be configured as `LUKE AI` with matching brand logos in the Google Cloud Console.
*   **No Technical Leaks**: Internal identifiers (like the project ID `luke-ai-69270` or Firebase-specific subdomains) must never be displayed in user-facing components. In production, configure custom domains (e.g., `auth.lukeai.com`) to proxy the authentication handler.
