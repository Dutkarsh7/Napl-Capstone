# Smart Pharmacy — AI Ethical Medicine Generator

A clean, B.Tech 4th-year Capstone project built with **Go**, **F# (.NET Giraffe)**, **Google Gemini Vision API**, and **TypeScript + Vite**.

## Problem Statement
Patients frequently receive **handwritten prescriptions** or prescriptions listing expensive **branded/patented medicines**. This system reads any uploaded prescription (handwritten, printed, branded, or patented) using **Google Gemini Vision**, validates prescription completeness & safety rules using **F# functional programming**, and **generates ethical generic medicine equivalents** that are automatically added to the **Medicines Catalogue**.

---

## Tech Stack

| Layer | Technology | Role |
|---|---|---|
| **Backend + Gemini Client** | **Go (`net/http`)** | Serves REST API, manages the pre-seeded 105+ Medicines Catalogue, calls **Google Gemini API** (`GEMINI_API_KEY` from `.env`), and auto-adds generated ethical medicines. |
| **Functional Validation** | **F# (.NET + Giraffe)** | Pure functional domain validation using Discriminated Unions (`Valid`, `Incomplete`, `Invalid`) for prescription fields, dates, quantities, and controlled substances. |
| **Frontend** | **TypeScript + Vite** | Medicines Catalogue (search, OTC/Rx/Ethical filters, details modal) and Ethical Rx Generator upload & comparison UI. |

---

## Setup & Running Locally

### 1. Add your Gemini API Key in `.env`
Edit `smart-pharmacy/.env`:
```env
GEMINI_API_KEY=your_actual_gemini_api_key_here
GEMINI_MODEL=gemini-3.8-flash
```

### 2. Run all 3 services

**Option A — One-command launcher (Windows PowerShell):**
```powershell
.\scripts\start-all.ps1
```

**Option B — Run each service in separate terminals:**
1. **F# Validation Service (`http://localhost:5005`)**:
   ```powershell
   cd services\validation
   dotnet run
   ```
2. **Go Backend (`http://localhost:8080`)**:
   ```powershell
   cd apps\backend
   go run .\cmd\server
   ```
3. **Frontend (`http://localhost:5173`)**:
   ```powershell
   cd apps\frontend
   npm run dev
   ```

### Demo Accounts
- **Demo Student**: `customer@pharmacy.local` / `CustomerPass123!` (Upload prescriptions, generate ethical medicines, add to cart, place orders)
- **Demo Pharmacist**: `staff@pharmacy.local` / `StaffPass123!` (Review student orders in Pharmacist Review Mode: Approve / Reject)
*(Or use the one-click login buttons on the Sign In page.)*

---

## Automated Tests
- **Go Backend**: `cd apps\backend && go test -v ./...`
- **F# Validation**: `cd services\validation\Tests && dotnet test`
- **Frontend**: `cd apps\frontend && npm test && npm run build`
