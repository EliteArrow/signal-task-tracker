# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 0.1.x   | :white_check_mark: |

This is a prototype with no backend, no auth, and no network calls. The only
data store is `localStorage` in the user's own browser.

## Reporting a Vulnerability

If you discover a security issue, **please do not file a public issue**.

Email the maintainer (see contact below) with:

- A description of the issue and where it occurs (file / function).
- The steps to reproduce, ideally with a minimal example.
- What you believe the impact is.

You should receive an acknowledgment within 3 business days. Confirmed issues
will be addressed in a patch release; you'll be credited in the changelog
unless you'd prefer to remain anonymous.

## Scope

Issues considered in scope:

- XSS via task titles, JSON import, or any other user-controllable input.
- Data corruption from concurrent edits in multiple tabs.
- Accessibility regressions that prevent assistive-tech users from completing
  core flows.

Out of scope:

- Issues that require a malicious browser extension already installed.
- DoS against `localStorage` (browser-controlled).
- Anything in the underlying Signal Design System — report those to the DS
  maintainers separately.

## Contact

Maintainer: see commit history.
