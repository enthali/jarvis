<!-- Target the `development` branch. Code-only feature PRs without specification are not accepted — see CONTRIBUTING.md. -->

## Summary

- What changed and why:
- Related Issue or Change Contract (`docs/changes/`):

## Vertical Slice Checklist

- [ ] Targets `development`
- [ ] Specification / Needs updated (`docs/userstories/`, `docs/requirements/`, `docs/design/`)
- [ ] Implementation and tests included
- [ ] `npm run compile:packages` passes
- [ ] `npm run lint` passes
- [ ] `npm test` passes
- [ ] Strict Sphinx build (`python -m sphinx -b html docs docs/_build/html -W --keep-going -E`) passes
