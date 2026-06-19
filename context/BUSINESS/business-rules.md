# Business Rules

## Identity and Roles
- A user belongs to one role and usually one service.
- The main operational roles are `service_financiere`, `gestionnaire_magasin`, `chef_service`, and `admin`.
- Chef-facing write flows are constrained to the chef's own service and objects.

## Procurement Rules
- Imported documents are validated for extension, magic bytes, and size before extraction starts.
- `marche` defaults to a 90-day delivery delay, `donation` defaults to 0, and `bon_commande` is derived from extracted or manual input.
- A market cannot be confirmed until all staging items are classified.
- If a market or import is refused, the linked import is marked rejected too.

## Inventory Rules
- `Stock` is reserved for consommables.
- `InstanceRessource` is reserved for biens inventaire.
- `Ressource.est_en_alerte` depends on the resource type: consumables compare against stock quantity, assets compare against instance count in stock.
- Stock quantities cannot go negative and reserved quantity cannot exceed available quantity.

## Request and Decharge Rules
- A chef cannot submit a new demande if they have an unsigned decharge older than 48 hours.
- A decharge is generated from a validated demande and must have at least one ligne.
- Consumable lines carry aggregate quantity; biens inventaire lines carry one instance per row.
- The signature gate is separate from PDF generation: the decharge exists before it is signed.

## Returns Rules
- Return motive drives the instance state transition.
- `repare`, `reaffecte`, and `debarras` all create a stock movement event.
- Justification is mandatory for manager decisions.

## Notifications and Alerts
- Notifications are deduplicated within a short window to avoid spam.
- Stock alerts and deadline alerts are generated only when thresholds are crossed.
