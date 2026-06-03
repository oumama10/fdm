# FMPDF — Full Technical & Functional Reference

**Platform:** Intelligent Warehouse and Resource Management System  
**Institution:** Faculty of Medicine, Pharmacy, and Dental Medicine of Fès (FMPDF)  
**Stack:** Django 5.x · DRF · React 18 · PostgreSQL 15 · Redis 7 · Celery 5 · Docker Compose  
**Last updated:** 2026-05-22

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [System Architecture](#2-system-architecture)
3. [Technology Stack](#3-technology-stack)
4. [Domain Model & Entity Relationship Design](#4-domain-model--entity-relationship-design)
5. [Actors & RBAC](#5-actors--rbac)
6. [Resource Types & Stock Logic](#6-resource-types--stock-logic)
7. [Business Phases & Workflows](#7-business-phases--workflows)
8. [Import Pipeline](#8-import-pipeline)
9. [Décharge Mechanism](#9-décharge-mechanism)
10. [AI Chat Assistant (Planned Feature)](#10-ai-chat-assistant-planned-feature)
11. [Frontend Architecture](#11-frontend-architecture)
12. [API Design](#12-api-design)
13. [Functional Requirements](#13-functional-requirements)
14. [Non-Functional Requirements](#14-non-functional-requirements)
15. [Development Environment & Tooling](#15-development-environment--tooling)
16. [Complete Database Schema Reference](#16-complete-database-schema-reference)
17. [Architecture Analysis & Recommendations](#17-architecture-analysis--recommendations)

---

## 1. Project Overview

### 1.1 Institution Context

The Faculty of Medicine, Pharmacy, and Dental Medicine of Fès (FMPDF) is a large public higher-education and healthcare training institution. It hosts dozens of departments, laboratories, pharmacies, dental clinics, and administrative services spread across multiple buildings. The institution regularly receives equipment, consumables, and materials through public procurement contracts (marchés), purchase orders (bons de commande), and donations.

### 1.2 Problem Statement

Before this platform, the faculty managed its entire warehouse and resource lifecycle through disconnected paper forms, handwritten delivery receipts (décharges), and ad-hoc spreadsheets. Key pain points included:

- No single source of truth for stock levels of consumables or physical location of inventory items.
- Delivery receipts (décharges) were produced manually on paper. Reconciliation with demands was slow and error-prone.
- Procurement documents (Excel/PDF bon de commande files) required manual re-entry into the warehouse system.
- No traceability: returning an item to the warehouse required a physical paper trail that was frequently lost.
- No alerting when stock levels dropped below minimums or when procurement deadlines approached.
- Reporting was entirely manual, taking days of cross-referencing paper files.

### 1.3 Purpose of the Platform

FMPDF is a full-stack warehouse management system that digitizes and automates the complete lifecycle of institutional resources:

1. **Procurement ingestion** — PDF/Excel procurement documents are uploaded, parsed by pdfplumber (PDF) or openpyxl (Excel), and flow through a staged validation pipeline before being committed to the catalog and stock.
2. **Catalog management** — A three-level hierarchy (TypeArticle → Catégorie → Sous-catégorie → Ressource) classifies every item in the warehouse.
3. **Stock management** — Consumables are tracked by aggregate quantity; inventory assets (biens inventaire) are tracked individually with unique serial numbers (N° inventaire).
4. **Demand workflow** — Service heads submit resource requests; gestionnaires validate, allocate, and generate a printed décharge.
5. **Décharge generation** — A system-generated PDF delivery note fills the institution's existing Excel template using openpyxl.
6. **Returns** — Returned equipment is recorded with a reason, associated back to its original delivery line, and processed for repair, restock, or disposal.
7. **Alerts and audit** — Automated in-app notifications, deadline alerts for procurement, and an append-only audit trail for every write operation.

---

## 2. System Architecture

### 2.1 Full-Stack Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│  Browser (React 18 / Vite)                                          │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  React Router v6  ·  TanStack Query  ·  Zustand              │  │
│  │  Axios (JWT Bearer)  ·  React Hook Form  ·  Tailwind CSS     │  │
│  └───────────────────────────┬──────────────────────────────────┘  │
└────────────────────────────── │ ─────────────────────────────────────┘
                                │ HTTP / REST JSON
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│  Django 5.x + Django REST Framework                                 │
│  ┌────────────┐  ┌──────────────┐  ┌───────────────────────────┐  │
│  │  Auth layer │  │   ViewSets   │  │  Celery task queue        │  │
│  │  JWT (Simple│  │  Serializers │  │  (ocr, pdf, alerts queues)│  │
│  │  JWT)       │  │  Signals     │  │                           │  │
│  └────────────┘  └──────┬───────┘  └────────────┬──────────────┘  │
│                          │ ORM                    │                  │
│  ┌───────────────────────▼────────────────────────▼──────────────┐  │
│  │              PostgreSQL 15  (named volume: postgres_data)      │  │
│  └────────────────────────────────────────────────────────────────┘  │
│                                                                     │
│  ┌──────────────────┐   ┌──────────────────────────────────────┐   │
│  │  Redis 7          │   │  django-celery-beat (DatabaseScheduler│  │
│  │  (Celery broker)  │   │  periodic tasks: deadline alerts,     │  │
│  └──────────────────┘   │  stock alerts, PDF generation)        │  │
│                          └──────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘
```

### 2.2 Docker Compose Topology

Six containers are defined, all on the same bridge network created by Compose:

| Container | Image / Build | Port | Role |
|---|---|---|---|
| `db` | `postgres:15-alpine` | 5432 | Primary relational store |
| `redis` | `redis:7-alpine` | 6379 | Celery broker and result backend |
| `backend` | `./backend/Dockerfile` | 8000 | Django API server |
| `frontend` | `./frontend/Dockerfile` | 5173 | Vite dev server (React) |
| `celery_worker` | `./backend/Dockerfile` | — | Async task worker (queues: ocr, pdf, alerts) |
| `celery_beat` | `./backend/Dockerfile` | — | Periodic task scheduler |

**Volumes:**
- `postgres_data` — PostgreSQL data directory, persisted across container restarts.
- `media_data` — Uploaded files and generated PDFs, shared between `backend` and `celery_worker`.

**Startup order:**
1. `db` starts and passes healthcheck (`pg_isready`).
2. `redis` starts.
3. `backend` starts (depends on healthy `db` + started `redis`).
4. `celery_worker` starts (depends on healthy `db` + started `backend` + started `redis`).
5. `celery_beat` starts (depends on started `celery_worker`).
6. `frontend` starts (depends on started `backend`).

### 2.3 Inter-Layer Communication

- **Frontend → Backend:** Axios HTTP client sending JSON to `http://localhost:8000/api/`. All protected endpoints require an `Authorization: Bearer <access_token>` header (JWT issued by SimpleJWT).
- **Backend → Database:** Django ORM over psycopg2. Connection pooling at the OS level; no application-level pooler currently deployed.
- **Backend → Redis:** Celery task dispatch via `redis://redis:6379/0`.
- **Celery Worker → Database:** Direct Django ORM access (same codebase, separate process).
- **Celery Beat → Database:** Reads `django_celery_beat` tables for schedule; dispatches to Redis broker.
- **AuditMiddleware → Database:** Threaded fire-and-forget write to `JournalAudit` on every mutating HTTP request.

---

## 3. Technology Stack

### 3.1 Backend

| Library / Framework | Version | Role |
|---|---|---|
| Django | ≥ 6.0 | Web framework, ORM, admin, migrations |
| django-environ | ≥ 0.11 | `.env` configuration management |
| whitenoise | ≥ 6.7 | Static file serving in production |
| psycopg2-binary | ≥ 2.9 | PostgreSQL adapter |
| djangorestframework | ≥ 3.15 | REST API framework (serializers, viewsets, routers) |
| djangorestframework-simplejwt | ≥ 5.3 | JWT authentication with token blacklist |
| djangorestframework-camel-case | ≥ 1.4 | Auto camelCase ↔ snake_case JSON conversion |
| drf-nested-routers | ≥ 0.93 | Nested URL routing for sub-resources |
| django-cors-headers | ≥ 4.3 | CORS policy for the React dev server |
| django-filter | ≥ 24.2 | Query parameter-based queryset filtering |
| drf-spectacular | ≥ 0.27 | OpenAPI 3 schema generation (Swagger UI) |
| celery | ≥ 5.4 | Distributed task queue |
| redis | ≥ 5.0 | Redis Python client (Celery broker) |
| django-celery-beat | ≥ 2.6 | Database-backed periodic task scheduler |
| django-celery-results | ≥ 2.5 | Store task results in the database |
| pdfplumber | ≥ 0.11 | PDF text and table extraction for procurement import |
| reportlab | ≥ 4.2 | Programmatic PDF generation (décharge PDFs) |
| openpyxl | ≥ 3.1 | Excel template filling for institutional décharge format |
| Pillow | ≥ 10.3 | Image handling (signatures, logos in PDF/Excel output) |

### 3.2 Frontend

| Library / Framework | Version | Role |
|---|---|---|
| React | ^18.2 | UI rendering |
| react-dom | ^18.2 | React DOM renderer |
| react-router-dom | ^6.30 | Client-side routing |
| @tanstack/react-query | ^5.100 | Server state management, caching, background refetch |
| zustand | ^4.4 | Global client state (auth user, UI flags) |
| axios | ^1.15 | HTTP client with JWT interceptors |
| react-hook-form | ^7.50 | Form state and validation |
| @hookform/resolvers | ^3.3 | Zod integration for react-hook-form |
| zod | ^3.22 | Runtime schema validation for form data |
| tailwindcss | ^3.4 | Utility-first CSS framework |
| tailwind-merge | ^3.5 | Smart className merging for Tailwind |
| clsx | ^2.1 | Conditional className utility |
| lucide-react | ^0.293 | SVG icon library |
| recharts | ^2.15 | Charting library for dashboard and statistics |
| react-dropzone | ^14.2 | Drag-and-drop file upload UI |
| react-hot-toast | ^2.4 | Toast notification component |
| date-fns | ^3.6 | Date formatting and manipulation |

### 3.3 Infrastructure & Tooling

| Tool | Role |
|---|---|
| Docker / Docker Compose | Container orchestration for all six services |
| PostgreSQL 15 Alpine | Primary relational database |
| Redis 7 Alpine | Celery broker and result cache |
| Vite 5.x | Frontend build tool and dev server |
| @vitejs/plugin-react | Vite plugin for React JSX transform and HMR |
| autoprefixer / postcss | CSS processing pipeline |
| django-environ | `.env`-based settings for 12-factor config |

### 3.4 Document Processing

| Component | Role |
|---|---|
| pdfplumber | Opens PDF procurement documents; extracts both raw text and structured tables page by page |
| openpyxl | Reads Excel procurement files row by row; used in the import pipeline extraction task |
| `AIExtractor` (regex parser) | Deterministic rule-based parser (regex only, no LLM) that maps pdfplumber/openpyxl output to structured article lines; lives in `procurement/services/ai_extractor.py` |
| reportlab | Generates native PDF output for décharges (university header, styled title, articles table) |
| Pillow | Embeds logo images (PNG/JPG) in the reportlab-generated décharge PDFs |
| Ollama + Mistral (planned) | Local LLM inference for the AI chat assistant (not yet implemented — see §10) |

---

## 4. Domain Model & Entity Relationship Design

### 4.1 Conceptual Overview

The database is organized into seven feature apps containing 30 concrete models and 2 abstract base models:

```
users         — identity, RBAC, organizational hierarchy, suppliers
resources     — catalog taxonomy, stock ledger, inventory instances, movement log
procurement   — purchase orders, document import pipeline, staging, lots
requests      — service demand lifecycle and line items
decharge      — delivery note generation and signature workflow
returns       — material return processing
alerts        — deadline alerts, in-app notifications, audit trail
```

### 4.2 Abstract Base Models

#### TimestampedModel
- **Extends:** `models.Model`
- **Fields:** `created_at` (auto_now_add), `updated_at` (auto_now)
- **Applied to:** Stock, InstanceRessource, LigneDemande, Demande, Decharge, LigneDecharge, SignatureDecharge, RetourMateriel, and all SoftDeleteModel children.

#### SoftDeleteModel
- **Extends:** `TimestampedModel`
- **Additional fields:** `actif` (BooleanField, default True, db_index), `deleted_at` (DateTimeField, nullable), `deleted_by` (FK → Utilisateur, SET_NULL, related_name='+')
- **Managers:** `objects` = `ActiveManager` (filters `actif=True`); `all_objects` = `AllObjectsManager` (unfiltered)
- **Applied to:** Ressource, Categorie, SousCategorie, Service, Beneficiaire, MarcheBC
- **Design note:** The default manager silently hides soft-deleted records. Admin code and recovery queries must use `all_objects`. The `delete()` method is not overridden; callers must set `actif=False` + `deleted_at` + `deleted_by` explicitly.

### 4.3 Design Decisions

**Why does `InstanceRessource` exist?**  
Physical inventory items (computers, lab equipment, furniture) must be tracked individually — they have unique serial numbers, physical locations, condition states, and a full lifecycle from acquisition to decommission. The `Ressource` table describes the *model* of an item; `InstanceRessource` describes a *specific physical unit* of that model. This separation is the canonical asset-tracking pattern.

**Why are computed values `@property` instead of stored columns?**  
`Ressource.is_consommable`, `Stock.quantite_reelle`, `AlerteDelai.jours_restants` are derived from other fields and would become stale if stored. Django `@property` computes them on access without a DB round-trip. For aggregated reporting, the views layer performs the aggregation in SQL.

**Why does `StagingItem` exist?**  
Procurement documents arrive as PDF/Excel files from external suppliers with inconsistent formatting, terminology, and article classification. Rather than attempting to commit noisy data directly to the catalog, extracted rows are inserted into `StagingItem` (a staging / quarantine table). A gestionnaire then reviews, corrects, and approves each row before it becomes a `LotArticle` + `Ressource` / `Stock` / `InstanceRessource`.

**Why use `content_type` / `GenericForeignKey` on `Notification` and `JournalAudit`?**  
Both models need to point to a target object from any other app (a Demande, a Decharge, a MarcheBC, a Stock…). A polymorphic FK via Django's `ContentType` framework allows a single notification or audit record to reference any model without requiring separate FK columns per target type.

**Why use `select_for_update()` in sequential number generation?**  
`Demande.numero` (DEM-YYYY-XXXX) and `Decharge.numero_decharge` (DCH-YYYY-XXXX) are human-readable, sequential identifiers. Under concurrent writes, a simple `MAX(numero) + 1` approach would produce duplicates. `select_for_update()` inside `transaction.atomic()` locks the relevant rows in PostgreSQL, making the sequence generation serialized.

---

## 5. Actors & RBAC

### 5.1 Defined Roles

| Role identifier | Label | Primary responsibility |
|---|---|---|
| `admin` | Admin | Full system access, user management, configuration |
| `gestionnaire_magasin` | Gestionnaire Magasin | Warehouse operations: stock, inventory, procurement reception, décharge generation |
| `chef_service` | Chef de Service | Submitting resource demands, managing department personnel, signing décharges |
| `service_financiere` | Service Financière | Procurement creation, import, financial oversight, reporting |

### 5.2 What Each Actor Can Do

**Admin**
- Create, activate, and deactivate users.
- Assign roles and services to users.
- Manage suppliers (Fournisseur).
- View the full audit trail (JournalAudit).
- Access all endpoints — admin is the only role with `IsAdmin` permission class.

**Gestionnaire Magasin**
- Manage the resource catalog (TypeArticle, Catégorie, Sous-catégorie, Ressource).
- Manage batiments and services (create, edit, delete) through the StockPage "Gestion de la Structure" tab.
- Manage stock levels, alert thresholds, and inventory instances.
- Track and reassign inventory instances (Suivi & Affectation tab); manage decommissioned items (Débarras tab).
- Process procurement imports: review and classify extracted staging items inline in MarcheDetailPage (embedded `StagingClassificationTable` component) when opening a specific marché/BC/donation; confirm reception to commit items to catalog.
- Commit approved staging items to the catalog (new Ressource/Stock/InstanceRessource created).
- Create and manage marchés, bons de commande, and donations.
- Validate or refuse service demands; generate décharge documents.
- Mark décharges as delivered (`date_livraison`).
- Process returned materials (RetourMateriel).
- View dashboard, stock movement history, deadline alerts, notifications, and consumption statistics.

**Chef de Service**
- Manage their own profile: update name, job title, and select their organisational affiliation (Etablissement → Batiment → Service) via a cascading hierarchy picker.
- Manage the personnel / beneficiaires of their service (create, edit, delete Beneficiaire records).
- Submit resource demands (Demande + LigneDemande lines) with urgency level and justification.
- Track the status of their own demands (en_cours → traite / refuse).
- View and download décharges addressed to their service; physically sign the paper document and hand it to the Gestionnaire (no platform action required from the chef for signing).
- Submit material return requests (RetourMateriel).
- View notifications addressed to them.

**Service Financière**
- Create marchés, bons de commande, and donations manually.
- Upload and trigger PDF/Excel import pipeline for procurement documents.
- View and manage procurement pipeline (marchés, etapes, lots).
- View deadline alerts for procurement contracts.
- Cannot create or modify the resource catalog, stock, or demands.


### 5.3 RBAC Enforcement

Role checks are enforced at the DRF view / permission class level through custom permission classes:

```python
class IsAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.is_admin

class IsGestionnaireOrAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and (
            request.user.is_gestionnaire or request.user.is_admin
        )
```

The `Utilisateur` model exposes role-checking as `@property` methods (`is_gestionnaire`, `is_chef_service`, `is_financiere`, `is_admin`) delegating to `self.id_role.nom_role`.

The `RolePermission` junction table stores a module/action permission matrix but is not currently wired into the runtime permission layer. It is a structural placeholder for a future granular permission system.

---

## 6. Resource Types & Stock Logic

### 6.1 The Fundamental Split

Every resource in the system is classified as one of two mutually exclusive types via `TypeArticle.nom_categorie`:

| Type | Label | French term | Tracking unit |
|---|---|---|---|
| `consommable` | Consumable | Consommable | Aggregate quantity (Stock) |
| `bien_inventaire` | Inventory asset | Bien Inventaire | Individual instance (InstanceRessource) |

This classification drives behavior across the entire platform. The `Ressource.is_consommable` and `Ressource.is_bien_inventaire` properties compute this on the fly from the FK relationship.

### 6.2 Consumables — Stock-based Tracking

A consumable (paper, ink cartridges, cleaning products, pharmaceutical supplies) is fungible. The system tracks it as a single `Stock` record with:

- `quantite_disponible` — total physical units on hand
- `quantite_reservee` — units allocated to approved-but-not-yet-delivered demands
- `seuil_alerte` — optional minimum threshold; triggers an `ALERTE_STOCK` notification when breached
- `quantite_reelle` (computed) = `quantite_disponible - quantite_reservee`

DB-level constraints enforce `quantite_disponible >= 0` and `quantite_reservee <= quantite_disponible`.

A `Stock` record is only valid for consumables — the `clean()` method raises `ValidationError` if you attempt to attach a Stock to a `bien_inventaire` Ressource.

### 6.3 Inventory Assets — Instance-based Tracking

An inventory asset (computer, projector, medical device, furniture) is non-fungible. Each physical unit has its own `InstanceRessource` record with:

- `numero_inventaire` — unique, auto-generated `INV-YYYY-XXXX` identifier (or manually supplied)
- `statut` — `en_stock | en_service | en_maintenance | debarras`
- `etat` — `neuf | bon_etat | endommage | hors_service | retourne`
- `id_service_actuel` — current assigned service
- `id_lieu_affectation` — establishment-level physical location
- `id_destinataire` — specific individual beneficiary (optional)
- `id_lot` — traceability back to the procurement lot that introduced this unit

The `clean()` method prevents creating an instance for a consumable resource.

### 6.4 Movement Ledger

Every stock change (in either type) is recorded in `MouvementStock` with:

- `type_mouvement` — `entree | sortie | retour | transfert | rebut`
- `quantite` — always positive
- `source` — polymorphic FK (`content_type / object_id`) pointing to the business document that caused the movement (LotArticle, LigneDecharge, RetourMateriel, etc.)
- `id_ressource` + optional `id_instance_ressource` — what moved
- `id_utilisateur` — who triggered the movement

This provides a complete, immutable stock movement audit log from which current stock quantities can always be reconstructed.

---

## 7. Business Phases & Workflows

### 7.1 Phase 1 — Entrées (Procurement & Reception)

```
External supplier / donation
        │
        ▼
  Upload PDF or Excel file
        │
        ▼
  ImportExcelBC created  (statut: brouillon)
        │
        ▼
  PDF extraction task (Celery / pdfplumber)
        │  creates one StagingItem per extracted row
        ▼
  Gestionnaire opens MarcheDetailPage (/gestionnaire/marches/{id} or
  /gestionnaire/bons-commande/{id} or /gestionnaire/dons/{id})
        │  StagingClassificationTable rendered inline; gestionnaire classifies
        │  each row (type_detecte, categorie, sous-categorie) and edits header
        ▼
  MarcheBC committed (statut: en_attente_livraison)
  LotArticle rows created (one per approved StagingItem)
        │
        ▼
  Physical delivery received
  Gestionnaire processes reception:
    - For each LotArticle:
        consommable  → Stock.quantite_disponible += quantite_recue
                      MouvementStock(type=entree) created
        bien_inventaire → InstanceRessource created per unit
                         MouvementStock(type=entree) created
        │
        ▼
  MarcheBC.statut → receptionne_et_stocke
  MarcheEtape progressed to stocker_au_magasin
```

### 7.2 Phase 2 — Sorties (Demand & Delivery)

```
Chef de Service submits Demande
  (urgence, justification, LigneDemande lines)
        │
        ▼
  Demande.statut = en_cours
  Notification → Gestionnaire: DEMANDE_SOUMISE
        │
        ▼
  Gestionnaire reviews and validates
    - Checks stock availability for each LigneDemande
    - Sets quantite_accordee on each line
    - Demande.statut → traite
    - Notification → Chef de Service: DEMANDE_VALIDEE
        │
        ▼
  Gestionnaire generates Décharge
    - Decharge created (statut: generee, numero: DCH-YYYY-XXXX)
    - LigneDecharge rows created:
        consommable  → id_instance_ressource = NULL
        bien_inventaire → id_instance_ressource = specific InstanceRessource
    - PDF generated (Celery task): fills institutional Excel template
    - Decharge.statut → en_attente_signature
    - Notification → Chef de Service: DECHARGE_GENEREE
        │
        ▼
  Chef de Service downloads and physically signs the paper décharge
    (no platform action at this step — the signature is on paper)
        │
        ▼
  Chef de Service hands the signed document to the Gestionnaire
        │
        ▼
  Gestionnaire records the signature in the platform:
    POST /api/decharge/decharges/{id}/signature/confirmer/
    SignatureDecharge.statut → signe
    id_valide_par = gestionnaire user
    Signal (post_save): Decharge.statut → signee
                        LigneDemande.quantite_livree updated
                        Stock.quantite_reservee decremented (reservation released)
                        InstanceRessource.statut → en_service (biens inventaire)
                        MouvementStock(type=sortie) created
    Notification → Chef de Service: DECHARGE_SIGNEE
        │
        ▼
  Gestionnaire marks delivery date
    Signal (pre_save): Decharge.statut → livree
```

### 7.3 Phase 3 — Suivis (Tracking)

Real-time tracking surfaces are provided across four dimensions:

**Stock levels**
- `GET /api/resources/stocks/` — current quantite_disponible, quantite_reservee, seuil_alerte per Ressource.
- Alert condition: `quantite_disponible <= seuil_alerte` → `ALERTE_STOCK` notification.

**Instance states**
- `GET /api/resources/instances/` with filters on statut, id_ressource, id_service_actuel.
- Lifecycle state machine: `en_stock → en_service → en_maintenance → debarras` (or `retourne`).

**Document status**
- Décharge statut: `generee → en_attente_signature → signee → livree`
- Marché statut: `en_attente_livraison → receptionne_et_stocke` (or `refuse`)
- Demande statut: `en_cours → traite | en_instance | refuse`

**Procurement deadline alerts**
- Celery Beat periodic task checks `MarcheBC.date_livraison_prevue` against today.
- Creates `AlerteDelai` records with `niveau_alerte = info | warning | critique` based on proximity to deadline.
- `AlerteDelai.penalite_applicable` flags contracts with financial penalty clauses.

### 7.4 Phase 4 — Statistiques (Reporting)

Read-only reporting views aggregate data without any ORM model of their own:

| Endpoint | Purpose |
|---|---|
| `GET /api/reporting/dashboard/` | Summary KPIs: total demandes, stock alerts, pending signatures, recent movements |
| `GET /api/reporting/dashboard-summary/` | Condensed dashboard widget data |
| `GET /api/reporting/stock/instantane/` | Point-in-time stock snapshot per resource |
| `GET /api/reporting/stock/periodique/` | Periodic stock evolution over a date range |
| `GET /api/reporting/bilan_annuel/` | Annual procurement and consumption bilan |
| `GET /api/reporting/statistiques_achats/` | Purchase statistics by type, supplier, period |

---

## 8. Import Pipeline

### 8.1 Overview

The import pipeline converts supplier procurement documents (PDF invoices, Excel tables, bon de commande scans) into validated catalog and stock entries without requiring manual re-entry.

### 8.2 Step-by-Step Flow

```
Step 1 — Upload
  Service Financière (or Gestionnaire) uploads a PDF or XLSX file via the React UI.
  POST /api/procurement/imports/  (permission: IsServiceFinanciere | IsGestionnaireOrAdmin)
  → ImportExcelBC created with statut_import=brouillon, file stored to media_data volume.
  → Celery extraction task dispatched immediately.

Step 2 — PDF / Excel Extraction Task  (Celery queue: ocr)
  For PDF: pdfplumber opens the file, extracts tables (preferred) and raw text per page.
  For XLSX: openpyxl reads every non-empty row and joins cells into pipe-separated lines.
  The AIExtractor (deterministic regex parser, no LLM) is then applied to the raw text to:
    - Detect document title, reference, fournisseur details, délai d'exécution
    - Parse article lines: designation_brute, quantite, prix_unitaire_ht, prix_total_ht, unite
  During the task statut_import cycles: brouillon → en_revision (briefly) → brouillon.
  On failure: statut_import → rejete; error written to observations. Retried up to 3×.

Step 3 — StagingItem Population
  One StagingItem is created per extracted row, with statut=en_attente.
  Fields populated:
    - designation_brute (raw from document, max 500 chars)
    - designation_normalisee (lowercased designation, editable by gestionnaire)
    - quantite, prix_unitaire_ht, prix_total_ht, unite (raw string, default 'U')
    - type_detecte (blank — gestionnaire must classify)
    - id_type_suggeree, id_sous_categorie_suggeree, id_ressource_liee (all null initially)
  ImportExcelBC.statut_import → brouillon  (ready for review)

Step 3.5 — Service Financière Sends to Gestionnaire
  After reviewing the extracted header and items, the Service Financière clicks
  "Envoyer au Gestionnaire":
  POST /api/procurement/imports/{id}/envoyer-gestionnaire/
  Preconditions: statut_import in {brouillon, en_attente} AND staging_items.count > 0.
  Effects:
    ImportExcelBC.statut_import → en_revision
    Notification created for every active gestionnaire_magasin user: IMPORT_STAGING
    Notification lien = /gestionnaire/donnees-extraites/{id}/

Step 4 — Gestionnaire Review (inline in MarcheDetailPage)
  The gestionnaire opens the specific marché/BC/donation page:
    /gestionnaire/marches/{id}  or  /gestionnaire/bons-commande/{id}
    or  /gestionnaire/dons/{id}
  Condition for the staging table to appear:
    importId is set AND marche.statut === 'en_attente_livraison' AND no lots yet.

  Editable import header (above the staging table):
    - Fields: titre_fichier, reference_document, fournisseur denomination/
      telephone/email/adresse, date_attribution, marque, comite_conformite.
    - PATCHed via PATCH /api/procurement/imports/{id}/ and
      PATCH /api/procurement/marches/{marche_id}/.

  StagingClassificationTable (inline component):
    - Each row shows designation_normalisee, quantite, and three cascading
      dropdowns: type_detecte → categorie → sous-categorie.
    - Selecting type_detecte filters the categorie list; selecting categorie
      filters the sous-categorie list.
    - Each row is PATCHed individually via
      PATCH /api/procurement/staging/{id}/ (updateStagingItem).
    - A row can be rejected inline; rejected rows are skipped at commit time.

  StagingItem statut transitions driven by the review:
    - No action / pending  → en_attente
    - Row edited and saved  → modifie
    - Row rejected          → rejete

  Action bar (visible to gestionnaire only; hidden for financiere):
    - "Confirmer réception" button → triggers Step 5.
    - "Refuser" button → refuses the marché (statut → refuse).

  DonneesExtraitesPage (/gestionnaire/donnees-extraites) still exists as a
  list view of import sessions (statut in {en_revision, valide, rejete,
  non_conforme, autre}) with "Réviser →" / "Voir →" navigation. The
  notification lien from Step 3.5 points to this list page. The primary
  classification UI is MarcheDetailPage, not DonneesExtraitesDetailPage.

Step 5 — Validation & Commit
  When all items are reviewed, gestionnaire confirms reception:
  POST /api/procurement/marches/{id}/confirmer-reception/
  Precondition: ALL StagingItems must have type_detecte set (unclassified items → 400).
  For each StagingItem (non-rejected):
    If id_ressource_liee is set:
      → Existing Ressource used; LotArticle created pointing to it.
    Else:
      → New Ressource created from designation_normalisee + type + categorie.
      → If consommable: Stock created or updated (quantite_disponible += quantite).
      → If bien_inventaire: InstanceRessource created per unit.
      → LotArticle created.
      → MouvementStock(type=entree) created.
  All StagingItems → statut=approuve
  ImportExcelBC.statut_import → valide
  MarcheBC.statut → receptionne_et_stocke
  MarcheEtape progressed through reception steps.

Step 6 — Reception (separate workflow for manually-created marchés)
  See Phase 1 — Entrées for the non-import reception-to-stock-update flow.
```

### 8.3 Error Handling

- **Extraction failure:** If pdfplumber cannot parse the file (corrupt PDF, scanned image, unsupported format), the Celery task sets `statut_import → non_conforme` and writes an error message to `observations`.
- **Rejected items:** StagingItems with `statut=rejete` are skipped at commit time. The rejection reason is stored in `motif_rejet` / `commentaire_rejet`.
- **Duplicate detection:** The UI surfaces items where `id_ressource_liee` is already set (an existing catalog entry was matched). The gestionnaire confirms or overrides the match via the cascading category selects.
- **Unit normalization:** The raw `unite` string from the document is normalized via `normalize_unite_mesure()` against a lookup dictionary before being saved to `Ressource.unite_mesure`.

---

## 9. Décharge Mechanism

### 9.1 Business Rule

**One Demande produces exactly one Décharge.** This is enforced at the database level by `Decharge.id_demande = OneToOneField(Demande, CASCADE)`. Creating a second décharge for the same demande would raise an `IntegrityError`.

### 9.2 Statut State Machine

```
generee
  ↓  (PDF generated; chef notified — DECHARGE_GENEREE)
en_attente_signature
  ↓  (chef signs paper; hands to gestionnaire)
  ↓  (gestionnaire records: POST …/signature/confirmer/ → SignatureDecharge.statut=signe)
signee
  ↓  (gestionnaire sets date_livraison — via pre_save signal)
livree
```

**Who performs each transition:**
- `generee → en_attente_signature`: **Gestionnaire** creates the Décharge (the PDF is generated by the Celery pdf task).
- `en_attente_signature → signee`: **Gestionnaire** records that the physical signed document was received (POST `confirmer`). The Chef de Service plays no active role in the platform for this step.
- `signee → livree`: **Gestionnaire** sets `date_livraison` on the Décharge record.

Signal wiring in `decharge/signals.py`:
- `post_save` on `SignatureDecharge`: when `statut=signe`, calls `Decharge.objects.filter(pk=...).update(statut="signee")` (uses `.update()` to avoid re-triggering `Decharge.save()`), then decrements stock / updates instance statut / releases `quantite_reservee`.
- `pre_save` on `Decharge`: when `date_livraison` is first set (was NULL, now not NULL), sets `instance.statut = "livree"` before the save completes.

### 9.3 Auto-numbering

`Decharge.save()` generates `numero_decharge = DCH-{YEAR}-{XXXX}` using `select_for_update()` inside `transaction.atomic()` to prevent race conditions under concurrent requests. The format is zero-padded to 4 digits: `DCH-2026-0001`, `DCH-2026-0002`, etc.

### 9.4 PDF Generation

The Celery `pdf` task generates a native PDF using `reportlab`:

1. Renders the institutional header as a single full-width image (18 cm × 3 cm). Lookup order: `<BASE_DIR>/static/decharge_header.png` first, then `<BASE_DIR>/static/decharge/logo_center.png` as fallback. If neither file exists the header image is omitted silently (no text fallback).
2. Adds a "STOCK ET MAGASIN | Fès, le DD/MM/YYYY" row and a styled title box ("DÉCHARGE" + optional subtitle from sous-catégorie if all lines share one).
3. Renders an articles table:
   - Consommable-only lines: ARTICLE | QUANTITÉ | AFFECTATION
   - Bien-inventaire lines: DÉSIGNATION DU MATÉRIEL | N° INV | QTE | AFFECTATION
4. Adds a "SIGNE : CHEF DE SERVICE" footer.
5. Stores the PDF bytes in `Decharge.fichier_pdf`.
6. Sends a `DECHARGE_GENEREE` notification to the chef de service with a download link.

### 9.5 Line Item Rules

`LigneDecharge` enforces a `CheckConstraint` at the database level:
- `type_ligne = bien_inventaire` → `id_instance_ressource IS NOT NULL`
- `type_ligne = consommable` → `id_instance_ressource IS NULL`

The `clean()` method on `LigneDecharge` repeats this validation at the application layer (for form validation). Both layers must agree.

---

## 10. AI Chat Assistant (Planned Feature)

> **Status: Planned / Not Yet Implemented.**  
> This section is a functional specification and roadmap item. No code for this feature exists in the current codebase.

### 10.1 Intended Purpose

The AI chat assistant will provide a conversational interface to the warehouse data, allowing gestionnaires and service heads to ask natural-language questions such as:

- "Quel est le stock actuel de papier A4 ?"
- "Quelles décharges sont en attente de signature ?"
- "Combien de demandes ont été refusées ce mois-ci ?"
- "Quel est l'historique des mouvements pour le ressource REF-042 ?"
- "Liste les instances de PC actuellement en maintenance."

### 10.2 Intended Architecture

```
User (browser)
    │  chat message
    ▼
React Chat UI component
    │  POST /api/chat/message/
    ▼
Django ChatView (new endpoint)
    │
    ├── Query dispatcher: parses intent from user message
    │       │  structured query (e.g., "stock for resource X")
    │       ▼
    │   Django ORM → PostgreSQL (read-only queries)
    │       │  structured data (JSON)
    │       ▼
    │   Context builder: formats query results as prompt context
    │
    ├── Ollama client (HTTP to ollama:11434)
    │       │  POST /api/generate { model: "mistral", prompt: ... }
    │       ▼
    │   Mistral 7B running locally via Ollama
    │       │  natural language response
    │       ▼
    └── Response packaged and returned to frontend

Ollama container (new Docker service):
  image: ollama/ollama
  volumes: ollama_models:/root/.ollama
  ports: 11434:11434
```

### 10.3 Intended Scope

The assistant will be scoped exclusively to warehouse and resource management queries:
- Stock levels and alert status
- Demande and décharge status tracking
- Movement history per resource or per service
- Procurement pipeline status
- Consumption analytics

It will not be a general-purpose AI — it will refuse off-topic questions and will always derive answers from live database data rather than from the LLM's training weights.

### 10.4 Design Constraints

- **Local inference only** — Ollama runs the Mistral model locally on the institution's infrastructure. No data is sent to external cloud APIs. This is a hard institutional privacy requirement.
- **Read-only data access** — The assistant cannot modify any data. It reads via the ORM with a restricted service account.
- **Context injection, not RAG** — For v1, the assistant will inject structured query results directly into the prompt. A vector-search RAG pipeline may be considered for v2 if document search is needed.

---

## 11. Frontend Architecture

### 11.1 Directory Structure

```
frontend/src/
├── api/                    # Axios API modules per domain
│   ├── auth.js
│   ├── decharge.js
│   ├── procurement.js
│   ├── requests.js
│   ├── resources.js
│   └── returns.js
├── components/
│   ├── layout/
│   │   ├── AppLayout.jsx         # Main shell: sidebar + topbar
│   │   └── NotificationBell.jsx  # Unread count polling + dropdown
│   ├── procurement/
│   │   └── StagingClassificationTable.jsx  # Inline staging review table: type_detecte / cascading categorie / sous-categorie dropdowns, per-row PATCH, row reject; rendered inside MarcheDetailPage
│   └── StatusBadge.jsx           # Reusable colored status chip
├── pages/
│   ├── admin/
│   │   ├── UtilisateursPage.jsx  # User CRUD + role/service assignment
│   │   ├── ServicesPage.jsx      # Service CRUD (admin view)
│   │   └── JournalAuditPage.jsx  # Audit trail browser with filters
│   ├── chef/
│   │   ├── DemandesPage.jsx      # Submit and list demands
│   │   ├── DemandeStatusPage.jsx # Demand detail + status tracking
│   │   ├── DechargesPage.jsx     # List décharges for their service
│   │   ├── ChefDechargeDetailPage.jsx  # View + sign a décharge
│   │   ├── RetoursPage.jsx       # Submit and track returns
│   │   ├── ProfilePage.jsx       # Edit name/title + service affiliation picker
│   │   └── PersonnelPage.jsx     # Manage beneficiaires of their service
│   ├── financiere/
│   │   └── ImportExcelPage.jsx   # Upload PDF/Excel procurement documents
│   ├── gestionnaire/
│   │   ├── DashboardPage.jsx     # KPI summary cards
│   │   ├── StockPage.jsx         # 5-tab warehouse management (see §11.4)
│   │   ├── MouvementsPage.jsx    # Stock movement history per resource
│   │   ├── DemandesListPage.jsx  # All service demands with filters
│   │   ├── DemandeDetailPage.jsx # Validate / refuse a demand
│   │   ├── DechargesListPage.jsx # All décharges with status filter
│   │   ├── DechargeCreatePage.jsx # Generate décharge from demand
│   │   ├── DechargeDetailPage.jsx # Décharge detail + delivery date
│   │   ├── DonneesExtraitesPage.jsx      # List import sessions (en_revision/valide/rejete/…) with Réviser→/Voir→ buttons; notification deep-link target
│   │   ├── DonneesExtraitesDetailPage.jsx # Secondary review UI (legacy/alternative path); primary review now happens inline in MarcheDetailPage
│   │   ├── StagingReviewPage.jsx # Legacy row-by-row staging review (route: /gestionnaire/staging/:id/)
│   │   ├── RetoursPage.jsx       # Process returned materials
│   │   ├── AlertesPage.jsx       # Procurement deadline alerts
│   │   ├── NotificationsPage.jsx # Full notification inbox
│   │   └── ReportingPage.jsx     # Statistics and reporting charts
│   └── shared/
│       ├── MarchesListPage.jsx       # Reused by gestionnaire + financière
│       ├── MarcheDetailPage.jsx      # Reused by all procurement roles; embeds StagingClassificationTable for inline staging review when importId present and no lots yet
│       └── MarcheManualCreatePage.jsx # Create marché / BC / donation
├── App.jsx               # Router config and role-based protected routes
└── main.jsx              # React entry point
```

### 11.2 Routing & Role-based Access

React Router v6 wraps protected routes in a `PrivateRoute` component that checks the Zustand auth store. Authenticated users are redirected to role-specific root pages:

| Role | Root path |
|---|---|
| `admin` | `/admin/utilisateurs` |
| `gestionnaire_magasin` | `/gestionnaire/dashboard` |
| `chef_service` | `/chef/demandes` |
| `service_financiere` | `/financiere/marches` |

> `/gestionnaire/staging` redirects to `/gestionnaire/donnees-extraites`.

### 11.3 State Management

- **Server state** — TanStack Query manages all API data. Query keys are structured as `[role, resource, filters]`. Background refetch intervals keep the notification bell and stock counts current.
- **Authentication state** — Zustand store holds `{ user, accessToken, isAuthenticated }`. JWT access tokens are stored in memory (not `localStorage`) to prevent XSS theft. Refresh tokens are stored in an httpOnly cookie.
- **Form state** — React Hook Form with Zod resolvers manages all create/edit forms. Validation runs client-side on submit; server validation errors are mapped back to field-level errors.

### 11.4 StockPage — Five-Tab Interface

The stock management page (`/gestionnaire/stock`) is divided into five tabs:

| Tab key | Label | Content |
|---|---|---|
| `articles` | Gestion des Articles | Resource CRUD: create/edit/delete Ressources, manage Stock quantities and alert thresholds, view per-resource movement history |
| `categories` | Catégories & Sous-catégories | Create/edit/delete Catégorie and SousCategorie records, filtered by TypeArticle |
| `structure` | Gestion de la Structure | Create/edit/delete Batiments and Services; the gestionnaire manages organizational structure from here, not from the admin panel |
| `affectation` | Suivi & Affectation | Track and reassign InstanceRessource records: filter by statut/service, update assignments, view instance details in a modal |
| `debarras` | Débarras | List and manage instances with `statut=debarras` (decommissioned assets) |

The Articles tab implements a drill-down filter pattern:
```
TypeArticle filter → Catégorie filter → Sous-catégorie filter → Ressource table
                                                                      └─ StockDetailModal (consommable)
                                                                      └─ InstanceDetailModal (bien inventaire)
```

### 11.5 API Communication

All API modules follow the same pattern:

```javascript
// Example: resources.js
import axios from './axiosInstance'  // configured with JWT interceptors

export const getStock = (params) => axios.get('/resources/stocks/', { params })
export const createRessource = (data) => axios.post('/resources/ressources/', data)
```

The Axios instance uses a request interceptor to attach `Authorization: Bearer <token>` and a response interceptor to auto-refresh expired access tokens using the refresh token.

### 11.6 Notification Bell

`NotificationBell.jsx` polls `GET /api/alerts/notifications/unread-count/` on a 30-second interval via TanStack Query. On click, it fetches the full unread list and displays a dropdown. Marking as read calls `PATCH /api/alerts/notifications/{id}/mark-read/`.

---

## 12. API Design

### 12.1 Base URL Structure

All API routes are namespaced under `/api/`. DRF `DefaultRouter` generates standard CRUD endpoints for each registered ViewSet.

### 12.2 Authentication

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/users/login/` | POST | Email + password → access_token + refresh_token |
| `/api/users/refresh/` | POST | Refresh token → new access_token |
| `/api/users/logout/` | POST | Blacklists the refresh token |
| `/api/users/me/` | GET | Returns the authenticated user's profile |

JWT tokens use SimpleJWT's `RefreshToken`. The token blacklist app (`rest_framework_simplejwt.token_blacklist`) ensures revoked tokens are rejected.

### 12.3 Endpoints by Module

**users** (`/api/users/`)

| Resource | Methods | Permission |
|---|---|---|
| `utilisateurs/` | GET, POST, PATCH, DELETE | IsAdmin |
| `etablissements/` | GET, POST, PATCH | IsAdmin |
| `batiments/` | GET, POST | IsAdmin |
| `services/` | GET, POST, PATCH | IsGestionnaireOrAdmin |
| `beneficiaires/` | GET, POST, PATCH | IsGestionnaireOrAdmin |
| `roles/` | GET | IsAuthenticated |
| `fournisseurs/` | GET, POST, PATCH | IsAdmin |
| `journal-audit/` | GET | IsAdmin |

**resources** (`/api/resources/`)

| Resource | Methods | Permission |
|---|---|---|
| `types/` | GET, POST, PATCH | IsGestionnaireOrAdmin |
| `categories/` | GET, POST, PATCH | IsGestionnaireOrAdmin |
| `sous-categories/` | GET, POST, PATCH | IsGestionnaireOrAdmin |
| `ressources/` | GET, POST, PATCH | IsGestionnaireOrAdmin |
| `stocks/` | GET, POST, PATCH | IsGestionnaireOrAdmin |
| `instances/` | GET, POST, PATCH | IsGestionnaireOrAdmin |
| `mouvements/` | GET | IsGestionnaireOrAdmin |

**procurement** (`/api/procurement/`)

| Resource | Methods | Permission |
|---|---|---|
| `marches/` | GET, POST, PATCH | IsGestionnaireOrAdmin \| IsServiceFinanciere |
| `marches/{id}/confirmer-reception/` | POST | IsGestionnaireOrAdmin |
| `marches/{id}/changer-etape/` | PATCH | IsGestionnaireOrAdmin |
| `marches/{id}/refuser/` | POST | IsGestionnaireOrAdmin |
| `etapes/` | GET, PATCH | IsGestionnaireOrAdmin \| IsServiceFinanciere |
| `imports/` | GET, POST, PATCH | IsServiceFinanciere \| IsGestionnaireOrAdmin |
| `imports/{id}/envoyer-gestionnaire/` | POST | IsServiceFinanciere \| IsGestionnaireOrAdmin |
| `staging/` | GET, PATCH | IsServiceFinanciere \| IsGestionnaireOrAdmin |
| `lots/` | GET, POST | IsGestionnaireOrAdmin |

**requests** (`/api/requests/`)

| Resource | Methods | Permission |
|---|---|---|
| `demandes/` | GET, POST | IsAuthenticated |
| `demandes/{id}/valider/` | POST | IsGestionnaireOrAdmin |
| `demandes/{id}/refuser/` | POST | IsGestionnaireOrAdmin |
| `lignes/` | GET, POST | IsAuthenticated |

**decharge** (`/api/decharge/`)

| Resource | Methods | Permission |
|---|---|---|
| `decharges/` | GET, POST | IsGestionnaireOrAdmin |
| `decharges/{id}/signature/confirmer/` | POST | IsGestionnaireOrAdmin — gestionnaire records the physical signature |
| `decharges/{id}/livrer/` | POST | IsGestionnaireOrAdmin |
| `lignes-decharge/` | GET, POST | IsGestionnaireOrAdmin |
| `signatures/` | GET, PATCH | IsAuthenticated |

**returns** (`/api/returns/`)

| Resource | Methods | Permission |
|---|---|---|
| `retours/` | GET, POST | IsAuthenticated |
| `retours/{id}/receptionner/` | POST | IsGestionnaireOrAdmin |

**alerts** (`/api/alerts/`)

| Resource | Methods | Permission |
|---|---|---|
| `notifications/` | GET | IsAuthenticated |
| `notifications/unread-count/` | GET | IsAuthenticated |
| `notifications/{id}/mark-read/` | PATCH | IsAuthenticated |
| `alertes-delai/` | GET | IsGestionnaireOrAdmin |

**reporting** (`/api/reporting/`)

All read-only `GET` endpoints, permission `IsGestionnaireOrAdmin`.

### 12.4 Serializer Patterns

- **ModelSerializer** is used for standard CRUD. Read-only computed fields are exposed via `SerializerMethodField`.
- **Nested serializers** for related objects use a read-only nested serializer on `GET` and a `PrimaryKeyRelatedField` on write, avoiding the double-write complexity of writable nested serializers.
- **Camel case conversion** is handled globally by `djangorestframework-camel-case`, so all JSON keys the frontend sees are camelCase (`nomService`, `dateLivraison`), while Django model fields remain snake_case.

### 12.5 Business Logic Placement

| Concern | Location |
|---|---|
| Field-level validation (type constraints, required combos) | Model `clean()` + DB `CheckConstraint` |
| Auto-numbering (DEM-, DCH-) | Model `save()` with `transaction.atomic()` |
| Status transitions triggered by related object changes | Django signals |
| Delivery date recalculation | `MarcheBC.save()` — only when trigger fields changed |
| PDF/Excel generation | Celery tasks (async, queue: pdf) |
| Notifications | `create_notification()` factory in `alerts/notification_service.py` |
| Audit log writes | `AuditMiddleware` (threaded, non-blocking) |

---

## 13. Functional Requirements

### 13.1 User Management (Admin)

- FR-USR-01: The system shall allow an admin to create, view, edit, and deactivate user accounts.
- FR-USR-02: Each user shall be assigned exactly one role from {admin, gestionnaire_magasin, chef_service, service_financiere}.
- FR-USR-03: Each user shall optionally be assigned to a service (department).
- FR-USR-04: Supplier records (`Fournisseur`) are managed by the admin and linked to marchés; there is no dedicated supplier portal user role.
- FR-USR-05: The system shall maintain a complete, append-only audit trail for all write operations.
- FR-USR-06: Roles shall be enforced at the API permission layer.

### 13.2 Resource Catalog (Gestionnaire)

- FR-CAT-01: The gestionnaire shall manage a three-level resource taxonomy: TypeArticle → Catégorie → Sous-catégorie.
- FR-CAT-02: Each resource shall be classified as either `consommable` or `bien_inventaire`.
- FR-CAT-03: The unit of measure shall be constrained to: `unite | kg | litre | boite | ramette | autre`.
- FR-CAT-04: Resources, categories, and sub-categories shall support soft-delete (actif flag) without losing historical data.
- FR-CAT-05: The catalog UI shall provide hierarchical drill-down navigation.

### 13.3 Stock Management (Gestionnaire)

- FR-STK-01: Consumable stock shall be tracked as a single aggregate quantity per resource.
- FR-STK-02: The system shall enforce `quantite_disponible >= 0` and `quantite_reservee <= quantite_disponible` at the database level.
- FR-STK-03: A configurable `seuil_alerte` per stock record shall trigger in-app notifications when breached.
- FR-STK-04: Every stock change shall be recorded as an immutable `MouvementStock` entry.

### 13.4 Inventory Instance Management (Gestionnaire)

- FR-INV-01: Each inventory asset unit shall have a unique `numero_inventaire` (auto-generated or manual).
- FR-INV-02: Instance lifecycle states shall be: `en_stock → en_service → en_maintenance → debarras`.
- FR-INV-03: Each instance shall track its current service, physical location (etablissement), and assigned beneficiary.
- FR-INV-04: Creation of an InstanceRessource for a consumable resource shall be rejected by the system.

### 13.5 Procurement (Gestionnaire / Service Financière)

- FR-PRO-01: The system shall support three procurement types: marché, bon de commande, donation.
- FR-PRO-02: Each marché/BC shall progress through a workflow of up to 10 etapes (7 are auto-created on marché creation: marche_cree → contrat_signe → en_attente_livraison → livraison_en_cours → receptionne_magasin → controle_qualite → bl_valide; 3 additional steps — stocker_au_magasin, paiement_en_cours, paiement_effectue — may be added later).
- FR-PRO-03: Expected delivery date shall be auto-calculated from `date_attribution + delai_reception_jours`.
- FR-PRO-04: Procurement documents (PDF/Excel) shall be importable via the import pipeline.
- FR-PRO-05: Extracted document items shall enter a staging area for gestionnaire review before catalog commitment.
- FR-PRO-06: Deadline alerts shall be generated automatically based on proximity to `date_livraison_prevue`.

### 13.6 Demand Workflow (Chef de Service)

- FR-DEM-01: A chef de service shall submit resource demands with urgency level and item lines.
- FR-DEM-02: Each demand line shall specify a resource and a requested quantity.
- FR-DEM-03: The demand shall receive a unique reference number `DEM-YYYY-XXXX`.
- FR-DEM-04: The gestionnaire shall be notified of new demands.
- FR-DEM-05: The gestionnaire shall validate (with quantities accordées) or refuse demands.
- FR-DEM-06: The chef de service shall be notified of validation or rejection.

### 13.7 Décharge Workflow (Gestionnaire / Chef de Service)

- FR-DCH-01: Each approved demand shall produce exactly one décharge.
- FR-DCH-02: The décharge shall receive a unique reference number `DCH-YYYY-XXXX`.
- FR-DCH-03: The system shall generate a PDF décharge filling the institution's Excel template.
- FR-DCH-04: Consumable delivery lines shall not reference an inventory instance.
- FR-DCH-05: Inventory asset delivery lines shall reference a specific InstanceRessource.
- FR-DCH-06: The chef de service shall download and physically sign the paper décharge, then return it to the gestionnaire. The platform records no action from the chef for the signing step.
- FR-DCH-07: The gestionnaire shall record the received physical signature in the platform (POST `confirmer`); this shall automatically decrement stock reservations, update instance statut, and notify the chef.
- FR-DCH-08: The gestionnaire shall set the delivery date to finalize the décharge as `livree`.

### 13.8 Returns (Gestionnaire / Chef de Service)

- FR-RET-01: The system shall allow recording the return of a previously delivered item.
- FR-RET-02: A return shall be traceable to its original delivery line (`id_ligne_decharge_origine`).
- FR-RET-03: The gestionnaire shall process each return with a decision: hors_service / en_stock / repare / debarras / reaffecte.
- FR-RET-04: Accepted returns of consumables shall increment stock.
- FR-RET-05: Accepted returns of inventory assets shall update the instance statut.

### 13.9 Alerts & Notifications

- FR-ALT-01: Users shall receive in-app notifications for all relevant domain events.
- FR-ALT-02: Notifications shall carry type, severity level, message, and optional deep link.
- FR-ALT-03: A deduplication window shall prevent duplicate notifications for the same event within a configurable time window.
- FR-ALT-04: Unread notification count shall be accessible via a lightweight API endpoint.

### 13.10 Reporting

- FR-REP-01: The system shall provide a real-time dashboard with KPI summary.
- FR-REP-02: Point-in-time and periodic stock reports shall be available.
- FR-REP-03: Annual bilan and purchase statistics shall be available for the service financière.

---

## 14. Non-Functional Requirements

### 14.1 Performance

- NFR-PER-01: API endpoints returning list data shall respond within 500 ms for datasets up to 10,000 rows, using indexed queries and `select_related`/`prefetch_related` to avoid N+1 queries.
- NFR-PER-02: PDF generation shall be non-blocking; it is always dispatched to a Celery worker and must not hold HTTP request threads.
- NFR-PER-03: Notification unread-count queries shall use the composite index `(destinataire, lu, created_at)`.
- NFR-PER-04: The audit middleware `_write_audit_log` is fire-and-forget in a daemon thread and must not block the HTTP response.

### 14.2 Security

- NFR-SEC-01: All API endpoints except `/login/` shall require a valid JWT access token.
- NFR-SEC-02: Access tokens have a TTL of 8 hours (`ACCESS_TOKEN_LIFETIME`); refresh tokens have a TTL of 7 days (`REFRESH_TOKEN_LIFETIME`) and are blacklisted on logout via `rest_framework_simplejwt.token_blacklist`.
- NFR-SEC-03: All inter-service communication shall occur over the internal Docker network; no backend service other than `backend` and `frontend` shall expose ports to the host in production.
- NFR-SEC-04: File upload paths (`marches/cps/`, `decharges/pdf/`, `services/nominations/`) shall not be served from a publicly accessible static URL without access control.
- NFR-SEC-05: The audit trail (`JournalAudit`) shall be append-only; no endpoint shall expose a DELETE method on audit records.

### 14.3 Data Integrity

- NFR-INT-01: Sequential reference numbers (DEM-, DCH-) shall be collision-free under concurrent writes, enforced via `SELECT FOR UPDATE`.
- NFR-INT-02: `Demande → Decharge` shall be a strict 1:1 relationship enforced at the DB level.
- NFR-INT-03: `Stock.quantite_disponible >= 0` and `Stock.quantite_reservee <= quantite_disponible` shall be enforced at the DB level via `CheckConstraint`.
- NFR-INT-04: The type-to-instance constraint on `LigneDecharge` (instance required ↔ bien_inventaire) shall be enforced at both the application (`clean()`) and database (`CheckConstraint`) levels.
- NFR-INT-05: `LigneDecharge.id_ressource` and `LotArticle.id_ressource` use `CASCADE` and `PROTECT` respectively to prevent silent history deletion.

### 14.4 Scalability

- NFR-SCA-01: The Celery worker supports named queues (`ocr`, `pdf`, `alerts`); each queue can be scaled independently by adding worker replicas.
- NFR-SCA-02: The database schema includes composite indexes on the highest-traffic query paths: `(statut, date_demande)`, `(id_service, statut)`, `(destinataire, lu, created_at)`, `(id_ressource, date_mouvement)`.
- NFR-SCA-03: Soft-delete models use `ActiveManager` to hide inactive records from all default queries without table-level filtering overhead.

### 14.5 Maintainability

- NFR-MNT-01: All models follow a consistent `id_{model_name}` primary key naming convention.
- NFR-MNT-02: Abstract base models (`TimestampedModel`, `SoftDeleteModel`) enforce consistent auditing fields without code duplication.
- NFR-MNT-03: Business logic that transitions model state shall live in signals or model methods, not in views.
- NFR-MNT-04: Every migration shall be deterministic and self-contained (no imports of current app code that may change).

### 14.6 Availability

- NFR-AVL-01: All five backend containers use `restart: unless-stopped`, ensuring automatic restart after crashes.
- NFR-AVL-02: The PostgreSQL container includes a `healthcheck` that blocks dependent containers from starting until the DB is ready.
- NFR-AVL-03: Media files (uploaded documents, generated PDFs) are stored in a named Docker volume (`media_data`) shared between `backend` and `celery_worker`, surviving container restarts.

---

## 15. Development Environment & Tooling

### 15.1 Local Setup

- **OS:** Windows 10 Pro
- **IDE:** Visual Studio Code
- **AI assistance:** GitHub Copilot Chat
- **Shell:** PowerShell (primary) and Git Bash (for POSIX scripts)
- **Python env:** `.venv` virtual environment in `backend/`
- **Node:** managed via npm in `frontend/`

### 15.2 Running the Stack

```bash
# Start all services
docker-compose up -d

# Run only DB + backend locally (no Docker for backend dev)
docker-compose up -d db redis
cd backend && .venv/Scripts/activate
python manage.py migrate
python manage.py runserver

# Frontend
cd frontend && npm run dev   # uses node ./node_modules/vite/bin/vite.js
```

### 15.3 Known Windows-Specific Issues

| Issue | Root Cause | Resolution |
|---|---|---|
| `npx vite` fails with "not found" | npm `.bin/` symlinks broken on Windows NTFS | Use `node ./node_modules/vite/bin/vite.js` directly in `package.json` scripts |
| `npm install` very slow | NTFS file system overhead with large `node_modules` | Run inside WSL2 or use `--prefer-offline` after first install |
| Celery worker fails on Windows | Celery multiprocessing uses `fork` by default; Windows does not support `fork` | Set `FORKED_BY_MULTIPROCESSING=1` env var or use `celery -A config worker --pool=solo` for dev |
| Django's `makemigrations` hangs on rename prompts | Interactive `MigrationQuestioner` stdin requires y/n input | Write migrations manually; do not rely on `--no-input` for rename detection |
| Docker bind-mount hot reload latency | NTFS → Linux FS translation over Docker Desktop WSL2 backend | Accept ~1s latency or use `docker-compose.dev.yml` with polling mode (`CHOKIDAR_USEPOLLING=true`) |

### 15.4 Development Workflow

The system was developed incrementally using a structured 40-prompt workflow (P-00 to P-40) with GitHub Copilot Chat. Each prompt covered a specific feature area:

- **P-00 to P-05:** Project scaffolding, Docker Compose, Django settings, React + Vite setup
- **P-06 to P-12:** User management, RBAC, JWT authentication
- **P-13 to P-18:** Resource catalog, stock models, InstanceRessource
- **P-19 to P-24:** Procurement models, MarcheBC, MarcheEtape, import pipeline
- **P-25 to P-29:** Demand workflow, décharge generation
- **P-30 to P-33:** Returns, alerts, notification system
- **P-34 to P-37:** Reporting, dashboard, statistics endpoints
- **P-38 to P-40:** Frontend polish, deployment hardening, performance tuning

### 15.5 Environment Variables (`.env`)

```
SECRET_KEY=<django-secret>
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
POSTGRES_DB=fdm
POSTGRES_USER=postgres
POSTGRES_PASSWORD=<password>
DATABASE_URL=postgres://postgres:<password>@db:5432/fdm
REDIS_URL=redis://redis:6379/0
CELERY_BROKER_URL=redis://redis:6379/0
CELERY_RESULT_BACKEND=django-db
VITE_API_BASE_URL=http://localhost:8000
```

---

## 16. Complete Database Schema Reference

### 16.1 Schema Footprint

- **30 concrete models** across 7 feature apps
- **2 abstract base models** (TimestampedModel, SoftDeleteModel)
- **1 custom auth user model** (Utilisateur extends AbstractBaseUser + PermissionsMixin)
- **6 soft-delete models** (Ressource, Categorie, SousCategorie, Service, Beneficiaire, MarcheBC)
- **Polymorphic FK (GenericForeignKey)** used in: MouvementStock (source), Notification (objet), JournalAudit (objet)

### 16.2 Tables by Module

| Module | Tables |
|---|---|
| `users` | Role, Permission, RolePermission, Etablissement, Batiment, Service, Beneficiaire, Utilisateur, Fournisseur |
| `resources` | TypeArticle, Categorie, SousCategorie, Ressource, Stock, InstanceRessource, MouvementStock |
| `procurement` | MarcheBC, MarcheEtape, ImportExcelBC, StagingItem, LotArticle |
| `requests` | Demande, LigneDemande |
| `decharge` | Decharge, LigneDecharge, SignatureDecharge |
| `returns` | RetourMateriel |
| `alerts` | AlerteDelai, Notification, JournalAudit |

---

### MODEL: TimestampedModel *(abstract)*

| Field | Type | Constraints |
|---|---|---|
| `created_at` | DateTimeField | auto_now_add=True |
| `updated_at` | DateTimeField | auto_now=True |

---

### MODEL: SoftDeleteModel *(abstract, extends TimestampedModel)*

| Field | Type | Constraints |
|---|---|---|
| `actif` | BooleanField | default=True, db_index |
| `deleted_at` | DateTimeField | null, blank |
| `deleted_by` | FK → Utilisateur | SET_NULL, null, blank, related_name='+' |

Managers: `objects` = ActiveManager (filters actif=True); `all_objects` = AllObjectsManager

---

### MODEL: Role

**Business purpose:** Defines the four application roles; drives all runtime authorization checks.

| Field | Type | Constraints |
|---|---|---|
| `id_role` | AutoField | PK |
| `nom_role` | CharField(100) | unique, choices: service_financiere / gestionnaire_magasin / chef_service / admin |
| `description` | TextField | blank |

Relationships: Role 1→N Utilisateur · Role 1→N RolePermission

---

### MODEL: Permission

**Business purpose:** Fine-grained module/action capability descriptor; not yet wired to runtime checks.

| Field | Type | Constraints |
|---|---|---|
| `id_permission` | AutoField | PK |
| `module` | CharField(100) | required |
| `action` | CharField(100) | required |
| `description` | TextField | blank |

Constraints: `unique_together = (module, action)`

---

### MODEL: RolePermission

**Business purpose:** Many-to-many grant table between Role and Permission.

| Field | Type | Constraints |
|---|---|---|
| `id` | AutoField | PK (default) |
| `id_role` | FK → Role | CASCADE |
| `id_permission` | FK → Permission | CASCADE |
| `accorde` | BooleanField | default=True |

Constraints: `unique_together = (id_role, id_permission)`

---

### MODEL: Etablissement

**Business purpose:** Top-level physical institution / campus site.

| Field | Type | Constraints |
|---|---|---|
| `id_etablissement` | AutoField | PK |
| `nom` | CharField(200) | unique |

Relationships: Etablissement 1→N Batiment · Etablissement 1→N InstanceRessource (id_lieu_affectation)

---

### MODEL: Batiment

**Business purpose:** Physical building within an establishment.

| Field | Type | Constraints |
|---|---|---|
| `id_batiment` | AutoField | PK |
| `nom` | CharField(200) | required |
| `id_etablissement` | FK → Etablissement | CASCADE, related_name='batiments' |

Constraints: `unique_together = (nom, id_etablissement)`

---

### MODEL: Service *(SoftDeleteModel)*

**Business purpose:** Operational department / service scope; the organizational unit for demands and inventory assignment.

| Field | Type | Constraints |
|---|---|---|
| `id_service` | AutoField | PK |
| `nom_service` | CharField(200) | required |
| `type_service` | CharField(100) | choices: administratif / chu / decanat / pharmacie / dentaire / labo / association |
| `description` | TextField | blank |
| `lettre_nomination_chef` | FileField | upload_to='services/nominations/', blank, null |
| `id_batiment` | FK → Batiment | SET_NULL, null, blank, related_name='services' |
| + SoftDeleteModel fields | | |

Relationships: Service N→1 Batiment · Service 1→N Beneficiaire · Service 1→N Utilisateur · Service 1→N Demande

---

### MODEL: Beneficiaire *(SoftDeleteModel)*

**Business purpose:** Named end recipient of delivered goods within a service.

| Field | Type | Constraints |
|---|---|---|
| `id_beneficiaire` | AutoField | PK |
| `nom` | CharField(200) | required |
| `role_type` | CharField(30) | choices: chef_service / fonctionnaire / secretariat / salle_de_cours / prof / personnel |
| `id_service` | FK → Service | CASCADE, related_name='beneficiaires' |
| + SoftDeleteModel fields | | |

Relationships: Beneficiaire N→1 Service · Beneficiaire 1→N Demande · Beneficiaire 1→N InstanceRessource

---

### MODEL: Utilisateur

**Business purpose:** Custom authentication user with role/service scoping and computed permission properties.

| Field | Type | Constraints |
|---|---|---|
| `id_utilisateur` | AutoField | PK |
| `nom_complet` | CharField(200) | required |
| `email` | EmailField | unique |
| `actif` | BooleanField | default=True |
| `is_staff` | BooleanField | default=False |
| `titre_poste` | CharField(100) | blank |
| `date_creation` | DateTimeField | auto_now_add |
| `id_role` | FK → Role | SET_NULL, null, blank |
| `id_service` | FK → Service | SET_NULL, null, blank |

Computed properties: `is_active`, `is_gestionnaire`, `is_chef_service`, `is_financiere`, `is_admin`  
Auth: `USERNAME_FIELD = 'email'`; extends `AbstractBaseUser` + `PermissionsMixin`

Relationships: Utilisateur N→1 Role · Utilisateur N→1 Service · Utilisateur 1→1 Fournisseur (optional)

---

### MODEL: Fournisseur

**Business purpose:** Supplier master record; managed by admins and linked to marchés via `MarcheBC.id_fournisseur`.

| Field | Type | Constraints |
|---|---|---|
| `id_fournisseur` | AutoField | PK |
| `nom_societe` | CharField(255) | required |
| `nom_responsable` | CharField(200) | required |
| `email` | EmailField | not unique |
| `telephone` | CharField(20) | blank |
| `adresse` | TextField | blank |
| `evaluation` | DecimalField(3,2) | null, blank |
| `id_utilisateur` | OneToOneField → Utilisateur | SET_NULL, null, blank, related_name='fournisseur_profile' |

---

### MODEL: TypeArticle

**Business purpose:** High-level article kind — the fundamental binary split of the catalog.

| Field | Type | Constraints |
|---|---|---|
| `id_type_article` | AutoField | PK |
| `nom_categorie` | CharField(200) | choices: consommable / bien_inventaire |
| `description` | TextField | blank |
| `actif` | BooleanField | default=True |

Relationships: TypeArticle 1→N Categorie · TypeArticle 1→N Ressource · TypeArticle 1→N StagingItem (id_type_suggeree)

---

### MODEL: Categorie *(SoftDeleteModel)*

**Business purpose:** Mid-level resource classification under a TypeArticle.

| Field | Type | Constraints |
|---|---|---|
| `id_categorie` | AutoField | PK |
| `nom_categorie` | CharField(200) | required |
| `description` | TextField | blank |
| `id_type` | FK → TypeArticle | CASCADE |
| + SoftDeleteModel fields | | |

Relationships: Categorie N→1 TypeArticle · Categorie 1→N SousCategorie · Categorie 1→N Ressource

---

### MODEL: SousCategorie *(SoftDeleteModel)*

**Business purpose:** Fine-grained classification level under a Catégorie.

| Field | Type | Constraints |
|---|---|---|
| `id_sous_categorie` | AutoField | PK |
| `nom_sous_categorie` | CharField(200) | required |
| `description` | TextField | blank |
| `id_categorie` | FK → Categorie | CASCADE |
| + SoftDeleteModel fields | | |

Relationships: SousCategorie N→1 Categorie · SousCategorie 1→N Ressource · SousCategorie 1→N StagingItem

---

### MODEL: Ressource *(SoftDeleteModel)*

**Business purpose:** Core catalog item definition — the "model" of a physical item or consumable product.

| Field | Type | Constraints |
|---|---|---|
| `id_ressource` | AutoField | PK |
| `designation` | CharField(255) | required |
| `marque` | CharField(100) | blank, default='' |
| `description` | TextField | blank |
| `unite_mesure` | CharField(20) | choices: unite/kg/litre/boite/ramette/autre, default='unite' |
| `id_type` | FK → TypeArticle | CASCADE |
| `id_categorie` | FK → Categorie | SET_NULL, null, blank |
| `id_sous_categorie` | FK → SousCategorie | SET_NULL, null, blank |
| + SoftDeleteModel fields | | |

Indexes: `(id_type, actif)` → ressource_id_type_actif_idx · `(id_categorie, id_sous_categorie)` → ressource_id_cat_id_scat_idx

Computed properties: `is_consommable`, `is_bien_inventaire`, `est_en_alerte`

---

### MODEL: Stock *(TimestampedModel)*

**Business purpose:** Aggregate quantity ledger for consumable resources.

| Field | Type | Constraints |
|---|---|---|
| `id_stock` | AutoField | PK |
| `id_ressource` | OneToOneField → Ressource | CASCADE |
| `quantite_disponible` | IntegerField | default=0 |
| `quantite_reservee` | IntegerField | default=0 |
| `seuil_alerte` | IntegerField | null, blank, default=None |
| + TimestampedModel fields | | |

DB Constraints: `quantite_disponible >= 0` · `quantite_reservee <= quantite_disponible`  
Application constraint (clean): Cannot create Stock for a bien_inventaire resource.  
Computed: `quantite_reelle = quantite_disponible - quantite_reservee`, `est_en_alerte`

---

### MODEL: InstanceRessource *(TimestampedModel)*

**Business purpose:** Per-unit tracking record for each physical inventory asset.

| Field | Type | Constraints |
|---|---|---|
| `id_instance` | AutoField | PK |
| `numero_inventaire` | CharField(50) | unique, blank (auto-generated INV-YYYY-XXXX) |
| `date_acquisition` | DateField | null, blank |
| `valeur_acquisition` | DecimalField(10,2) | null, blank |
| `statut` | CharField(50) | choices: en_stock/en_service/en_maintenance/debarras, default='en_stock', db_index |
| `etat` | CharField(50) | choices: neuf/bon_etat/endommage/hors_service/retourne, default='neuf', db_index |
| `date_derniere_affectation` | DateField | null, blank |
| `observation` | TextField | blank |
| `type_affectation` | CharField(30) | choices: nouvelle_affectation/reaffectation, blank, default='' |
| `id_ressource` | FK → Ressource | CASCADE |
| `id_lieu_affectation` | FK → Etablissement | SET_NULL, null, blank, related_name='instances_affectees' |
| `id_service_actuel` | FK → Service | SET_NULL, null, blank |
| `id_destinataire` | FK → Beneficiaire | SET_NULL, null, blank |
| `id_lot` | FK → LotArticle | SET_NULL, null, blank, related_name='instances' |
| + TimestampedModel fields | | |

Indexes: `(statut, id_ressource)` → instres_statut_res_idx · `(id_service_actuel, statut)` → instres_svc_statut_idx

---

### MODEL: MouvementStock

**Business purpose:** Immutable stock movement ledger entry for audit and quantity reconstruction.

| Field | Type | Constraints |
|---|---|---|
| `id_mouvement` | AutoField | PK |
| `type_mouvement` | CharField(50) | choices: entree/sortie/retour/transfert/rebut |
| `quantite` | PositiveIntegerField | required |
| `date_mouvement` | DateTimeField | auto_now_add |
| `observation` | TextField | blank |
| `content_type` | FK → ContentType | SET_NULL, null, blank |
| `object_id` | PositiveIntegerField | null, blank |
| `source` | GenericForeignKey(content_type, object_id) | — |
| `id_ressource` | FK → Ressource | CASCADE |
| `id_instance_ressource` | FK → InstanceRessource | SET_NULL, null, blank |
| `id_utilisateur` | FK → Utilisateur | SET_NULL, null, blank |

Indexes: `(id_ressource, date_mouvement)` → mouvementstock_res_date_idx · `(content_type, object_id)` → mouvementstock_ct_objid_idx

---

### MODEL: MarcheBC *(SoftDeleteModel)*

**Business purpose:** Master procurement document representing a public contract, purchase order, or donation.

| Field | Type | Constraints |
|---|---|---|
| `id_marche` | AutoField | PK |
| `reference` | CharField(100) | unique |
| `type_acquisition` | CharField(20) | choices: marche/bon_commande/donation |
| `source` | CharField(10) | choices: manuel/import, default='manuel', db_index |
| `date_creation` | DateField | auto_now_add |
| `date_attribution` | DateField | null, blank |
| `marque` | CharField(255) | blank, default='' |
| `comite_conformite` | TextField | blank, default='' |
| `delai_reception_jours` | IntegerField | null, blank |
| `date_livraison_prevue` | DateField | null, blank |
| `statut` | CharField(30) | choices: en_attente_livraison/receptionne_et_stocke/refuse, default='en_attente_livraison', db_index |
| `motif_rejet` | TextField | blank, default='' |
| `date_rejet` | DateField | null, blank |
| `id_rejete_par` | FK → Utilisateur | SET_NULL, null, blank, related_name='marches_rejetes' |
| `fichier_cps` | FileField | upload_to='marches/cps/', blank, null |
| `type_donateur` / `nom_donateur` / `organisme_donateur` / `contact_donateur` | CharField | blank, default='' |
| `id_fournisseur` | FK → Fournisseur | SET_NULL, null, blank |
| `id_cree_par` | FK → Utilisateur | SET_NULL, null, blank |
| + SoftDeleteModel fields | | |

Save logic: `date_livraison_prevue` is auto-calculated from `date_attribution + delai_reception_jours` only when those fields actually change (update_fields detection + old-vs-new DB comparison). Default etapes are bootstrapped on creation via `MarcheEtape.create_default_etapes()`.

---

### MODEL: MarcheEtape

**Business purpose:** Ordered workflow step tracking the procurement process from creation to payment.

| Field | Type | Constraints |
|---|---|---|
| `id_etape` | AutoField | PK |
| `ordre` | IntegerField | MinValue(1), MaxValue(10) |
| `nom_etape` | CharField(30) | choices: marche_cree / contrat_signe / en_attente_livraison / livraison_en_cours / receptionne_magasin / controle_qualite / bl_valide / stocker_au_magasin / paiement_en_cours / paiement_effectue |
| `statut` | CharField(20) | choices: en_attente/en_cours/complete/bloque, default='en_attente' |
| `date_debut` | DateTimeField | null, blank |
| `date_fin` | DateTimeField | null, blank |
| `commentaire` | TextField | blank |
| `id_marche` | FK → MarcheBC | CASCADE, related_name='etapes' |
| `id_modifie_par` | FK → Utilisateur | SET_NULL, null, blank |

Default ordering: `[ordre]`  
Bootstrap: Steps 1–7 are created automatically when a MarcheBC is saved for the first time.

---

### MODEL: ImportExcelBC

**Business purpose:** Tracks the state of a procurement document import session and links to its extracted staging items.

| Field | Type | Constraints |
|---|---|---|
| `id_import` | AutoField | PK |
| `fichier_excel_original` | FileField | upload_to='marches/uploads/', required |
| `titre_fichier` | CharField(255) | blank, default='' |
| `date_import` | DateTimeField | auto_now_add |
| `reference_document` | CharField(150) | blank, default='' |
| `fournisseur_denomination` / `_telephone` / `_email` / `_adresse` | CharField / EmailField / TextField | blank, default='' |
| `delai_execution` | CharField(255) | blank, default='' |
| `statut_import` | CharField(20) | choices: en_attente/brouillon/en_revision/valide/non_conforme/autre/rejete, default='brouillon', db_index |
| `file_type` | CharField(10) | choices: xlsx/pdf, default='xlsx' |
| `source_type` | CharField(20) | choices: bc/marche/donation, required |
| `observations` | TextField | blank |
| `id_marche` | OneToOneField → MarcheBC | CASCADE, related_name='import_excel' |
| `id_importe_par` | FK → Utilisateur | SET_NULL, null, blank |

Relationships: ImportExcelBC N→1 MarcheBC (1:1) · ImportExcelBC 1→N StagingItem

---

### MODEL: StagingItem

**Business purpose:** Quarantine row for a single extracted procurement document line awaiting gestionnaire review.

| Field | Type | Constraints |
|---|---|---|
| `id_staging` | AutoField | PK |
| `designation_brute` | CharField(500) | required |
| `description` | TextField | blank, default='' |
| `designation_normalisee` | CharField(255) | blank |
| `quantite` | IntegerField | default=0 |
| `type_detecte` | CharField(20) | choices: ''/consommable/bien_inventaire, blank |
| `statut` | CharField(20) | choices: en_attente/approuve/rejete/modifie, default='en_attente', db_index |
| `correction_gestionnaire` | TextField | blank |
| `motif_rejet` / `commentaire_rejet` | CharField(255) / TextField | blank, default='' |
| `prix_unitaire_ht` / `prix_total_ht` | DecimalField(12,2) | null, blank |
| `unite` | CharField(20) | blank, default='U' |
| `id_import` | FK → ImportExcelBC | CASCADE, related_name='staging_items' |
| `id_type_suggeree` | FK → TypeArticle | SET_NULL, null, blank |
| `id_sous_categorie_suggeree` | FK → SousCategorie | SET_NULL, null, blank, related_name='staging_items' |
| `id_ressource_liee` | FK → Ressource | SET_NULL, null, blank |

---

### MODEL: LotArticle

**Business purpose:** A committed, received quantity line per procurement document; the bridge between a procurement document and the resource catalog.

| Field | Type | Constraints |
|---|---|---|
| `id_lot` | AutoField | PK |
| `numero_lot` | IntegerField | required |
| `designation` | CharField(255) | required |
| `quantite_commandee` | IntegerField | required |
| `quantite_recue` | IntegerField | default=0 |
| `observation` | TextField | blank |
| `id_marche` | FK → MarcheBC | CASCADE, related_name='lots' |
| `id_ressource` | FK → Ressource | PROTECT |

Constraints: `unique_together = (id_marche, numero_lot)`  
Note: `PROTECT` on `id_ressource` prevents deleting a resource that has been ordered — historical traceability is preserved.

---

### MODEL: Demande *(TimestampedModel)*

**Business purpose:** Resource demand submitted by a chef de service on behalf of their department.

| Field | Type | Constraints |
|---|---|---|
| `id_demande` | AutoField | PK |
| `numero` | CharField(30) | unique, null, blank (auto-generated DEM-YYYY-XXXX) |
| `date_demande` | DateTimeField | auto_now_add, db_index |
| `urgence` | CharField(10) | choices: normal/moyen/urgent, default='normal' |
| `statut` | CharField(30) | choices: en_cours/traite/en_instance/refuse, default='en_cours', db_index |
| `type_demandeur` | CharField(30) | default='chef_service' |
| `justification` | TextField | blank |
| `date_validation` | DateTimeField | null, blank |
| `commentaire_validation` | TextField | blank |
| `motif_refus` | TextField | blank |
| `id_chef_demandeur` | FK → Utilisateur | PROTECT, related_name='demandes_soumises' |
| `id_service` | FK → Service | CASCADE |
| `id_beneficiaire` | FK → Beneficiaire | SET_NULL, null, blank, related_name='demandes' |
| `id_valide_par` | FK → Utilisateur | SET_NULL, null, blank, related_name='demandes_validees' |
| + TimestampedModel fields | | |

Indexes: `(statut, date_demande)` → demande_statut_date_idx · `(id_service, statut)` → demande_service_statut_idx  
Note: `PROTECT` on `id_chef_demandeur` prevents deleting a user who has submitted demands.

---

### MODEL: LigneDemande *(TimestampedModel)*

**Business purpose:** Individual item line within a demand.

| Field | Type | Constraints |
|---|---|---|
| `id_ligne` | AutoField | PK |
| `quantite_demandee` | IntegerField | required |
| `quantite_accordee` | IntegerField | default=0 |
| `quantite_livree` | IntegerField | default=0 |
| `observation` | TextField | blank |
| `id_demande` | FK → Demande | CASCADE, related_name='lignes' |
| `id_ressource` | FK → Ressource | PROTECT |
| + TimestampedModel fields | | |

Note: `PROTECT` on `id_ressource` prevents deleting a resource that has active demand lines.

---

### MODEL: Decharge *(TimestampedModel)*

**Business purpose:** Official delivery receipt document generated from an approved demand.

| Field | Type | Constraints |
|---|---|---|
| `id_decharge` | AutoField | PK |
| `numero_decharge` | CharField(50) | unique (auto-generated DCH-YYYY-XXXX) |
| `statut` | CharField(30) | choices: generee/en_attente_signature/signee/livree, default='generee', db_index |
| `date_generation` | DateTimeField | auto_now_add |
| `date_livraison` | DateField | null, blank |
| `fichier_pdf` | FileField | upload_to='decharges/pdf/', null, blank |
| `observation` | TextField | blank |
| `id_demande` | OneToOneField → Demande | CASCADE, related_name='decharge' |
| `id_genere_par` | FK → Utilisateur | SET_NULL, null, blank, related_name='decharges_generees' |
| `id_livre_a` | FK → Utilisateur | SET_NULL, null, blank, related_name='decharges_livrees' |
| + TimestampedModel fields | | |

Computed: `statut_signature` (reads from related SignatureDecharge)

---

### MODEL: LigneDecharge *(TimestampedModel)*

**Business purpose:** Individual delivery line within a décharge; enforces the consumable vs. instance type rule.

| Field | Type | Constraints |
|---|---|---|
| `id_ligne_decharge` | AutoField | PK |
| `quantite` | IntegerField | required |
| `type_ligne` | CharField(20) | choices: bien_inventaire/consommable |
| `observation` | TextField | blank |
| `id_decharge` | FK → Decharge | CASCADE, related_name='lignes' |
| `id_ressource` | FK → Ressource | CASCADE |
| `id_instance_ressource` | FK → InstanceRessource | SET_NULL, null, blank |
| + TimestampedModel fields | | |

DB Constraint: `(type_ligne='bien_inventaire' AND id_instance_ressource IS NOT NULL) OR (type_ligne='consommable' AND id_instance_ressource IS NULL)` → decharge_instance_required_by_type

---

### MODEL: SignatureDecharge *(TimestampedModel)*

**Business purpose:** Records the chef de service's signature on a décharge, triggering the stock decrement.

| Field | Type | Constraints |
|---|---|---|
| `id_signature` | AutoField | PK |
| `date_signature` | DateTimeField | null, blank |
| `statut` | CharField(20) | choices: non_signe/signe, default='non_signe' |
| `date_validation_systeme` | DateTimeField | null, blank |
| `id_decharge` | OneToOneField → Decharge | CASCADE, related_name='signature' |
| `id_chef_service` | FK → Utilisateur | SET_NULL, null, blank, related_name='signatures_soumises' |
| `id_valide_par` | FK → Utilisateur | SET_NULL, null, blank, related_name='signatures_validees' |
| + TimestampedModel fields | | |

Signal: `post_save` → when `statut=signe`, transitions `Decharge.statut → signee` and decrements stock.

---

### MODEL: RetourMateriel *(TimestampedModel)*

**Business purpose:** Records the return of a previously delivered material item and tracks the processing decision.

| Field | Type | Constraints |
|---|---|---|
| `id_retour` | AutoField | PK |
| `date_retour` | DateField | auto_now_add |
| `motif_retour` | CharField(20) | choices: panne/inutilise/endommage/autre |
| `statut` | CharField(20) | choices: en_attente/receptionne, default='en_attente', db_index |
| `date_reception` | DateTimeField | null, blank |
| `decision` | CharField(20) | choices: ''/hors_service/en_stock/repare/debarras/reaffecte, blank, default='' |
| `justification_decision` | TextField | blank |
| `observation` | TextField | blank |
| `id_ressource` | FK → Ressource | CASCADE |
| `id_instance_ressource` | FK → InstanceRessource | SET_NULL, null, blank |
| `id_retourne_par` | FK → Utilisateur | SET_NULL, null, blank, related_name='retours_soumis' |
| `id_traite_par` | FK → Utilisateur | SET_NULL, null, blank, related_name='retours_traites' |
| `id_ligne_decharge_origine` | FK → LigneDecharge | SET_NULL, null, blank, related_name='retours' |
| + TimestampedModel fields | | |

---

### MODEL: AlerteDelai

**Business purpose:** Deadline and penalty alert attached to a procurement document.

| Field | Type | Constraints |
|---|---|---|
| `id_alerte` | AutoField | PK |
| `date_echeance` | DateField | required |
| `niveau_alerte` | CharField(20) | choices: info/warning/critique |
| `date_alerte` | DateTimeField | auto_now_add |
| `penalite_applicable` | BooleanField | default=False |
| `acquitte` | BooleanField | default=False |
| `id_marche` | FK → MarcheBC | CASCADE, related_name='alertes' |

Computed: `jours_restants = (date_echeance - today).days`

---

### MODEL: Notification

**Business purpose:** In-app user notification channel with polymorphic target linking.

| Field | Type | Constraints |
|---|---|---|
| `id_notification` | AutoField | PK |
| `destinataire` | FK → Utilisateur | CASCADE, related_name='notifications' |
| `type` | CharField(30) | choices: NotificationType enum, default='alerte_stock', db_index |
| `niveau` | CharField(20) | choices: info/success/warning/danger, default='info' |
| `message` | CharField(500) | required |
| `lien` | CharField(500) | blank, null |
| `lu` | BooleanField | default=False, db_index |
| `created_at` | DateTimeField | auto_now_add, db_index |
| `content_type` | FK → ContentType | SET_NULL, null, blank |
| `objet_id` | IntegerField | null, blank |
| `objet` | GenericForeignKey(content_type, objet_id) | — |

Indexes: `(destinataire, lu, created_at)` → notif_dest_lu_created_idx  
Default ordering: `['-created_at']`

---

### MODEL: JournalAudit

**Business purpose:** Append-only audit trail for all write operations; polymorphic target reference; JSON-structured diffs.

| Field | Type | Constraints |
|---|---|---|
| `id_log` | AutoField | PK |
| `type_action` | CharField(100) | e.g. "POST /api/requests/demandes/" |
| `content_type` | FK → ContentType | SET_NULL, null, blank |
| `id_enregistrement_cible` | PositiveIntegerField | null, blank |
| `objet` | GenericForeignKey(content_type, id_enregistrement_cible) | — |
| `ancienne_valeur` | JSONField | null, blank |
| `nouvelle_valeur` | JSONField | null, blank |
| `date_action` | DateTimeField | auto_now_add |
| `adresse_ip` | GenericIPAddressField | null, blank |
| `user_agent` | CharField(500) | blank |
| `id_utilisateur` | FK → Utilisateur | SET_NULL, null, blank |

Indexes: `(content_type, id_enregistrement_cible)` → journal_ct_objid_idx · `(id_utilisateur, date_action)` → journal_user_date_idx

---

### 16.3 Complete Relationship Map

```
══════════════════════════════════════════════════════════════════════
  USERS
══════════════════════════════════════════════════════════════════════

  Etablissement  ──1:N──►  Batiment  ──1:N──►  Service  ──1:N──►  Beneficiaire
                                                   │
                                                   └──1:N──►  Utilisateur
  Role  ──1:N──►  Utilisateur  ──1:1──►  Fournisseur (optional)
  Role  ──1:N──►  RolePermission  ◄──N:1──  Permission

══════════════════════════════════════════════════════════════════════
  RESOURCES
══════════════════════════════════════════════════════════════════════

  TypeArticle  ──1:N──►  Categorie  ──1:N──►  SousCategorie
       │                     │                      │
       │                     └──────────────────────┤
       └──────────────────────────────────────────► Ressource  ──1:1──►  Stock
                                                       │
                                                       └──1:N──►  InstanceRessource
                                                       └──1:N──►  MouvementStock

  InstanceRessource ──N:1──► Etablissement (lieu_affectation)
  InstanceRessource ──N:1──► Service (service_actuel)
  InstanceRessource ──N:1──► Beneficiaire (destinataire)
  InstanceRessource ──N:1──► LotArticle (procurement origin)

══════════════════════════════════════════════════════════════════════
  PROCUREMENT
══════════════════════════════════════════════════════════════════════

  MarcheBC  ──1:1──►  ImportExcelBC  ──1:N──►  StagingItem
  MarcheBC  ──1:N──►  MarcheEtape
  MarcheBC  ──1:N──►  LotArticle  ──N:1──►  Ressource
  MarcheBC  ──1:N──►  AlerteDelai
  MarcheBC  ──N:1──►  Fournisseur
  StagingItem  ──N:1──►  TypeArticle (suggested)
  StagingItem  ──N:1──►  SousCategorie (suggested)
  StagingItem  ──N:1──►  Ressource (linked, optional)

══════════════════════════════════════════════════════════════════════
  REQUESTS → DECHARGE
══════════════════════════════════════════════════════════════════════

  Demande  ──1:N──►  LigneDemande  ──N:1──►  Ressource
  Demande  ──1:1──►  Decharge  ──1:N──►  LigneDecharge
  Decharge  ──1:1──►  SignatureDecharge
  LigneDecharge  ──N:1──►  Ressource
  LigneDecharge  ──N:1──►  InstanceRessource (bien_inventaire only)

══════════════════════════════════════════════════════════════════════
  RETURNS
══════════════════════════════════════════════════════════════════════

  RetourMateriel  ──N:1──►  Ressource
  RetourMateriel  ──N:1──►  InstanceRessource (optional)
  RetourMateriel  ──N:1──►  LigneDecharge (origin traceability)

══════════════════════════════════════════════════════════════════════
  ALERTS / AUDIT
══════════════════════════════════════════════════════════════════════

  Utilisateur  ──1:N──►  Notification  ──N:1──►  ContentType  (polymorphic target)
  Utilisateur  ──1:N──►  JournalAudit  ──N:1──►  ContentType  (polymorphic target)
```

---

## 17. Architecture Analysis & Recommendations

### 17.1 Detected Issues

| # | Issue | Severity | Location |
|---|---|---|---|
| 1 | `SoftDeleteModel.delete()` is not overridden — `deleted_at` and `deleted_by` are never populated automatically | Medium | `core/models.py` |
| 2 | `RolePermission` table is not wired to runtime authorization — role checks are done by name string comparison | Medium | `users/views.py`, permission classes |
| 3 | `Fournisseur.email` is not unique — duplicates can be created; supplier matching by email is unreliable | Medium | `users/models.py` |
| 4 | `Service.nom_service` is not unique — duplicate service names are possible within the same building | Low | `users/models.py` |
| 5 | `MarcheBC` mixes procurement, rejection, and donation metadata in one wide table | Low | `procurement/models.py` |
| 6 | `ImportExcelBC` duplicates supplier contact fields that may already exist on `Fournisseur` | Low | `procurement/models.py` |
| 7 | `MarcheEtape` defines steps 8–10 in choices but the default bootstrap only creates steps 1–7 | Low | `procurement/models.py` |
| 8 | `Demande.type_demandeur` is free text (not a FK or enum tied to `Role`) | Low | `requests/models.py` |
| 9 | `TypeArticle.actif` is a standalone flag — not subject to SoftDeleteModel's manager filtering | Low | `resources/models.py` |
| 10 | Common lookup fields `Service.nom_service` and `Fournisseur.email` have no index | Low | `users/models.py` |
| 11 | `AuditMiddleware` is implemented in `core/audit_middleware.py` but is **not registered** in the `MIDDLEWARE` list in any settings file — audit logging is currently inactive | High | `config/settings/base.py` |

### 17.2 Confirmed Non-Issues

The following were present in earlier revisions but are now resolved:

- `Notification` and `JournalAudit` use proper `ContentType`-backed polymorphic links (not raw `table_cible` strings).
- `Demande.numero` and `Decharge.numero_decharge` use race-safe sequential generation.
- `RetourMateriel` has `id_ligne_decharge_origine` for full return traceability.
- `MarcheBC.save()` only recalculates `date_livraison_prevue` when trigger fields actually change.
- Index names are ≤30 characters (Django's system check limit).
- `Ressource.unite_mesure` is constrained to a fixed choice set rather than free text.
- `Decharge.statut` is model-managed via signals — no manual status logic in views.

### 17.3 Performance Recommendations

1. **Add `select_related` / `prefetch_related`** on the most-loaded list endpoints: `GET /api/resources/instances/` (currently returns 154 KB+) should prefetch `id_ressource`, `id_service_actuel`, `id_destinataire` rather than triggering N+1 ORM hits.
2. **Paginate large querysets.** `GET /api/resources/instances/` returns all 150 KB+ in one response. Add DRF pagination (e.g. `PageNumberPagination` with `page_size=50`).
3. **Index `Fournisseur.email`** and **`Service.nom_service`** if those fields appear in WHERE clauses in views.
4. **Cache dashboard summary** in Redis for a short TTL (30–60 seconds) to avoid repeated aggregation queries on every page load.

### 17.4 Scalability Recommendations

1. **Separate Celery queues** (`ocr`, `pdf`, `alerts`) are already in place. Add worker replica scaling in `docker-compose.yml` with `deploy.replicas` if PDF generation throughput becomes a bottleneck.
2. **Add a connection pooler** (PgBouncer) between Django and PostgreSQL before deploying to production with concurrent users — psycopg2 opens a new connection per request by default.
3. **Consider a CDN / object storage** (e.g., MinIO in Docker) for `media_data` files as the volume grows with generated PDFs and uploaded procurement documents.

### 17.5 Maintainability Recommendations

1. **Override `SoftDeleteModel.delete()`** to set `actif=False`, `deleted_at=now()`, and `deleted_by=requesting_user`. Currently soft-delete metadata fields are never written.
2. **Wire `RolePermission` into the permission layer** (or remove it). The current state — storing a permission matrix that is never enforced — is misleading.
3. **Add `unique=True` to `Service.nom_service`** or a compound unique on `(nom_service, id_batiment)` to prevent operational confusion from duplicate service names.
4. **Make `Fournisseur.email` unique.** Supplier matching by email (used in the import pipeline) relies on uniqueness.
5. **Convert `MarcheBC` donation fields** to a `MarcheDonation` 1:1 subtype table if donation volume grows; keeps the core MarcheBC table leaner.
6. **Add `TimestampedModel` to `MarcheEtape`** — step timestamps (`date_debut`, `date_fin`) already exist, but `created_at`/`updated_at` consistency is missing.

### 17.6 Refactoring Priorities

| Priority | Action |
|---|---|
| P0 | Register `AuditMiddleware` in `MIDDLEWARE` (`config/settings/base.py`) — audit logging is currently completely inactive |
| P1 | Implement `SoftDeleteModel.delete()` override to actually populate soft-delete fields |
| P2 | Add pagination to large list endpoints (`instances/`, `retours/`, `lignes-decharge/`) |
| P4 | Add `select_related`/`prefetch_related` to top-N slowest endpoints to eliminate N+1 queries |
| P5 | Wire `RolePermission` into DRF custom permission classes — or drop the table |
| P6 | Enforce uniqueness on `Service.nom_service` (compound) and `Fournisseur.email` |
| P7 | Add Redis caching layer for the dashboard aggregation endpoints |
| P8 | Add connection pooler (PgBouncer) for production deployment |

---

*End of document.*
