# LUKE AI — Release & Distribution Strategy

This document details the release pipeline, target installers, and package distribution channels for the LUKE AI platform ecosystem.

---

## 1. VERSIONED TARGETS

We adopt standard Semantic Versioning (`vMAJOR.MINOR.PATCH`).
*   **v0.1.0 (Phase 1 Baseline)**: Pre-release visual prototype shell.
*   **v0.2.0 (Phase 2 Integration)**: Secure backend proxy and core API stream pipelines.
*   **v1.0.0 (Production Release)**: Fully-verified cloud projects sync and cross-platform native installers.

---

## 2. PLATFORM RELEASE TARGETS

We build native platform installers from our shared Vite assets using **Tauri 2**:

### Desktop Installers
1.  **macOS**:
    *   *App Bundle*: Signed and notarized `.app` packages.
    *   *Installer*: Distributed as `.dmg` packages.
    *   *Architecture*: Build outputs target both `Apple Silicon` (M-series ARM) and `Intel x64` configurations.
2.  **Windows**:
    *   *Package*: Compact `MSI` or single-binary executable (`.exe`).
    *   *Architecture*: Target `x64` and `ARM64` system configurations.

### Mobile Packages
1.  **iOS**:
    *   *Target*: `.ipa` file bundle pushed to Apple TestFlight and Apple App Store.
2.  **Android**:
    *   *Target*: `.apk` for quick local evaluation and `.aab` (Android App Bundle) pushed to Google Play.

---

## 3. RELEASE BUILD PIPELINE

```text
       Vite Build (Front-end Assets)
                    │
                    ▼
       Tauri compiler (Rust Bundler)
                    │
         ┌──────────┴──────────┐
         ▼                     ▼
   Desktop Targets       Mobile Targets
  (DMG, Executables)      (IPA, APK)
         │                     │
         └──────────┬──────────┘
                    ▼
           Release Artifacts
       (GitHub Releases & Stores)
```
*   **Asset compression**: Vite compresses client code, minifying DOM complexities.
*   **Rust Compilation**: Tauri compiler generates native desktop shell packages.
*   **Signed Binaries**: Release actions handle code signing, preventing operating system warnings during user installation.
