# Changelog

[English](CHANGELOG.md) · [简体中文](CHANGELOG.zh-CN.md)

## 0.1.1-dev.6

- Separate foreground cinnabar accents (`--xu-brand`) from solid brand fills (`--xu-brand-solid`, `--xu-brand-solid-hover`, `--xu-brand-solid-pressed`, `--xu-on-brand-solid`), giving dark-theme primary buttons, checked switches, checkboxes and count badges deep cinnabar fills with white text (≥ 4.70:1 contrast) and syncing `xu/xuui_tokens/mod.xu` (verified on XU `0.20.6`).
- Add zero-dependency single-pass syntax highlighter `src/syntax.js` following VI v2.6.0 §5.1–5.2 (`#ui/*` imports highlight `#` in cinnabar and module paths in sky blue without altering copied source text).
- Align topbar and navigation with the ecosystem shell: add the 2 px top cinnabar accent bar, uppercase `XU Ecosystem` two-column grouped menu (with mobile drawer access) and `⌘K` / `/` quick search dialog.
- Refine reading and layout craft: elevate prose contrast, cap `main` width at `1380px`, remove desktop outline collapse chevron, cardify Component Lab directory entries, remove duplicate component detail intros with sticky sidebars, fix right-edge optical alignment on preview switches/ghost links, and strengthen same-tone canvas swatch borders.
- Sync Xu Commercial License 1.0 `robots.txt` crawler rules and upgrade the 1200×630 `og-card.png` social preview card.

## 0.1.1-dev.5

- Unify keyboard focus across Web components and native `xuui_tokens` to flush 2 px Cinnabar boundaries (`--xu-focus`, with `--xu-on-brand` on solid brand controls and `--xu-danger` on invalid controls).
- Unify control craft across themes and browsers: custom checkboxes/radios/ranges, consistent `danger` hover/active states, translucent topbar, unified `<details>` disclosures, elevation tokens (`shadow-sm/md/lg`, `radius-xl`), clickable multi-level breadcrumbs and one-click code block copy.
- Complete missing interactive demos for `richtext` and `workspace`, upgrade `table` with row selection and inline cell editing, and fix Markdown rendering for bold text and nested lists.
- Unify Component Lab search and group taxonomy, expand Foundations geometry/elevation previews, add icon `<use>` reference copying and upgrade `xu/xuui_tokens/mod.xu` to SDK 0.14.3 `Styles`.

## 0.1.1-dev.4

- Add XU press/stamp/settle motion, in-place copy/save receipts, continuous tab indicators and an interactive motion standard.
- Create local demo projects without leaving the patterns page; validate names, clear conflicting filters and focus the new record.
- Preserve meaningful feedback with reduced motion, cancel in-flight effects on preference/route changes and clear saved receipts when editing.
- Add real-browser motion, geometry, error and keyboard checks, dual-language visual coverage and a CI interaction recording.

## 0.1.1-dev.3

- Add English and Simplified Chinese navigation, standards, component contracts, icon metadata, examples, errors and accessible names.
- Add a persistent language preference, explicit language URLs, bilingual resource search and downloads in the selected language.
- Include both document editions in versioned resource archives and validate translation completeness, language switching and narrow-screen layouts.

## 0.1.1-dev.2

- Isolate empty-state illustration styling from action icons; align icon size, inherited color, vertical position and button box sizing.
- Refine pressed/disabled controls, form states, tree alignment/focus and splitter feedback.
- Normalize select appearance and arrows across browsers while retaining native select behavior.
- Add icon-size and pressed-state tokens and focused visual acceptance. Actual screen-reader speech acceptance remains deferred at the user's request.

## 0.1.1-dev.1

- Add eight component contracts and interactive demos for buttons, input, feedback, menus, tabs, tables, trees and split panels.
- Expand the original icon inventory from 48 to 60, adding development actions and status semantics.
- Generate SDK 0.10.11 Editor styles and semantic colors from the same tokens; review native consumer adoption separately.
- Add three-browser behavior tests, dual-theme axe scans, pinned visual comparisons and a gated Pages workflow for main.
- Generate versioned resource archives, per-file SHA-256 manifests, archive checksums and migration guidance.

Development prereleases, integration into dev and release to main are reviewed separately.

## 0.1.0

- Establish 12 design standards, dual-theme tokens, 48 SVG icons and the browser showcase.
- Provide document search, validation, notifications, dialogs, icon search/copy/download and page patterns.
