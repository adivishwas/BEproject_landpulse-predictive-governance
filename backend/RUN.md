# LandPulse AI Backend — Setup & Run Guide

## 1. Create and Activate Virtual Environment

From the `backend` directory:

**Windows (PowerShell):**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**macOS / Linux:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
```

## 2. Install Dependencies

```bash
pip install -r requirements.txt
```

## 3. Run the FastAPI Server

```bash
uvicorn main:app --reload
```

On first startup, the server automatically:
- Creates `backend/landpulse.db` (SQLite) with all required tables.
- Generates a 2,000-row synthetic RFCTLARR Act dataset and trains two XGBoost models (`xgb_delay_classifier.pkl` & `xgb_delay_regressor.pkl`) inside `backend/artifacts/` if they do not exist.
- Seeds 3 demo users, 12 Indian infrastructure land acquisition projects, 6 grievances, `model_metadata`, and a SHA-256 tamper-evident `audit_logs` chain.

## 4. Verify & Explore

- **Interactive Swagger Docs:** `http://127.0.0.1:8000/docs`
- **Health Check:** `http://127.0.0.1:8000/api/health`
- **Public Transparency Ledger:** `http://127.0.0.1:8000/api/public/ledger`

## 5. Seeded Demo Login Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@landpulse.gov.in` | `Admin@123` |
| **Government Officer** | `officer@landpulse.gov.in` | `Officer@123` |
| **Public Citizen** | `public@landpulse.gov.in` | `Public@123` |
