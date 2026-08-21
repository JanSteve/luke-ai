# LUKE AI — Security Threat Model

This document outlines the security threats, trust boundaries, and mitigation protocols for the LUKE AI platform ecosystem.

---

## 1. SYSTEM TRUST BOUNDARIES

```text
  [ User Browser / Tauri Client App ]
                  │
        ====================== (Internet Boundary)
                  │
                  ▼
         [ Secure API Proxy ]
                  │
        ====================== (API Credentials Boundary)
                  │
                  ├────────────────────────┐
                  ▼                        ▼
        [ Groq/Gemini APIs ]     [ Database / Auth ]
```

1.  **Client Boundary**: Runs HTML5, CSS3, and JS. Client-side variables are public to user inspection. Private developer keys must never enter this boundary.
2.  **Internet Boundary**: Safe HTTPS channels encrypt data in transit.
3.  **Proxy Boundary**: A secure backend where private developer keys reside as environment variables.
4.  **Database/Auth Boundary**: Access controlled via Firebase Security rules and OAuth scopes.

---

## 2. THREAT MATRIX & MITIGATION

### 1. Threat: Client-Side Key Extraction
*   *Description*: Attackers inspect JS resources, extract developer keys, and exhaust API quotas.
*   *Mitigation*: Decouple keys entirely. All completions route through the Secure API Proxy, which injects credentials server-side.

### 2. Threat: Git History Secret Exposure
*   *Description*: Developers commit API keys or Git PAT credentials to public repositories.
*   *Mitigation*: Clean remote origin configuration, rotate exposed tokens immediately, configure `.env` inside `.gitignore`.

### 3. Threat: Native Capability Hijacking (Tauri Desktop)
*   *Description*: XSS vulnerability inside frontend allows remote code execution (RCE) on native macOS/Windows filesystems.
*   *Mitigation*: Restrict Tauri scope access APIs. Do not expose arbitrary rust bindings to the client. Validate all input tokens before execution.
