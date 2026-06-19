# Schema

## Users and Master Data
- `Role`: role names and descriptions.
- `Permission` and `RolePermission`: granular access model.
- `TypeService`, `TypeBeneficiaire`, `Etablissement`, `Batiment`, `Service`, `Beneficiaire`, `Fournisseur`, `Utilisateur`.

## Procurement
- `MarcheBC`: procurement document.
- `MarcheEtape`: lifecycle step per market.
- `ImportExcelBC`: uploaded or manually entered import.
- `StagingItem`: extracted line pending review.
- `LotArticle`: final approved item per market/resource.

## Inventory
- `TypeArticle`: consommable vs bien_inventaire.
- `Categorie`, `SousCategorie`, `Ressource`.
- `Stock`: quantity ledger for consommables only.
- `InstanceRessource`: individual asset records for biens inventaire.
- `MouvementStock`: append-only movement history with generic source linkage.

## Requests and Delivery
- `Demande`, `LigneDemande`, `Decharge`, `LigneDecharge`, `SignatureDecharge`.

## Returns and Notifications
- `RetourMateriel`, `AlerteDelai`, `Notification`, `JournalAudit`.

## Important Constraints
- Unique keys on email, numbers, references, and many lookup tuples.
- Check constraints on stock quantities and decharge line type/instance pairing.
- Many foreign keys use `SET_NULL` to preserve history.
