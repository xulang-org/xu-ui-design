# References & Acknowledgments

> **Maintenance Rule**: This file is audited and updated before every release (and whenever new algorithms, papers, protocols, or technical standards are introduced).

The **XUUI Design System** (`github.com/xulang-org/xu-ui-design`) aligns its tokens, accessibility rules, color contrast checks, and component contracts with the following open standards and color-science references.

## Accessibility & Component Standards

- **WCAG 2.1 / 2.2**: W3C [*Web Content Accessibility Guidelines (WCAG) 2.2*](https://www.w3.org/TR/WCAG22/) — `standards/11-accessibility.md`, `scripts/`.
- **WAI-ARIA & APG**: W3C [*WAI-ARIA 1.2*](https://www.w3.org/TR/wai-aria-1.2/) and [*ARIA Authoring Practices Guide (APG)*](https://www.w3.org/WAI/ARIA/apg/) — `components/`, `standards/`.

## Design Tokens, Color Science & Vector Graphics

- **Design Tokens Format**: W3C Design Tokens Community Group [*Design Tokens Format Module*](https://tr.designtokens.org/format/) — `tokens/tokens.json`.
- **sRGB Relative Luminance**: IEC 61966-2-1 (sRGB color space & transfer characteristics) — contrast verification in `scripts/` and `standards/02-color.md`.
- **Oklab / OKLCH Perceptual Color Space**: Björn Ottosson (2020), [*A Perceptual Color Space for Image Processing*](https://bottosson.github.io/posts/oklab/) — `tokens/`, `standards/02-color.md`.
- **Scalable Vector Graphics**: W3C [*SVG 2*](https://www.w3.org/TR/SVG2/) — `icons/`.
