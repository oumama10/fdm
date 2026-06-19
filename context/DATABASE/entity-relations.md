# Entity Relations

## Core Relations
- `Utilisateur` -> `Role`
- `Utilisateur` -> `Service`
- `Service` -> `Batiment` -> `Etablissement`
- `Service` -> `Beneficiaire`
- `Ressource` -> `TypeArticle`
- `Ressource` -> `Categorie` / `SousCategorie`
- `Ressource` -> `Stock` (one-to-one for consommables)
- `Ressource` -> `InstanceRessource` (many for biens inventaire)

## Procurement Relations
- `MarcheBC` -> `ImportExcelBC` (one-to-one)
- `MarcheBC` -> `MarcheEtape` (one-to-many)
- `MarcheBC` -> `LotArticle` (one-to-many)
- `ImportExcelBC` -> `StagingItem` (one-to-many)
- `LotArticle` -> `InstanceRessource` (one-to-many for assets created from lots)

## Request and Delivery Relations
- `Demande` -> `LigneDemande` (one-to-many)
- `Demande` -> `Decharge` (one-to-one)
- `Decharge` -> `LigneDecharge` (one-to-many)
- `Decharge` -> `SignatureDecharge` (one-to-one)

## Returns and Alerts
- `RetourMateriel` -> `InstanceRessource`
- `RetourMateriel` -> `LigneDecharge` (optional origin link)
- `AlerteDelai` -> `MarcheBC`
- `Notification` and `JournalAudit` use generic foreign keys for polymorphic targets.
