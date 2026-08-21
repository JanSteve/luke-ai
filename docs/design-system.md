# LUKE AI — Design System & Custom Tokens

This document details the UI design tokens, core palette variables, typography scales, geometry grids, and micro-interaction states.

---

## 1. BRAND PALETTE (DARK FIRST)

The default theme is a sophisticated Obsidian-based near-black UI:
*   `--bg-base`: `#08090B` (Absolute deep base)
*   `--bg-surface`: `#0D1014` (Drawer and cards background)
*   `--bg-surface-elevated`: `#13171F` (Command palette modal and active items)
*   `--border-medium`: `rgba(255, 255, 255, 0.08)` (Subtle margins divider)
*   `--text-primary`: `#F5F7FA` (Crisp readability)
*   `--text-secondary`: `#9AA3AF` (Secondary metadata text)
*   `--color-primary`: `#5c67f2` (Restrained electric indigo blue accent)

---

## 2. TYPOGRAPHY SYSTEM

Using a highly readable, technical, sans-serif font system:
*   **Body Typeface**: `Inter` / `Geist` (font weight 400 for standard, 500/600 for menu items, 700/800 for page headings).
*   **Monospace System**: `JetBrains Mono` for displaying raw code chunks, similarity tokens estimation details, and parameters.

---

## 3. COMPONENT STATES & RYTHM

*   **Corners Radius**: `--radius-sm` (8px for inputs and inline tags), `--radius-md` (12px for bento grids and command pallete search boxes), `--radius-lg` (20px for auth cards and workspace preview mockups).
*   **Motion Ease**: Transitions use ease-out cubic-beziers:
    ```css
    transition: all 0.24s cubic-bezier(0.16, 1, 0.3, 1);
    ```
