# Contributing to Jarvis

Thank you for your interest in contributing to Jarvis.

## Accepted Contributions

Jarvis is developed using specification-driven **Change Contracts** (Syspilot). Contributions are accepted in three forms:

1. **GitHub Issue** — Report a bug, propose a feature, or describe a problem in [Issues](https://github.com/enthali/Jarvis/issues).
2. **Change Contract proposal** — Propose a change following the [Change Contract](docs/Jarvis%20Contracts/change.md) schema under [docs/changes/](docs/changes/).
3. **Complete vertical-slice Pull Request against `development`** — Target the `development` branch with a complete vertical slice containing:
   - Updated specification/Needs (`docs/userstories/`, `docs/requirements/`, `docs/design/`)
   - Implementation code
   - Automated tests
   - All checks passing locally (see below)

**Code-only feature pull requests without specification are not accepted.** If you are unsure about scope or specification placement, open an Issue or a Change Contract proposal first.

## Local Checks

Run these checks from the repository root before opening a pull request:

```bash
npm run compile:packages
npm run lint
npm test
python -m sphinx -b html docs docs/_build/html -W --keep-going -E
```

## Documentation & Architecture

For product architecture, specifications, and user guides, see [docs/](docs/) and the published documentation at <https://enthali.github.io/jarvis>.
