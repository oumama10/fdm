# ADR 002: Split the System Into Domain Apps

## Context
The system spans procurement, stock, requests, decharges, returns, alerts, reporting, and chat. A single app would be too large and fragile.

## Decision
Keep a modular monolith with separate Django apps per domain.

## Alternatives
- One large Django app
- Microservices per domain
- A shared CRUD app with generic tables

## Consequences
- Pro: local reasoning is easier when a flow stays inside one app.
- Pro: migrations and ownership are clearer.
- Con: cross-app dependencies can become implicit and signal-heavy.
