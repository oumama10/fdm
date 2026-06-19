# Domain Model

## Core Entities
- `Utilisateur`: authenticated actor, role owner, service owner.
- `Service`: operational unit to which demandes, beneficiaries, and personnel are attached.
- `Ressource`: item master, either consommable or bien inventaire.
- `Stock`: quantity ledger for consommables.
- `InstanceRessource`: physical asset record for biens inventaire.
- `MarcheBC`: procurement document / market / purchase order / donation envelope.
- `ImportExcelBC` and `StagingItem`: extracted document and review buffer.
- `Demande` and `LigneDemande`: service request and request lines.
- `Decharge`, `LigneDecharge`, `SignatureDecharge`: delivery receipt and signature state.
- `RetourMateriel`: asset return and decision record.
- `AlerteDelai` and `Notification`: alerting and user inbox.

## Key Relationships
- One `Utilisateur` belongs to one `Role` and optionally one `Service`.
- One `Service` has many beneficiaries and many demandes.
- One `Ressource` has either one `Stock` or many `InstanceRessource` records depending on category.
- One `Demande` can have one `Decharge`.
- One `Decharge` can have one `SignatureDecharge`.
- One `MarcheBC` can have many `LotArticle`, `MarcheEtape`, `AlerteDelai`, and one `ImportExcelBC`.
