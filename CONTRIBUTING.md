# Contributing

Thanks for considering a contribution. This project is in early prototype
stages — the goal is to learn what a daily task tracker should *actually*
feel like, not to ship features.

## Code of Conduct

Participation is governed by [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Ground rules

- **Use the design system.** Every color, font size, radius, and motion value
  comes from `src/design-system/tokens.json` (mirrored in CSS at
  `src/styles/tokens.css`). Components consume semantic aliases
  (`--bg-surface`, `--text-primary`, `--brand`), not raw scales.
- **No build step.** The project intentionally ships as plain HTML/CSS/JS so
  it can be opened by double-clicking `public/index.html`. Don't add bundlers,
  preprocessors, or frameworks without an issue first.
- **Accessibility is non-negotiable.** WCAG 2.1 AA, keyboard-navigable,
  respects `prefers-reduced-motion` and `prefers-color-scheme`.
- **Keep it small.** This is a prototype. If a feature isn't on the
  CHANGELOG roadmap, open an issue before implementing.

## Local development

```bash
# Just open the file:
open public/index.html

# Or serve statically for HTTPS-only features:
cd public && python3 -m http.server 8000
```

## Project layout

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full breakdown.
Short version:

```
public/      static assets served as-is
src/
  design-system/  authoritative tokens (mirrors Signal DS)
  styles/         tokens.css + base.css + components/*.css
  scripts/        store / views / app + ai, stats, rewards, heatmap, …
docs/        architecture / accessibility / design system notes
tests/       manual test cases (until a runner is added)
```

## Pull requests

1. Branch from `main`. Use `feat/`, `fix/`, `docs/`, or `chore/` prefixes.
2. Update `CHANGELOG.md` under `[Unreleased]`.
3. If you touch a token, update both `tokens.json` **and** `tokens.css`.
4. Run through `tests/manual-test-cases.md` for anything UI-touching.
5. Open a PR using the template. Add screenshots for any visible change.

## Reporting bugs / requesting features

Use the issue templates in `.github/ISSUE_TEMPLATE/`.

## Commit style

Conventional Commits:

```
feat: add weekly drag-and-drop
fix: handle empty sandbox after import
docs: clarify priority sort order
chore: bump tokens to v0.3
```
