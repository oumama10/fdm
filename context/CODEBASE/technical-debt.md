# Technical Debt

## High-Risk Areas
- Business logic is split between models, views, signals, tasks, and helper functions. This is powerful but hard to reason about.
- The frontend router contains placeholder role routes and some unfinished page wiring.
- The workspace contains stray generated files and duplicate SQLite databases, which can confuse tooling and onboarding.
- Some flows rely on best-effort notification creation; failures do not always roll back the parent transaction.

## Observed Weaknesses
- Several identifiers are auto-generated from the current year and sequence numbers. They use transactional locking in some places, but not everywhere the same way.
- Many list endpoints perform filtering directly in views rather than through reusable query services.
- Extensive use of `select_related`, `prefetch_related`, and direct `.update()` calls implies strong coupling to ORM details.
- The chat assistant depends on external tool schemas and an LLM API contract that is not enforced at compile time.

## Cleanup Candidates
- Remove accidental frontend root artifacts such as `frontend/getRetours()`, `frontend/new`, and similar generated filename fragments.
- Decide whether both `db.sqlite3` copies are needed in the repo at all.
- Extract repeated notification and permission logic into narrower shared helpers where change risk is high.
