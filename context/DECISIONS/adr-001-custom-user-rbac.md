# ADR 001: Custom User Model and Role-Based Access

## Context
The application needs role-scoped behavior for chefs, warehouse managers, financial staff, admins, and suppliers. The default Django auth model is too limited for the domain's service hierarchy and object ownership rules.

## Decision
Use a custom `Utilisateur` model with explicit `Role`, `Service`, and supporting master data. Enforce access through custom DRF permission classes and object-level checks in views.

## Alternatives
- Default Django user with profile extension
- Django groups and permissions only
- External identity provider

## Consequences
- Pro: domain-specific fields and role helpers are first-class.
- Pro: querysets can be filtered directly by operational ownership.
- Con: auth behavior is more custom and must be maintained carefully across the entire project.
