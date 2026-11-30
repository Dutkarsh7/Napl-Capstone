# SmartPharmacy Ethical Rx — Complete ENSP465 Capstone Project Report (Phase I, II & III)

> **Course:** ENSP465 — New Age Programming Languages Lab (B.Tech CSE — Semester VII)  
> **Report Coverage:** Complete Academic Report covering **Phase I** (Project Proposal & System Design), **Phase II** (Implementation & Intermediate Demonstration), and **Phase III** (Final Deliverable, Safety Hardening, Testing & Viva).

---

## Section 1: Cover Page

| Field | Details |
| :--- | :--- |
| **Course Code & Name** | **ENSP465 — New Age Programming Languages Lab** |
| **Mapped Outcomes** | CO4, CO5 \| Bloom’s Taxonomy Levels L4 (Analyze) & L5 (Evaluate) |
| **Project Title** | **SmartPharmacy Ethical Rx: Polyglot AI Prescription Reader, Functional Rule Validator & Ethical Generic Medicine Platform** |
| **Student Name** | **Utkarsh Shukla** |
| **Roll Number** | **2301010442** |
| **Program / Semester / Year** | B.Tech Computer Science & Engineering — Semester VII \| Academic Year 2026–2027 |
| **Phase I Due Date** | 19th October, 2026 |
| **Final Deliverable Date (Phase III)** | 30th November, 2026 |
| **Faculty Name & Evaluator** | **Dr. Hemraj Kumawat** \| School of Engineering & Technology, K.R. Mangalam University (KRMU) |

### Capstone External Assessment Structure (30 Marks Total)

| Phase | Focus Area | Marks | Covered in This Report |
| :--- | :--- | :---: | :--- |
| **Phase I** | Project Proposal & System Design (All 7 Mandatory Sections) | 10 | Yes (Sections 1–6 & 8) |
| **Phase II** | Implementation & Intermediate Demonstration | 10 | Yes (Section 6 & 7) |
| **Phase III** | Final Deliverable, Safety Controls, Automated Testing & Viva | 10 | Yes (Section 6 & 7) |
| **TOTAL** | **ENSP465 Capstone (External)** | **30** | **Complete End-to-End** |

> **Word / PDF Formatting Guide (for KRMU Submission):** Export using **Times New Roman or Arial, Size 12, Line Spacing 1.5**, named `2301010442_UtkarshShukla_ENSP465_Phase1.pdf` (6–12 pages excluding cover page), sent to `hemraj.kumawat@krmangalam.edu.in`.

---

## Section 2: Problem Statement & Motivation `[2 Marks]`

### 2.1 Problem Description
In everyday clinical practice across India, patients routinely leave clinics and hospitals with **handwritten medical prescriptions** or printed OPD slips containing expensive **branded or patented drug names**. Two widespread problems immediately affect patients and campus/community pharmacies: first, handwritten doctor notes and abbreviated dosages (`OD`, `BD`, `1-0-1`) are difficult for non-clinical users to read accurately; second, patients end up paying significantly higher retail MRPs for branded formulations when **ethical generic equivalents** containing the exact same active chemical salt (e.g., *Amoxicillin + Clavulanic Acid* instead of *Augmentin*, or *Paracetamol* instead of *Dolo/Crocin*) cost a fraction of the price.

At the same time, introducing AI/OCR automation into healthcare introduces critical **patient safety and regulatory compliance risks**. Vision and language models can misread cursive handwriting or salt strengths, and unsafe digital pharmacies risk allowing incomplete, expired (> 6 months), future-dated, excessive-quantity, or strictly controlled **NRx / Schedule-X** narcotic and psychotropic medicines (such as *Tramadol*, *Codeine*, *Alprazolam*, *Zolpidem*, *Morphine*, and *Fentanyl*) to be purchased online without a physical counter check.

Therefore, there is a pressing need for a safety-first, polyglot pharmacy platform that combines multimodal AI transcription with **provably strict functional validation**, **human-in-the-loop pharmacist verification** against the **original uploaded prescription image**, and **multi-layer blocking of online sales for NRx controlled substances**.

### 2.2 Real-World Context / Domain
- **Domain:** Digital Healthcare Operations, E-Pharmacy Compliance, and Polyglot Distributed Web Services.
- **Target Users:**
  1. **Students / Patients:** Browse a transparent medicine catalogue (`110+` seeded standard + dynamically added ethical generics), upload handwritten/printed prescriptions to discover lower-cost generic equivalents, add allowed items to cart, and track pharmacist order review.
  2. **Licensed Pharmacists:** Inspect customer orders in an `IN_REVIEW` queue alongside both AI-extracted data and the **original uploaded prescription image/PDF**, review F# validation diagnostics, and approve or reject dispensing decisions.

### 2.3 Motivation
Building this system is worthwhile for both **social healthcare impact** and **programming language engineering**:
1. **Healthcare Affordability:** Transparently mapping expensive branded medicines to equivalent active chemical salts empowers patients to understand savings in INR (`₹`) without compromising therapeutic equivalence.
2. **Zero-Trust AI Safeguards:** Rather than blindly trusting AI output, the system isolates regulatory rule enforcement in a **pure immutable F# validator** and mandates side-by-side **pharmacist visual inspection of the original prescription document**.
3. **Regulatory Integrity (NRx Lock):** Controlled Schedule-X / NRx drugs are strictly restricted to in-person counter dispensing across UI, Go API, storage, and F# validation layers.

### 2.4 Existing Tools & Their Limitations

| Existing Solution Category | What They Offer | Key Limitations Addressed by This Project |
| :--- | :--- | :--- |
| **Commercial E-Pharmacies (e.g., 1mg, PharmEasy)** | Large branded medicine catalogues and prescription upload for back-office agents. | Proprietary closed source; focus on pushing higher-margin branded SKUs rather than auto-generating an ethical generic catalogue directly from uploaded slips; opaque rule checks. |
| **Standalone OCR / Scanning Apps** | Extract raw text from images or PDFs. | Produce unstructured plain text with no pharmaceutical salt matching, no prescription completeness/expiry/dosage validation, and no human pharmacist review workflow. |
| **Monolithic Single-Language CRUD Backends** | Store basic inventory and orders in one language. | Mix HTTP concurrency/I/O concerns with complex clinical safety rules in mutable imperative code, making edge-case regulatory logic brittle and error-prone. |

---

## Section 3: Proposed Solution & Language Justification `[2 Marks]`

### 3.1 Project Overview
**SmartPharmacy Ethical Rx** is a three-tier polyglot web platform in which a **Go (`net/http`) backend** coordinates authenticated user sessions, a `110+` medicine catalogue, **Google Gemini Vision API** prescription transcription/generic matching, and pharmacist order fulfillment; meanwhile, a dedicated **F# (.NET + Giraffe) microservice** executes pure functional safety validation on every prescription. Whenever an uploaded prescription passes through Gemini Vision and F#, affordable ethical generic equivalents are automatically surfaced and inserted into the live catalogue, **NRx / Schedule-X medicines are locked against online ordering (`No Online Sale`)**, and every submitted order enters `IN_REVIEW` for a pharmacist who views the **original uploaded prescription image/PDF** before approving or rejecting.

### 3.2 ENSP465 Languages Chosen
This project uses **two primary languages from the ENSP465 syllabus** in a true polyglot service-oriented architecture:
1. **Go (`Go 1.26`)** — Primary Backend Orchestrator & REST API Gateway (`apps/backend`)
2. **F# (`.NET 10 + Giraffe`)** — Pure Functional Prescription Safety & Rule Validation Microservice (`services/validation`)

*(Complemented by TypeScript + React 19 + Ant Design v6 on the client tier in `apps/frontend`.)*

### 3.3 Language Justification (Connecting Unique Language Strengths to the Problem)

#### Why Go for the Backend & Orchestration Service?
1. **Lightweight Concurrency via Goroutines (`net/http`):** Each incoming HTTP request (catalogue search, JWT authentication, 5 MB file upload, external Gemini Vision call, and F# validation RPC) runs cleanly in its own lightweight goroutine without manual thread-pool tuning, allowing high concurrency during simultaneous prescription uploads and pharmacist reviews.
2. **Safe Shared-State Synchronization (`sync.RWMutex`):** The in-memory pharmaceutical store (`apps/backend/internal/db/memory.go`) protects medicine inventory, prescription records, and order approval state transitions using `sync.RWMutex`—enabling fast concurrent read access (`RLock`) for catalogue searches while guaranteeing atomic, race-free stock decrements and NRx order checks under write locks (`Lock`).
3. **Explicit Error Handling & Timeout-Bounded Network Integration:** Calling external AI (`geminiclient/client.go`) and validation (`fsclient/client.go`) services requires predictable failure handling. Go’s `context.WithTimeout`, explicit multi-value `(result, error)` returns, and sentinel error wrapping (`errors.Is(err, db.ErrNRxNotSoldOnline)`) guarantee that Gemini outages or sanitized URL errors degrade safely into `MANUAL_REVIEW` notes without ever leaking secrets or crashing the server.
4. **Standard Library Security Primitives:** Go’s built-in `net/http` (`http.DetectContentType` for binary MIME sniffing against disguised uploads), `net/http` Go 1.22+ method-based routing (`POST /api/orders/{id}/review`), and `encoding/json` produce a zero-bloat single native binary.

#### Why F# for the Prescription Validation Microservice?
1. **Making Illegal States Unrepresentable via Discriminated Unions:** In `services/validation/Domain.fs`, validation outcomes are modeled strictly as:
   ```fsharp
   type ValidationResult =
       | Valid of Prescription
       | Incomplete of missing: string list
       | Invalid of FieldIssue list
   ```
   A consumer cannot accidentally read a validated `Prescription` when required fields are missing or dates are expired—the type system forces exhaustive handling of all three clinical outcomes.
2. **Immutability & Pure Referential Transparency:** Clinical rule checks in `services/validation/Rules.fs` (`validatePrescriptionWithDate`) operate strictly on immutable records (`RawPrescription`, `ValidMedicine`, `FieldIssue`) with zero side effects or hidden global state. Deterministic time injection (`now: DateTime`) ensures 100% reproducible testing for 180-day prescription expiry and future-date rejection.
3. **Expressive Pattern Matching & Pipeline Composition (`|>`):** Checking blank optional strings (`string option`), quantity bounds (`1..30`), dosage formats, and matching NRx / controlled substance keywords (`morphine`, `tramadol`, `alprazolam`, `zolpidem`, `fentanyl`, `codeine`, etc.) becomes declarative, concise, and auditable by non-compiler reviewers.
4. **Concise HTTP Composition with Giraffe & Expecto Testing:** Using Giraffe’s `HttpHandler` combinators (`GET >=> route "/health"`, `POST >=> route "/validate/prescription"`) in `Api.fs` and Expecto’s `testList` suite in `Tests/Tests.fs`, domain safety laws are verified in milliseconds (`dotnet test`).

### 3.4 Key Libraries & Frameworks

| Service / Layer | Language / Runtime | Key Libraries & Frameworks | Purpose |
| :--- | :--- | :--- | :--- |
| **Backend API** | Go `1.26.0` | `net/http` (stdlib), `golang-jwt/jwt/v5` (`v5.3.1`), `golang.org/x/crypto/bcrypt`, `google/uuid` | REST routing, JWT RBAC (`customer`, `pharmacist`), bcrypt hashing, Gemini & F# HTTP clients |
| **Validation Engine** | F# (`.NET 10`) | `Giraffe` (`7.0.0`), `System.Text.Json`, `Expecto` (`Tests.fs`) | Functional prescription schema, date/qty/NRx rules, HTTP microservice |
| **AI Multimodal Vision** | Cloud REST API | Google Gemini `v1beta` (`gemini-3.8-flash` configurable via `.env`) | Handwriting transcription, branded/patented salt extraction, INR savings estimation, NRx detection |
| **Web Frontend** | TypeScript `5.4` + React `19.3` | `antd` (`v6.7.2`), `@ant-design/icons`, `react-router-dom` (`v7.18`), `Vite` (`v5.4`), `Vitest` (`v1.6`) | Responsive Clinical UI, Catalogue filters, Upload/Comparison table, Cart NRx lock, Pharmacist Document Viewer |

---

## Section 4: Objectives & Scope `[1 Mark]`

### 4.1 Specific, Measurable Objectives
1. **Implement a thread-safe Go `net/http` REST API** managing authentication, role-based access control (`customer`, `pharmacist`), file uploads (up to 5 MB with binary MIME sniffing), and `110+` pre-seeded + dynamically generated medicines without data races (`sync.RWMutex`).
2. **Develop an isolated F# (.NET Giraffe) prescription validation microservice** enforcing 100% deterministic checks across required fields (`patientName`, `doctorName`, `doctorRegNo`, `date`, `medicines`), 180-day expiry limits, per-line quantities (`1–30`), and `18` controlled/NRx keywords—verified by **24 automated Expecto tests**.
3. **Integrate multimodal Google Gemini Vision transcription** to convert handwritten, printed, or branded prescriptions into structured ethical generic medicine equivalents (`catalogue_medicine_id`) added directly to the live catalogue.
4. **Enforce a Human-in-the-Loop Pharmacist Review Workspace** displaying both AI analysis and the **original uploaded prescription image/PDF** side-by-side (`GET /api/prescriptions/{id}/file`) so pharmacists can catch AI OCR errors before approving orders.
5. **Guarantee zero online sales of NRx / Schedule-X controlled drugs** across UI buttons, Cart checkout checks, F# validation alerts, and Go API order creation/review endpoints (returning HTTP `403 Forbidden`).

### 4.2 Scope Boundaries

| In-Scope (Delivered across Phases I–III) | Out-of-Scope (Explicit Boundaries) |
| :--- | :--- |
| User registration & JWT authentication with Customer & Pharmacist roles | Automated clinical diagnosis or AI doctor-free prescribing |
| Searchable & filterable medicine catalogue (`110+` pre-seeded OTC/Rx/NRx/Ethical items) | Live online payment gateway integration (Razorpay/Stripe) or courier GPS tracking |
| Prescription upload (JPEG, PNG, PDF <= 5 MB) with magic-byte MIME verification | Fulfilling/shipping NRx or Schedule-X narcotic/psychotropic drugs online |
| Multimodal Gemini Vision OCR + active salt matching + estimated branded vs ethical INR savings | Dedicated external PostgreSQL/Redis HA cluster (uses clean interface `db.Store` with `MemoryStore` for portable zero-setup execution) |
| Pure F# domain validator (`Valid`, `Incomplete`, `Invalid`) & NRx warning engine | Native Android/iOS mobile binaries (responsive web UI covers desktop & mobile viewports) |
| Pharmacist queue with inline original prescription image/PDF viewer & atomic inventory approval/rejection | Integration with external government e-Health ABDM registries |

---

## Section 5: System Architecture & Design `[3 Marks]`

### 5.1 High-Level Polyglot System Architecture Diagram

```mermaid
flowchart LR
    U["Student / Customer & Licensed Pharmacist (Browser)"] -->|"HTTP / JSON + JWT + Multipart Upload"| FE["React 19 + Ant Design v6 SPA (Vite :5173)"]

    FE -->|"REST API (/api/*)"| GO["Go 1.26 Backend API (:8080)"]

    subgraph GoBackend ["Go Core Orchestrator (apps/backend)"]
        MW["Middleware: Logger + CORS + JWT RBAC"]
        HAND["Handlers: Auth, Medicines, Prescriptions, Orders"]
        MEM["MemoryStore (sync.RWMutex): Users, 110+ Meds, Prescriptions, Orders"]
        DISK["Local Disk Store (./uploads/*.jpg|png|pdf)"]
    end

    GO --> MW --> HAND
    HAND <--> MEM
    HAND <--> DISK

    HAND -->|"HTTPS Multimodal JSON Prompt"| GEM["Google Gemini Vision API (gemini-3.8-flash)"]
    GEM -->|"Extracted Meds, Salts, Prices, is_nrx"| HAND

    HAND -->|"POST /validate/prescription"| FS["F# .NET 10 + Giraffe Service (:5005)"]
    subgraph FSharpEngine ["F# Pure Functional Validator (services/validation)"]
        DOM["Domain.fs (Valid | Incomplete | Invalid)"]
        RULES["Rules.fs (Dates, Qty 1-30, NRx Keywords)"]
    end
    FS --> DOM --> RULES
```

### 5.2 Major Component Descriptions

1. **React + TypeScript + Ant Design Frontend (`apps/frontend`):**
   Provides route-guarded pages for Sign In (`AuthPage.tsx`), 110+ Medicines Catalogue (`CataloguePage.tsx`), Prescription Upload & Ethical Salt Matcher (`UploadPrescriptionPage.tsx`), Cart with NRx Checkout Blocking (`CartPage.tsx`), Customer Order History (`OrdersPage.tsx`), and Pharmacist Review Mode (`PharmacistPage.tsx`). Persists JWT/profile and shopping cart state in `localStorage` and attaches authorization headers automatically via `api.ts`.
2. **Go Security Middleware & Handlers (`apps/backend/internal/middleware` & `internal/handlers`):**
   `AuthMiddleware` parses `Bearer` HS256 JWT tokens, while `RequireAuth` and `RequireRole(models.RolePharmacist)` enforce role boundaries (`401`/`403`). Handlers enforce a `5 MB` upload limit, verify genuine file types using `http.DetectContentType` (preventing extension spoofing like disguised `.txt` files), serve original prescription images back to owners or pharmacists (`ServeFile`), and return `403 Forbidden` if an online order contains an NRx medicine.
3. **Go Memory Store (`apps/backend/internal/db/memory.go`):**
   Implements the `db.Store` interface with `110` pre-seeded medicines (including Indian generics, OTC drugs, Rx antibiotics/cardiac drugs, and controlled NRx entries like `Tramadol 50mg Capsule`). `CreateMedicine` auto-tags NRx substances via `models.IsNRxSubstance`, while `CreateOrder` and `ReviewOrder` enforce stock checks, atomic inventory deduction on approval, and NRx rejection.
4. **Google Gemini Vision Client (`apps/backend/internal/geminiclient/client.go`):**
   Reads `GEMINI_API_KEY` and `GEMINI_MODEL` from `.env`, base64-encodes the prescription image/PDF, and invokes `generateContent` with a structured pharmaceutical JSON schema prompt requesting `raw_transcription`, `patient_name`, `doctor_name`, `doctor_reg_no`, `date`, and `items` (including `ethical_name`, `generic_salt`, `estimated_branded_price`, `ethical_price`, `requires_rx`, and `is_nrx`). Includes error sanitization so API keys/URLs are never exposed to the client.
5. **F# Functional Validation Microservice (`services/validation`):**
   Exposes `GET /health` and `POST /validate/prescription` via Giraffe (`Api.fs`). Parses JSON into `RawPrescription` (`Domain.fs`) and runs pure immutable checks (`Rules.fs`) returning structured `status` (`valid`, `incomplete`, `invalid`), `missing` fields, and `issues` (including NRx / controlled drug warnings requiring pharmacist attention).

### 5.3 Sequence Diagram & Data Flow Diagram (DFD Level 1)

#### Workflow A: Prescription Analysis, Validation & Pharmacist Order Review (Sequence Diagram)

```mermaid
sequenceDiagram
    actor Student as Student / Patient
    participant UI as React Frontend (:5173)
    participant Go as Go API (:8080)
    participant Gemini as Gemini Vision API
    participant FSharp as F# Validator (:5005)
    actor Pharm as Licensed Pharmacist

    Student->>UI: Upload Prescription (JPEG / PNG / PDF <= 5MB)
    UI->>Go: POST /api/prescriptions (JWT + multipart file)
    Go->>Go: Sniff MIME type & save original file to ./uploads
    Go->>Gemini: Send base64 document + structured JSON prompt
    Gemini-->>Go: Return transcription, generic salts, INR prices, is_nrx
    Go->>FSharp: POST /validate/prescription (patient, doctor, regNo, date, meds)
    FSharp-->>Go: Return Valid | Incomplete | Invalid + field issues
    Go->>Go: Add ethical equivalents to Catalogue (lock IsNRx items)
    Go-->>UI: 201 Created (Prescription + Ethical Alternatives + F# Notes)

    Student->>UI: Add non-NRx Ethical Meds to Cart & Checkout
    UI->>Go: POST /api/orders (attached prescription_id)
    Go->>Go: Check NRx lock (403 if NRx) & Stock -> Create IN_REVIEW order
    Go-->>UI: 201 Created (Order IN_REVIEW)

    Pharm->>UI: Open Pharmacist Review Mode
    UI->>Go: GET /api/orders + GET /api/prescriptions/{id}/file
    Go-->>UI: Order items + F# Notes + Original Prescription Image/PDF
    Pharm->>UI: Compare Original Slip vs AI Output & Click Approve / Reject
    UI->>Go: POST /api/orders/{id}/review
    Go->>Go: Atomically deduct stock on Approve -> APPROVED / REJECTED
```

#### Workflow B: Level-1 Data Flow Diagram (DFD)

```mermaid
flowchart TD
    P1["1.0 Auth & RBAC Handler"]
    P2["2.0 Upload & MIME Sanitizer"]
    P3["3.0 Gemini AI Salt Matcher"]
    P4["4.0 F# Rule Validation Engine"]
    P5["5.0 Catalogue & Order / NRx Guard"]
    P6["6.0 Pharmacist Visual Review"]

    D1[("Store: Users")]
    D2[("Disk: Original Rx Files")]
    D3[("Store: 110+ Medicines & NRx Flags")]
    D4[("Store: Prescriptions")]
    D5[("Store: Orders IN_REVIEW / APPROVED / REJECTED")]

    Student(["Student / Patient"]) -->|"Credentials / Rx File / Cart"| P1 & P2 & P5
    P1 <-->|"Verify Hash & Role"| D1
    P2 -->|"Valid JPEG/PNG/PDF"| D2
    P2 -->|"File Bytes"| P3
    P3 -->|"Extracted Meds & Salts"| P4
    P3 -->|"New Ethical Equivalents"| D3
    P4 -->|"ValidationResult & NRx Issues"| P3
    P3 -->|"Enriched Prescription"| D4
    D3 -->|"Stock, Price & IsNRx Flag"| P5
    P5 -->|"Reject 403 if NRx; Else Save Order"| D5
    Pharmacist(["Licensed Pharmacist"]) -->|"Approve / Reject + Note"| P6
    D2 -->|"Original Image/PDF Stream"| P6
    D4 -->|"AI Text & F# Notes"| P6
    D5 <-->|"Update Status & Deduct Stock"| P6
    D3 <-->|"Atomic Qty Update"| P6
```

### 5.4 Input–Process–Output (IPO) Summary

| Workflow | Input | Processing | Output |
| :--- | :--- | :--- | :--- |
| **1. Prescription Upload & Generic Matching** | Multipart `JPEG`, `PNG`, or `PDF` (max `5 MB`) + Customer JWT. | Go validates size & magic bytes (`http.DetectContentType`), saves file, queries Gemini Vision JSON extractor, runs F# functional rules, flags NRx drugs, and inserts new ethical generics into `MemoryStore`. | Prescription JSON with `prescription_id`, `validation_status`, `validation_notes`, and `ethical_alternatives[]` (with INR savings & `is_nrx`). |
| **2. Online Ordering & NRx Guard** | Authenticated `POST /api/orders` with `items[]` and optional `prescription_id`. | Frontend disables online `Cart` / checkout for `is_nrx` items; Go checks existence, `ErrNRxNotSoldOnline` (403 Forbidden), and `StockQty`. | HTTP `201 Created` order in `IN_REVIEW`, or HTTP `403 Forbidden` if any NRx item is submitted. |
| **3. Pharmacist Verification** | Pharmacist JWT + `APPROVE`/`REJECT` action + clinical review note. | Pharmacist views original image/PDF via `GET /api/prescriptions/{id}/file` side-by-side with AI output; Go verifies role, locks `MemoryStore`, re-checks NRx & stock, and updates status. | Order transitions atomically to `APPROVED` (stock decremented) or `REJECTED` (stock untouched). |

### 5.5 Key Data Structures & Language-Specific Features Used

- **Go (`apps/backend/internal/models/models.go`, `db/memory.go`, `db/store.go`):**
  - `db.Store` **Interface:** Decouples HTTP handlers from persistence (`MemoryStore` can be swapped cleanly for SQL without modifying handlers).
  - `Medicine` & `EthicalAlternative` **Structs:** Annotated with explicit JSON tags (`is_nrx`, `requires_rx`, `is_ethical`, `catalogue_medicine_id`).
  - `IsNRxSubstance(name, genericName string) bool`: Deterministic keyword guard enforced at medicine creation, prescription ingestion, order placement, and pharmacist approval.
  - **Sentinel Errors:** `ErrNotFound`, `ErrConflict`, `ErrInsufficientStock`, `ErrAlreadyReviewed`, `ErrNRxNotSoldOnline`.
- **F# (`services/validation/Domain.fs`, `Rules.fs`):**
  - **Discriminated Union (`ValidationResult`):** `Valid of Prescription | Incomplete of missing: string list | Invalid of FieldIssue list`.
  - **Option Types (`string option`, `int option`, `RawMedicine list option`):** Null-safe deserialization of incomplete OCR payloads.
  - **Pure Pipeline Functions:** `checkMissingFields`, `parseDate`, `validatePrescriptionWithDate`, `toResponse`.

---

## Section 6: Work Plan & Timeline (Phase I → Phase II → Phase III) `[1 Mark]`

| Milestone | Phase | Target Window / Date | Deliverables & Key Engineering Tasks | Owner |
| :--- | :---: | :--- | :--- | :--- |
| **M1: Problem Definition & Polyglot Design** | **Phase I** | Oct 1 – Oct 19, 2026 | Requirements specification, polyglot Go + F# architecture design, DFD & Sequence diagrams, schema planning, ENSP465 Phase I proposal document. | Utkarsh Shukla (`2301010442`) |
| **M2: F# Validation Engine & Go REST Core** | **Phase II** | Oct 20 – Nov 5, 2026 | Implement `Domain.fs`, `Rules.fs`, `Api.fs` in F# Giraffe (`:5005`); build Go `net/http` handlers, JWT + bcrypt RBAC, MIME sniffing, `110` seeded medicines catalogue, and React UI pages. | Utkarsh Shukla (`2301010442`) |
| **M3: Gemini Vision Integration & Ethical Salt Matcher** | **Phase II** | Nov 6 – Nov 18, 2026 | Integrate `geminiclient/client.go` with structured JSON output, sanitize external API error logging, and auto-add generated ethical generics into the catalogue. | Utkarsh Shukla (`2301010442`) |
| **M4: Safety Hardening, Pharmacist Image Review, NRx Lock & Testing** | **Phase III** | Nov 19 – Nov 30, 2026 | Add `GET /api/prescriptions/{id}/file` and **side-by-side Original Prescription Viewer** in Pharmacist UI; enforce **NRx / Schedule-X No Online Sale** across F#, Go, and React; pass Go + F# (24/24) + Vitest (4/4) + Vite production build; complete final report & viva prep. | Utkarsh Shukla (`2301010442`) |

> **Team Distribution Note:** This is an **individual capstone project** by **Utkarsh Shukla (Roll No: 2301010442)** covering full-stack architecture, Go backend, F# validation service, frontend UI, automated test suites, and documentation.

---

## Section 7: Implementation, Safety Controls, Testing & Running Guide (Phases II & III)

### 7.1 Clinical Safety & Regulatory Controls
> [!IMPORTANT]
> **Human-in-the-Loop & NRx Compliance Safeguards**
> 1. **AI Is Advisory Only:** Gemini Vision transcription and F# validation act strictly as decision-support aids. Every online order enters `IN_REVIEW` and requires explicit licensed pharmacist approval.
> 2. **Original Prescription Image Verification:** Because AI/OCR models can misread cursive dosages or brand names, `PharmacistPage.tsx` fetches the original uploaded JPEG, PNG, or PDF from `GET /api/prescriptions/{id}/file` and displays it inline alongside the AI transcription and ethical alternatives table.
> 3. **NRx / Schedule-X Controlled Medicines (`No Online Sale`):** Narcotic and psychotropic substances (`Tramadol`, `Codeine`, `Morphine`, `Fentanyl`, `Alprazolam`, `Zolpidem`, `Diazepam`, `Clonazepam`, etc.) are labeled `NRX · NO ONLINE SALE` in the UI, blocked from Cart checkout, flagged in F# `Rules.fs`, and rejected with HTTP `403 Forbidden` (`ErrNRxNotSoldOnline`) by the Go backend.

### 7.2 Polyglot Project File Structure

```text
smart-pharmacy/
├── apps/
│   ├── backend/                     # Go 1.26 REST API & Orchestrator (:8080)
│   │   ├── cmd/server/main.go       # Server bootstrap, routing table, graceful shutdown
│   │   ├── internal/config/         # .env loader (GEMINI_API_KEY, GEMINI_MODEL, JWT_SECRET)
│   │   ├── internal/models/models.go# Medicine, EthicalAlternative, Prescription, Order & IsNRxSubstance
│   │   ├── internal/db/             # store.go (interface + sentinels) & memory.go (110+ seeded meds)
│   │   ├── internal/geminiclient/   # Gemini Vision REST client & pharmaceutical JSON prompt
│   │   ├── internal/fsclient/       # Typed HTTP bridge to F# validation service
│   │   ├── internal/middleware/     # Logger, CORS, JWT parsing & role guards
│   │   ├── internal/handlers/       # auth.go, medicines.go, prescriptions.go, orders.go
│   │   └── tests/                   # auth_test.go, handlers_test.go, orders_test.go, upload_test.go
│   └── frontend/                    # React 19 + TypeScript + Ant Design v6 + Vite (:5173)
│       └── src/
│           ├── api.ts, cart.ts, types.ts, theme.ts
│           ├── context/AppContext.tsx
│           ├── components/AppLayout.tsx
│           ├── pages/               # HomePage, AuthPage, CataloguePage, UploadPrescriptionPage,
│           │                        # CartPage, OrdersPage, PharmacistPage
│           └── tests/               # api.test.ts, cart.test.ts
├── services/
│   └── validation/                  # F# .NET 10 + Giraffe Functional Microservice (:5005)
│       ├── Domain.fs                # Discriminated union ValidationResult & immutable records
│       ├── Rules.fs                 # Date, quantity (1-30), and 18 NRx/controlled rules
│       ├── Api.fs & Program.fs      # Giraffe HTTP endpoints (/health, /validate/prescription)
│       └── Tests/Tests.fs           # 24 Expecto unit & boundary tests
├── docs/                            # API.md, TEST_CASES.md, and captured application screenshots/
├── scripts/start-all.ps1            # One-command PowerShell launcher
└── .env.example                     # Configuration template
```

### 7.3 Application Visual Showcase (Captured Screenshots)

- **Authentication & Demo Roles** (`docs/screenshots/01-login.png`)
- **Medicines Catalogue & Ethical Filters** (`docs/screenshots/02-medicine-catalogue.png`)
- **Prescription Upload Interface** (`docs/screenshots/03-prescription-upload.png`)
- **AI OCR & F# Validation Feedback** (`docs/screenshots/04-prescription-ocr.png`)
- **Student Order History** (`docs/screenshots/05-customer-orders.png`)
- **Pharmacist Operations & Review Queue** (`docs/screenshots/06-pharmacist-dashboard.png`, `docs/screenshots/07-prescription-review.png`, `docs/screenshots/08-order-fulfilment.png`)

*(Browse the `docs/screenshots/` folder in the repository for high-resolution UI captures and design studies.)*

### 7.4 Core REST API Endpoints (`:8080` & `:5005`)

| Service | Method & Route | Auth | Description |
| :--- | :--- | :--- | :--- |
| **Go API** | `GET /health` | Public | Backend health & Gemini configuration status |
| **Go API** | `POST /api/auth/register`, `POST /api/auth/login` | Public | Register customer or sign in; returns signed JWT |
| **Go API** | `GET /api/me` | JWT | Current authenticated user profile |
| **Go API** | `GET /api/medicines`, `GET /api/medicines/{id}` | Public | Paginated search (`q`, `rx`, `ethical`, `page`, `limit`) over `110+` medicines |
| **Go API** | `POST /api/medicines` | JWT | Add medicine to catalogue (auto-enforces `is_nrx` detection) |
| **Go API** | `POST /api/prescriptions`, `GET /api/prescriptions/mine`, `GET /api/prescriptions/{id}` | JWT | Upload prescription (`JPEG`/`PNG`/`PDF`), run Gemini + F#, view ethical equivalents |
| **Go API** | `GET /api/prescriptions/{id}/file` | JWT (Owner / Pharmacist) | Stream original uploaded prescription image/PDF for pharmacist side-by-side inspection |
| **Go API** | `POST /api/orders`, `GET /api/orders/mine` | JWT | Submit order (`IN_REVIEW`); rejects NRx items with `403 Forbidden` |
| **Go API** | `GET /api/orders`, `POST /api/orders/{id}/review` | Pharmacist Role | List all orders and Atomically `APPROVE` / `REJECT` with pharmacist note |
| **F# Engine** | `GET /health`, `POST /validate/prescription` | Internal | Pure functional prescription validation returning `Valid` / `Incomplete` / `Invalid` |

### 7.5 Setup & Running Locally

#### 1. Configure Environment (`smart-pharmacy/.env`)
```env
GEMINI_API_KEY=your_actual_gemini_api_key_here
GEMINI_MODEL=gemini-3.8-flash
```

#### 2. Start All 3 Polyglot Services
- **One-Command Launcher (Windows PowerShell):**
  ```powershell
  .\scripts\start-all.ps1
  ```
- **Or Run Manually in 3 Terminals:**
  1. **F# Validation Service (`http://localhost:5005`):**
     ```powershell
     cd services\validation
     dotnet run --urls http://localhost:5005
     ```
  2. **Go Backend API (`http://localhost:8080`):**
     ```powershell
     cd apps\backend
     go run .\cmd\server
     ```
  3. **React Vite Frontend (`http://localhost:5173`):**
     ```powershell
     cd apps\frontend
     npm run dev
     ```

#### 3. Demo Credentials
- **Demo Student:** `customer@pharmacy.local` / `CustomerPass123!`
- **Demo Pharmacist:** `staff@pharmacy.local` / `StaffPass123!`

### 7.6 Verified Automated Test Results

| Layer | Command | Latest Verified Result | Coverage Highlights |
| :--- | :--- | :--- | :--- |
| **Go Backend** | `cd apps/backend && go test -v ./...` | **PASS** (All test suites green in `1.832s`) | `TestAuthMiddleware` (4 subtests), `TestHandlersHTTP` (5 subtests), `TestStudentOrderAndPharmacistReviewFlow` (incl. Tramadol NRx `403 Forbidden` verification), `TestPrescriptionUploadAndEthicalGeneration` (6 subtests: MIME spoofing, PDF/PNG sniffing, 5 MB cap, mocked Gemini + F# pipeline, secret redaction) |
| **F# Validator** | `cd services/validation/Tests && dotnet test` | **PASS** (`24` passed, `0` failed, `0` skipped) | Discriminated Union outcomes (`Valid`, `Incomplete`, `Invalid`), boundary qty (`1`, `30`, `0`, `31`), 180-day expiry, future date rejection, controlled & NRx (`tramadol`, `morphine`, `fentanyl`) flags |
| **React Frontend** | `cd apps/frontend && npm test -- --run && npm run build` | **PASS** (`4` Vitest tests green + `tsc && vite build` succeeded) | `cart.test.ts` (2 tests), `api.test.ts` (2 tests), strict TypeScript check & Vite bundle (`dist/`) |

### 7.7 Phase III Viva Quick Reference (Where Languages Were Used)
- **Go Entry & Concurrent API:** `apps/backend/cmd/server/main.go`, `apps/backend/internal/handlers/prescriptions.go`, `apps/backend/internal/db/memory.go`, `apps/backend/internal/geminiclient/client.go`
- **F# Functional Domain & Safety Rules:** `services/validation/Domain.fs` (`ValidationResult`), `services/validation/Rules.fs` (`validatePrescriptionWithDate`, `restrictedKeywords`), `services/validation/Api.fs` (Giraffe routes)

---

## Section 8: References `[1 Mark]`

[1] The Go Authors, "The Go Programming Language Documentation — `net/http` and `sync` Packages," Google, 2026. [Online]. Available: https://pkg.go.dev/std [Accessed: November 2026].

[2] A. A. Donovan and B. W. Kernighan, *The Go Programming Language*. Boston, MA, USA: Addison-Wesley Professional, 2015.

[3] Microsoft Learn, "F# Language Reference — Discriminated Unions, Records, and Pattern Matching," Microsoft Corporation, 2026. [Online]. Available: https://learn.microsoft.com/en-us/dotnet/fsharp/language-reference/ [Accessed: November 2026].

[4] D. Dusting and Giraffe Contributors, "Giraffe: A Functional ASP.NET Core Micro Web Framework for F# Developers," GitHub Repository, 2026. [Online]. Available: https://github.com/giraffe-fsharp/Giraffe [Accessed: November 2026].

[5] H. Feldt and Expecto Contributors, "Expecto: Smooth Testing Library for F#," GitHub Repository, 2026. [Online]. Available: https://github.com/haf/expecto [Accessed: November 2026].

[6] Google AI for Developers, "Gemini API Documentation — Multimodal Vision & Structured JSON Output," Google, 2026. [Online]. Available: https://ai.google.dev/gemini-api/docs [Accessed: November 2026].

[7] Central Drugs Standard Control Organisation (CDSCO), "Drugs and Cosmetics Rules, 1945 — Schedule H, H1, and Schedule X (NRx) Prescription Dispensing Regulations," Ministry of Health & Family Welfare, Government of India, 2025. [Online]. Available: https://cdsco.gov.in/opencms/opencms/en/Acts-and-rules/Drugs-and-Cosmetics-Act/ [Accessed: November 2026].
