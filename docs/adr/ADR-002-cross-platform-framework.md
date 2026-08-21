# Architecture Decision Record (ADR-002)
## Cross-Platform Framework: Tauri 2

### Context & Problem
LUKE AI must be distributed across Web, Desktop (macOS/Windows), and Mobile (iOS/Android) environments. Building and maintaining distinct native clients for each platform would require duplicate effort and slow down release cycles. We need a single codebase that compile-targets all platform formats.

### Options Considered
1.  **Option A: Electron**: Excellent desktop support but lacks mobile targets and has extremely large bundle sizes (embedding Chromium).
2.  **Option B: Flutter / React Native**: Strong cross-platform capability but requires rewriting our web layouts into framework-specific UI elements.
3.  **Option C: Tauri 2**: Lightweight Rust-based shell that compiles to desktop (macOS/Windows) and mobile (iOS/Android) using the OS's native web view engine.

### Decision
*   **Selected Option**: Option C (Tauri 2).
*   **Rationale**: Tauri 2 compiles our Vite-built static files directly into native packages. The runtime uses the host OS WebView (WebKit on macOS/iOS, WebView2 on Windows, Webview on Android), keeping installer sizes minimal (under 10MB vs Electron's 100MB+). It allows safe rust-level bridge configurations to access native filesystems and features securely.

### Consequences
*   *Pros*: Small bundle footprint, Rust-level security boundaries, multi-platform targets from one repo.
*   *Cons*: Android/iOS builds require local system tooling configurations (Android Studio, Xcode).
