# ADR 005: Separate Consumable Stock From Asset Instances

## Context
The domain contains two fundamentally different inventory shapes: quantity-based consumables and individually tracked assets.

## Decision
Model consumables through `Stock` and assets through `InstanceRessource`, with `Ressource` determining which path is valid.

## Alternatives
- Single inventory table with a type column
- Quantity-only inventory for everything
- Fully generic asset ledger without explicit instance rows

## Consequences
- Pro: business rules align with real-world warehouse behavior.
- Pro: reporting can distinguish quantity movement from physical asset tracking.
- Con: workflows must branch carefully when the resource category changes.
