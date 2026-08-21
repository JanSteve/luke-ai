# LUKE AI — Telemetry & Observability Architecture

This document describes the logging infrastructure, request tracing, and performance metrics collected by the LUKE AI platform.

---

## 1. TRANSACTION LOG METRICS

Every request routed through the secure AI gateway generates a telemetry trace entry:

```typescript
export interface RequestTrace {
  requestId: string;
  userId: string | 'guest';
  timestamp: number;
  route: 'static' | 'live' | 'image';
  provider: string;
  model: string;
  durationMs: number;
  ttftMs: number; // Time-to-First-Token
  status: 'success' | 'failed';
  tokensUsed?: number;
  fallbackTriggered: boolean;
  fallbackReason?: string;
}
```

---

## 2. PRIVACY & SANITIZATION RULES

To protect user confidentiality, the telemetry logging system enforces strict sanitization boundaries:

### Strictly Ignored (Never Logged)
*   User passwords, access tokens, and API credentials.
*   Chat conversation contents and query prompts.
*   Uploaded file/document plaintexts.

### Logged Parameters (For Analytics & Diagnostics)
*   Firebase user UID (anonymized hash indicator).
*   Request duration, TTFT latency, and endpoint response status codes.
*   Model provider name and token totals.
