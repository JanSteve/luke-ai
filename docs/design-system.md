# LUKE AI — Design System Specifications

This document defines the visual guidelines and design tokens for the LUKE AI product ecosystem.

---

## 1. DESIGN PHILOSOPHY

The visual design must look like a professional native product, following a **Quiet Premium** aesthetic:
*   **Minimal**: Content is the priority. Interface elements (borders, dividers) must remain subtle.
*   **Calm**: Avoid flashing gradients, vibrating buttons, and aggressive colors.
*   **Technical**: Clean monospace blocks, telemetry charts, and precise layouts suggest analytical rigor.
*   **Trustworthy**: High accessibility contrast and clean, system-level styling.

---

## 2. COLOR TOKEN SYSTEM

### Obsidian Theme Palette (Dark Mode - Default)
*   **Base Background**: `#0A0A0C` (Deep slate)
*   **Surface Low**: `#101012` (Sidebar elements, code panels)
*   **Surface Medium**: `#141417` (Default cards, dialog backgrounds)
*   **Surface High**: `#1E1E22` (Hover highlights, action buttons)
*   **Primary Active Accent**: `#6366f1` (Indigo 500)
*   **Primary Accent Glow**: `rgba(99, 102, 241, 0.15)`

### Semantic Status Colors
*   **Success**: `#10b981` (Green)
*   **Warning**: `#f59e0b` (Orange)
*   **Error**: `#ef4444` (Red)
*   **Muted Text**: `#94a3b8` (Slate 400)
*   **Base Text**: `#b9c8de` (Slate 200)
*   **Header Titles**: `#ffffff` (Pure White)

---

## 3. TYPOGRAPHY & RYTHM

*   **Primary Sans-Serif Font**: `'Outfit', 'Inter', system-ui, -apple-system, sans-serif`
*   **Primary Monospace Font**: `'JetBrains Mono', 'Fira Code', monospace`
*   **Base Letter Spacing**: `-0.01em` (Headers are `-0.02em` for tighter, editorial structure)
*   **Dividers**: Borders must remain thin (`1px`) and highly translucent (`rgba(255, 255, 255, 0.05)`).
*   **Radii scale**:
    *   Small: `6px` (Status badges)
    *   Medium: `10px` (Input forms, sidebar buttons)
    *   Large: `16px` (Main dialogs, bento cards)
    *   Full: `9999px` (Status indicators)
