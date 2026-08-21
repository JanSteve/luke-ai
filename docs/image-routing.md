# LUKE AI — Dynamic Image Routing Architecture

This document describes the image routing engine, normalized asset responses, and client-side fallbacks.

---

## 1. DYNAMIC IMAGE ROUTER WORKFLOW

The gateway treats image generation as a routed tool flow:

```text
               User Prompt
             ("Create an image of...")
                   │
                   ▼
       Check User Quotas (Server-side)
                   │
                   ▼
        Query Image Model Provider
           (Gemini 2.5 Image)
                   │
        ┌──────────┴──────────┐
     Success                Failure (Quota/Timeout)
        │                     │
        ▼                     ▼
  Return Base64           Query Fallback
                         (Pollinations AI)
                              │
                              ▼
                        Return Base64
```

---

## 2. NORMALIZED ASSET SCHEMA

The client receives a standardized `GeneratedAsset` container:

```typescript
export interface GeneratedAsset {
  id: string;
  type: 'image' | 'video' | 'file';
  url: string; // Base64 data URI or secure storage URL
  provider: 'gemini' | 'pollinations';
  model: string;
  createdAt: number;
}
```

## 3. UI GENERATION STATE TRANSITIONS
*   **Selecting Model**: The client UI displays `Selecting image model...` while the router negotiates availability.
*   **Generating**: Displays `Generating image...` during active generation.
*   **Rendering**: Once the Base64 payload arrives, it renders inside the chat bubble with inline options to:
    *   **Download**: Export image file locally.
    *   **Regenerate**: Request a new variation.
