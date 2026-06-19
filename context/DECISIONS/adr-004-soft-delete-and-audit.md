# ADR 004: Soft Delete and Audit Trail

## Context
Operational master data and workflow objects should not disappear from history after user actions.

## Decision
Use soft delete for selected reference entities and keep an audit journal for tracked actions.

## Alternatives
- Hard delete everything
- Archive to separate tables
- Rely only on logs

## Consequences
- Pro: historical traces stay available for reporting and investigation.
- Pro: accidental deletion is less destructive.
- Con: developers must remember to use active vs all-object querysets correctly.
