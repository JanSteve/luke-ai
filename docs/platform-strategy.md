# LUKE AI — Platform Strategy & Abstraction Layer

This document details the cross-platform strategy for LUKE AI across Web, Desktop (macOS/Windows), and Mobile (iOS/Android) targets using a shared codebase and controlled platform bindings.

---

## 1. THE CORE CORE APPROACH

Rather than building a web app and wrapping it in desktop/mobile webviews as an afterthought, LUKE AI is designed from the beginning around a **Model-View-Adapter** architecture:

*   **Shared Core Logic (TypeScript)**: Contains core states, Firebase Auth management, messaging protocols, RAG worker wrappers, and API boundary routing.
*   **Platform Abstraction Interface**: Defines standard interfaces for operating system capabilities (file read/write, notifications, local database storage, clipboard).
*   **Target Adapters**:
    *   **Web Target**: Binds platform capabilities to Web APIs (e.g., File System Access API, standard browser notifications, LocalStorage/IndexedDB).
    *   **Desktop Target (Tauri 2)**: Binds platform capabilities to native Rust system APIs (file operations via standard crates, native window framing, OS notifications).
    *   **Mobile Target (Tauri 2 Mobile)**: Binds capabilities to native mobile plugins (Apple SDKs, Android SDKs).

---

## 2. PLATFORM ABSTRACTION INTERFACE

All platform-specific code is isolated behind a single clean abstraction module (`src/platform/`):

```typescript
export interface PlatformCapabilities {
  notifications: {
    send(title: string, body: string): Promise<void>;
  };
  clipboard: {
    writeText(text: string): Promise<void>;
    readText(): Promise<string>;
  };
  storage: {
    setItem(key: string, value: string): Promise<void>;
    getItem(key: string): Promise<string | null>;
    removeItem(key: string): Promise<void>;
  };
  window: {
    minimize(): Promise<void>;
    maximize(): Promise<void>;
    close(): Promise<void>;
    isNative(): boolean;
  };
}
```

By ensuring the UI elements (Bento dashboard, chat streams) interact *only* with this interface, we ensure that:
1.  The web app continues to run flawlessly in standard browsers.
2.  The native app gets full access to premium desktop features without polluting web builds with node/rust symbols.

---

## 3. DISTRIBUTION CHANNELS

*   **Web**: Hosted at custom domains (e.g., `app.luke.ai`).
*   **macOS**: Packaged as signed and notarized `.dmg` installer files or distributed through the Mac App Store.
*   **Windows**: Distributed as portable executables (`.exe`) or MSI installers.
*   **iOS**: Compiled as an `.ipa` bundle for Apple TestFlight and the iOS App Store.
*   **Android**: Compiled as an Android App Bundle (`.aab`) or APK for Google Play.
