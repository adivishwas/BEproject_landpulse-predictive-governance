# LandPulse AI — User Guide & Final Year Engineering Viva Demo Manual

**LandPulse AI** is a predictive governance platform built around India's **RFCTLARR Act, 2013** (*Right to Fair Compensation and Transparency in Land Acquisition, Rehabilitation and Resettlement Act*). It combines a **React + TanStack** frontend with a **FastAPI + SQLite** backend powered by **XGBoost**, **SHAP Explainable AI**, an **Eco-Health & Nature Sustainability Advisor**, and a **SHA-256 Tamper-Evident Anti-Corruption Ledger**.

---

## Quick Access & Demo Credentials

* **Frontend App:** `http://localhost:8080/` *(or `http://localhost:8081/` if port 8080 is occupied)*
* **Backend API / Swagger Docs:** `http://127.0.0.1:8000/docs`

On `/login`, you can either click any of the **3 Quick Demo Login** cards or sign in with the seeded credentials below:

| Role | Quick Demo Button Label | Email | Password |
| :--- | :--- | :--- | :--- |
| **Admin** | `1. Admin (System & ML Administrator)` | `admin@landpulse.gov.in` | `Admin@123` |
| **Government Officer** | `2. Government Officer (District Collector / LAO)` | `officer@landpulse.gov.in` | `Officer@123` |
| **Public Citizen** | `3. Public (Citizen / Affected Landowner)` | `public@landpulse.gov.in` | `Public@123` |

*(Self-registration on the **Register** tab creates a `public` citizen account; `officer` and `admin` roles are pre-seeded.)*

---

## 1. Role-by-Role User Walkthrough

### A. Admin (System & ML Administrator)
1. **Sign In:** Open `/login` and click **`1. Admin (System & ML Administrator)`** (routes to `/dashboard`).
2. **Monitor National/State KPIs (`/dashboard`):**
   * Inspect the 4 executive KPI cards at the top: **Total Projects**, **High-Risk Corridors** (with active court disputes count), **Avg Predicted Delay**, and **Model Accuracy** (displaying active version, e.g., `LandPulse-XGB-RFCTLARR v1.0.0`, and `ROC-AUC`).
   * Review the **District-wise Delay Trend (Months)** bar chart (hover any bar for the full district name, project name, predicted delay, and risk score) and **Risk Category Distribution** donut chart.
3. **Inspect High-Risk Projects & Valuation Anomalies:**
   * Scroll to **High-Risk Projects Requiring Intervention** (strictly filtered to projects with `Risk Score >= 70`).
   * Notice projects marked with a rose **`Valuation Anomaly`** badge (e.g., *Nagpur–Goa Shaktipeeth Expressway*, *Bhopal–Indore Greenfield Logistics & Expressway Corridor*).
   * Click the project name or **`Inspect`** to open `/projects/<id>` for full SHAP attribution, the Anti-Corruption Valuation banner, and the Eco-Health report.
4. **Retrain the XGBoost Model via CSV Upload (`/dashboard` → Model Ops & Retraining):**
   * In the **Model Ops & Retraining** card on the right, click the dashed upload box (`Select RFCTLARR CSV training batch...`) and attach a `.csv` file.
   * Click **`Retrain Model`**. The backend (`POST /api/ml/retrain`) appends the new rows to the base dataset, retrains both XGBoost models, re-scores all projects in SQLite, logs `ML_MODEL_RETRAINED` to the audit chain, and refreshes the **Accuracy**, **F1-Score**, **ROC-AUC**, and parcel count cards.
5. **Verify SHA-256 Audit Chain Integrity (`/history`):**
   * Click **History & Audit Logs** in the left sidebar.
   * Inspect the **`SHA-256 Hash`** column (`sha256: <8chars>...` — hover any hash pill to view the full `record_hash` and `prev_hash`).
   * Click **`Verify Chain Integrity`** in the card header (`GET /api/audit/verify`). An emerald banner confirms: *"Cryptographic Integrity Verified — All X audit records intact (SHA-256 chain unbroken)."* (If any row in SQLite is altered externally, a rose breach banner flags the exact broken record ID.)
   * Click **`Export CSV`** to download `landpulse-audit-logs.csv` with hashes included.

---

### B. Government Officer (District Collector / LAO)
1. **Sign In:** On `/login`, click **`2. Government Officer (District Collector / LAO)`** (routes to `/dashboard`).
2. **Explore District Queue & GIS Risk Map:**
   * On `/dashboard`, examine the **Bottleneck Breakdown Index** chart (`Legal Disputes`, `Compensation Lag`, `SIA & Stakeholder`, `Documentation`) and filter the **District Projects Table** by risk tier or search query.
   * Click **GIS Risk Map** (`/map`) in the sidebar to view color-coded corridor pins across Western/Southern India. Click any pin to open its slide-over sheet showing ML delay prediction, Eco-Health score, Valuation Anomaly alert (if flagged), and **`Open Full SHAP Explainability Report`**.
3. **Add a New Project Assessment (`/dashboard` → Modal):**
   * Click **`Add New Project Assessment`**.
   * Fill in project details (`Project Name`, `District`, `State`, `Project Type`, `Lifecycle Stage`, `Land Area`, `Affected Families`, `Compensation Disbursed %`, `Active Legal Disputes`, `Documentation Score %`, `SIA Stage Skipped?` switch, `District Circle Rate (INR/ha)`, `Approved Compensation (INR/ha)`) plus the **4 Eco-Health & Sustainability Parameters**:
     * `Wildlife Corridor Distance (km)`
     * `Agricultural / Irrigated Land (%)`
     * `Dust/Noise Pollution Risk Level` (`Low` / `Medium` / `High`)
     * `Near Water Body` (switch)
   * Watch the **Live XGBoost ML Risk Preview** update as you type, then click **`Save Assessment`**.
4. **Read SHAP Explainable AI & Eco-Health Advisor (`/projects/<id>`):**
   * Click **`SHAP`** on any project row to open `/projects/<id>`.
   * If flagged, read the red **Anti-Corruption Valuation & Compliance Anomaly Flagged** banner at the top comparing Official District Circle Rate vs. Approved Compensation Rate and deviation %.
   * Read the **Explainable AI (SHAP) Risk Driver Attribution** horizontal bar chart:
     * **Red/positive bars (`+`)** increase delay risk.
     * **Green/negative bars (`-`)** reduce delay risk.
   * Read **Automated Mitigation Recommendations** right next to the chart.
   * Scroll to the **Eco-Health & Nature Sustainability Advisor** card to review the **Eco-Sustainability Score (0–100)**, semantic Verdict Badge, and three structured blocks: **Animal & Wildlife Impact**, **Human Health Impact**, and **Recommended Ecological Mitigations**.
5. **Run What-If Simulations & Log Scenarios (`/simulator`):**
   * Click **What-If Simulator** in the sidebar (or **`Run What-If Simulation`** from a project's detail page).
   * Pick a **Target Infrastructure Project** from the dropdown.
   * Drag the 4 sliders (`Compensation Disbursed %`, `Active Legal Disputes`, `Documentation Completeness %`, `Stakeholder Responsiveness`). After a 250ms debounce, **`POST /api/ml/predict`** updates the **Simulated Risk Outcome** gauge, **Risk Score Delta**, **Delay Months Saved**, **Projected Category**, and **Live Policy Recommendations**.
   * Click **`Log Scenario`** to permanently record the simulation in the SHA-256 `audit_logs` table (`POST /api/audit-logs`), or **`Reset`** to return sliders to baseline.

---

### C. Public (Citizen / Affected Landowner)
1. **Sign In:** On `/login`, click **`3. Public (Citizen / Affected Landowner)`** (routes to `/dashboard`).
2. **Track Project Progress (`/dashboard` & `/map`):**
   * Use the **Citizen Transparency Tracker** search bar (search by project code like `MH-SAM-002` or district like `Pune` / `Kolhapur`) to view real-time **Compensation Disbursed %** and **Rehabilitation (R&R) Progress %** bars, or click **`View`** to inspect project details and Eco-Health ratings.
   * Visit **GIS Risk Map** (`/map`) to inspect spatial locations and corridor statuses.
3. **Check the Public Compensation Transparency Ledger (`/dashboard`):**
   * Scroll down to the **Public Compensation Transparency Ledger** card (`GET /api/public/ledger`).
   * Filter by district, state, project name, or project code to compare **Official Circle Rate (INR/ha)** vs. **Approved Rate (INR/ha)**, **Disbursed %**, and the **Fairness Status** badge (`Fair Parity` in green vs. `Flagged Anomaly` in red).
4. **Submit & Track Grievances (`/dashboard` → `/history`):**
   * In the **Submit Grievance / Feedback** card on `/dashboard`, select the project, choose a **Grievance Category** (e.g., `Compensation Dispute`, `Skipped SIA / Consent`, `Environmental / Water Impact`, `R&R Entitlement`, `Land Record / 7-12 Mismatch`, `Corruption / Bribery Allegation`), enter a **Subject Title** (min 4 chars) and **Details & Survey Number** (min 10 chars), and click **`Submit Grievance`**.
   * Click **My Grievances** (`/history`) in the sidebar to track live ticket statuses (`Submitted`, `Under Review`, `Investigating`, `Escalated`, `Resolved`, `Rejected`) and any **Officer Note**.
5. **Profile & Settings (`/profile`, `/settings`):**
   * All roles can update their name, district, department, phone, or password on `/profile` (`PUT /api/profile`), and toggle **Dark Mode** or risk display thresholds on `/settings`.

---

## 2. How the AI Predicts Land Acquisition Delay (`backend/ml_engine.py`)

LandPulse AI trains two **XGBoost** models on startup (if `.pkl` artifacts do not yet exist in `backend/artifacts/`) using a **2,000-row synthetic benchmark dataset** (`generate_synthetic_rfctlar_dataset`) modeled on India's **RFCTLARR Act, 2013** statutory workflows, evaluated on an 80/20 train/test split:
1. **`XGBClassifier`** (`n_estimators=130`, `max_depth=4`, `learning_rate=0.07`) → predicts binary delay likelihood (`is_delayed`).
2. **`XGBRegressor`** (`n_estimators=140`, `max_depth=4`, `learning_rate=0.07`) → predicts expected delay duration (`delay_months`).
3. **`shap.TreeExplainer`** (wrapped around `XGBClassifier`) → computes exact per-feature Shapley contributions for Explainable AI.

### Exact 14 Input Features (`FEATURE_COLUMNS`)

| # | Feature Column (`feature_key`) | Display Label | Type & Valid Range | Default / Derivation (if omitted) | Effect on Delay Risk |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `area_hectares` | Total Land Area (Hectares) | `float` (`> 0`, min clipped `1.0`; synthetic `25–4500`) | `500.0` | **Increases risk** when very large (`> 1500 ha`) |
| 2 | `acquired_pct` | Land Already Acquired (%) | `float` (`0.0 – 100.0`) | Derived from `(acquired_hectares / area_hectares) * 100` (`35.0` in CSV fallback) | **Decreases risk** strongly as acquisition progresses |
| 3 | `affected_families` | Project-Affected Families (PAFs) | `int` (`>= 0`; synthetic `20–12000`) | `0` (`750` in CSV fallback) | **Increases risk** via higher compensation & R&R load |
| 4 | `sia_completed` | RFCTLARR Sec 4 SIA Completed | `bool` / `int` (`0` or `1`) | `0` (`1` in CSV fallback) | **Decreases risk** (`sia_completed = 0` adds risk & ~`+3.8` mo) |
| 5 | `sia_skipped` | SIA Stage Bypassed / Skipped | `bool` / `int` (`0` or `1`) | `0` | **Strongly increases risk** (High Court writ stays; ~`+8.5` mo & more litigation) |
| 6 | `section_11_issued` | Sec 11 Preliminary Notification Issued | `bool` / `int` (`0` or `1`) | `0` (`1` in CSV fallback) | **Decreases risk** (unissued Sec 11 adds statutory delay) |
| 7 | `consent_percentage` | Landowner Consent (%) | `float` (`0.0 – 100.0`) | `0.0` (`68.0` in CSV fallback) | **Strongly decreases risk** above `70%`; low consent spikes litigation |
| 8 | `litigation_cases` | Active Court / LARR Litigation Cases | `int` (`>= 0`; synthetic `0–120`) | `0` (`10` in CSV fallback) | **Strongly increases risk** (`+0.048` log-odds & `+0.24` mo per case) |
| 9 | `pending_mutation_pct` | Pending 7/12 Land Mutations (%) | `float` (`0.0 – 100.0`) | `0.0` (`12.0` in CSV fallback) | **Increases risk** (unclear title records block disbursement) |
| 10 | `environmental_clearance_approved` | MoEFCC Environmental Clearance | `bool` / `int` (`0` or `1`) | `1` if `environmental_clearance_status` is `"Approved"` or `"Not Required"`, else `0` | **Decreases risk** (missing clearance delays forest/eco corridors) |
| 11 | `forest_land_pct` | Forest Land Share (%) | `float` (`0.0 – 100.0`) | `0.0` (`5.0` in CSV fallback) | **Increases risk**, especially when `environmental_clearance_approved = 0` |
| 12 | `wildlife_corridor_km` | Distance to Wildlife Corridor (km) | `float` (`>= 0.0`) | `10.0` (`8.0` in CSV fallback) | **Decreases risk** when farther; `< 3.0 km` adds NBWL clearance delay |
| 13 | `agricultural_land_pct` | Multi-Crop Agricultural Land (%) | `float` (`0.0 – 100.0`) | `0.0` (`40.0` in CSV fallback) | **Increases risk** when `> 70%` (RFCTLARR Sec 10 multi-crop restrictions) |
| 14 | `compensation_deviation_pct` | Compensation vs Circle Rate Deviation (%) | `float` (`-95.0` to `300.0`) | `((comp - circle) / circle) * 100` (`10.0` if rates absent) | **Increases risk** sharply if `< -15%` (protests/Sec 64 claims) and mildly if `> +30%` (vigilance audit) |

### How Inputs Become Predictions & SHAP Explanations (`predict_project_risk` & `explain_project_shap`)

1. **Delay Probability (`delay_probability` / `delay_probability_pct`):**
   `XGBClassifier.predict_proba(X_row)[0, 1]` outputs a probability `delay_prob` in `[0.0, 1.0]`, returned both as a decimal (`0–1`) and percentage (`delay_prob * 100`).
2. **Estimated Delay in Months (`predicted_delay_months`):**
   `XGBRegressor.predict(X_row)[0]` outputs expected delay duration in months, clamped to `>= 0.0` and rounded to 1 decimal place.
3. **Composite Risk Score (`risk_score`, 0–100):**
   Blends delay likelihood (78% weight) with delay severity normalized over a 36-month horizon (22% weight):
   $$\text{severity\_component} = \min\!\left(100,\; \frac{\text{predicted\_delay\_months}}{36.0} \times 100\right)$$
   $$\text{risk\_score} = \text{round}\!\Big(0.78 \times (\text{delay\_prob} \times 100) + 0.22 \times \text{severity\_component},\; 1\Big)$$
   Backend severity labels: `Critical` (`>= 70`), `High` (`50–69.9`), `Moderate` (`30–49.9`), `Low` (`< 30`). *(UI badges default to Low `< 40`, Medium `40–69`, High `>= 70`, configurable in `/settings`.)*
4. **SHAP Feature Contributions (`GET /api/ml/explain/{project_id}`):**
   `shap.TreeExplainer(classifier)` computes each feature's exact Shapley log-odds contribution `shap_value` relative to the model baseline `base_risk_probability`. Contributions are normalized into relative importance percentages:
   $$\text{impact\_pct}_i = \frac{|\text{shap}_i|}{\sum_j |\text{shap}_j|} \times 100$$
   * `direction = "positive"` (`shap_value >= 0`): **Increases Delay Risk** (shown as positive red bar).
   * `direction = "negative"` (`shap_value < 0`): **Reduces Delay Risk** (shown as negative green bar).
   * Drivers are sorted descending by `|shap_value|` and paired with RFCTLARR policy mitigations.

### Exact CSV Format for Admin Retraining (`POST /api/ml/retrain`)
When uploading a `.csv` file in **Model Ops & Retraining**:
* **Required Target Column(s):** The CSV **must include at least one** of:
  * `is_delayed` (`0` or `1`, thresholded at `>= 0.5`)
  * `delay_months` (numeric months, clipped `0.0–60.0`)
  *(If only `delay_months` is provided, the backend derives `is_delayed = 1` when `delay_months >= 3.0`, else `0`. If only `is_delayed` is provided, `delay_months` defaults to `9.0` for `1` and `1.0` for `0`.)*
* **Feature Columns (exact header names):**
  `area_hectares`, `acquired_pct`, `affected_families`, `sia_completed`, `sia_skipped`, `section_11_issued`, `consent_percentage`, `litigation_cases`, `pending_mutation_pct`, `environmental_clearance_approved`, `forest_land_pct`, `wildlife_corridor_km`, `agricultural_land_pct`, `compensation_deviation_pct`
* **Supported Raw Aliases (auto-converted if direct column is omitted):**
  * `acquired_hectares` + `area_hectares` → computes `acquired_pct`
  * `environmental_clearance_status` (`"Approved"` / `"Not Required"` → `1`, others → `0`) → computes `environmental_clearance_approved`
  * `circle_rate_per_hectare` + `compensation_per_hectare` → computes `compensation_deviation_pct`
  * Any omitted optional feature column is automatically filled with RFCTLARR defaults (`area_hectares=500.0`, `acquired_pct=35.0`, `affected_families=750`, `sia_completed=1`, `sia_skipped=0`, `section_11_issued=1`, `consent_percentage=68.0`, `litigation_cases=10`, `pending_mutation_pct=12.0`, `environmental_clearance_approved=1`, `forest_land_pct=5.0`, `wildlife_corridor_km=8.0`, `agricultural_land_pct=40.0`, `compensation_deviation_pct=10.0`).

---

## 3. Eco-Health & Anti-Corruption Rules

### A. Eco-Health & Nature Sustainability Advisor (`backend/eco_health.py`)
Every project starts with **`eco_sustainability_score = 100.0`** and receives deterministic deductions across **4 ecological parameters**:

| Ecological Input | Exact Condition / Threshold | Score Deduction | Severity Level | Triggered Mandatory Advisories |
| :--- | :--- | :---: | :--- | :--- |
| `wildlife_corridor_km` | `< 1.0 km` | **-36** | `Critical` | Elevated wildlife overpasses/underpasses every 1.5 km (WII), 4m acoustic & light-shield barriers, zero night work (6 PM–6 AM), NBWL Standing Committee clearance |
| `wildlife_corridor_km` | `1.0 to < 3.0 km` | **-24** | `High` | Wildlife underpasses/culverts & acoustic noise barriers, funnel fencing, speed-calming eco-bridges, quarterly camera-trap monitoring |
| `wildlife_corridor_km` | `3.0 to < 7.0 km` | **-10** | `Moderate` | Vegetative green-belt buffer, noise `< 55 dB(A)` during breeding seasons |
| `wildlife_corridor_km` | `>= 7.0 km` | **0** | `Low` | Standard avenue plantation & native compensatory planting |
| `pollution_risk_level` | `"High"` | **-22** | `High` *(or `Critical` if `near_water_body=True`)* | Continuous real-time CAAQMS AQI (PM2.5/PM10) monitoring + misting, 50m–100m settlement dust/acoustic buffer, covered haulage, wheel-washing bays |
| `pollution_risk_level` | `"Medium"` | **-11** | `Moderate` *(or `High` if `near_water_body=True`)* | Same CPCB dust/AQI/buffer controls |
| `pollution_risk_level` | `"Low"` | **0** | `Low` | Baseline CPCB air logs & worker PPE |
| `near_water_body` | `True` | **-18** | Escalates Human Health severity | Silt traps, oil-water separators, storm-water retention bunds, no spoil/batching within 100m of HFL riparian zone, monthly TDS/turbidity/heavy-metal village well testing, State Wetland Authority NOC |
| `agricultural_land_pct` | `> 75.0%` | **-24** | `Critical` | RFCTLARR Section 10 multi-crop audit / barren-parcel realignment check, preserve top 30cm topsoil, micro-irrigation siphons |
| `agricultural_land_pct` | `50.0% – 75.0%` | **-15** | `High` | Restore field channels & farm-access service roads, combine cash payout with skill/non-farm R&R grants (also triggers Sec 10 advisory `> 50%`) |
| `agricultural_land_pct` | `25.0% to < 50.0%` | **-7** | `Moderate` | Natural watershed drainage culverts across holdings |
| `agricultural_land_pct` | `< 25.0%` | **0** | `Low` | Standard topsoil erosion bunds |

**Nature Sustainability Verdict (`sustainability_verdict`):**
1. **`Unsustainable - Realignment Recommended`** (Rose) if `eco_sustainability_score < 40.0` **OR** (`wildlife_corridor_km < 1.5` **AND** `pollution_risk_level == "High"` **AND** `near_water_body == True`).
2. **`Needs Mitigation`** (Amber) if not Unsustainable AND any of: `eco_sustainability_score < 70.0`, `wildlife_corridor_km < 3.0`, `near_water_body == True`, `pollution_risk_level == "High"`, or `agricultural_land_pct > 70.0`.
3. **`Sustainable`** (Emerald) otherwise.

---

### B. Anti-Corruption Valuation Anomaly Detector (`backend/anti_corruption.py`)
Whenever a project is seeded, created, or updated, `evaluate_valuation_anomaly()` computes:
$$\text{deviation\_pct} = \text{round}\!\left(\frac{\text{compensation\_per\_hectare} - \text{circle\_rate\_per\_hectare}}{\text{circle\_rate\_per\_hectare}} \times 100,\; 2\right)$$

A project is automatically marked **`corruption_flag = true`** with a detailed `anomaly_reason` if **any** of these rules trigger:
1. **Upward Valuation Anomaly (`deviation_pct > +30.0%`):** Compensation exceeds the district Circle Rate by more than 30% (flags potential award inflation / collusion for CAG & vigilance parity audit).
2. **Downward Valuation Anomaly (`deviation_pct < -30.0%`):** Compensation is more than 30% below the district Circle Rate (flags coercive underpayment violating RFCTLARR Section 26).
3. **Skipped SIA Stage (`sia_skipped == True`):** Mandatory Social Impact Assessment under RFCTLARR Section 4 was bypassed.

*(All projects' Circle Rates vs. Approved & Disbursed rates are exposed citizen-safely on `GET /api/public/ledger`.)*

---

### C. SHA-256 Tamper-Evident Audit Chain (`backend/anti_corruption.py`)
* **Genesis Hash:** `"0" * 64` (64 zeros) for the very first record.
* **Hash Formula (`compute_audit_hash`):** Every `audit_logs` entry stores `prev_hash` (the previous record's `record_hash`) and computes:
  ```text
  SHA-256( "{prev_hash}|{timestamp}|{user_role}|{action}|{project_id_or_NONE}|{details}" )
  ```
* **Append-Only Immutability:** `PUT`, `PATCH`, and `DELETE` on `/api/audit-logs/{id}` are blocked at the API level with HTTP `403 Forbidden`.
* **Live Verification (`GET /api/audit/verify`):** Iterates through all rows in `audit_logs` ordered by `id ASC`, verifies `row.prev_hash == expected_prev_hash` and recomputes `SHA-256(...) == row.record_hash`. Any manual SQLite edit or deleted middle row immediately breaks the chain and returns `{ valid: false, broken_at_id: <row.id> }`.

---

## 4. 5-Minute Viva Demo Script

Follow this exact sequence in front of examiners to showcase every module live end-to-end.

### Minute 0:00 – 1:00 | Officer Login, Project Creation, Eco-Health & Valuation Anomaly
1. Open `/login` and click **`2. Government Officer (District Collector / LAO)`**.
2. On `/dashboard`, click **`Add New Project Assessment`** and enter these exact test values:
   * **Project Name:** `Satara Agro-Corridor Bypass`
   * **District:** `Satara` | **State:** `Maharashtra`
   * **Project Type:** `Highway` | **Lifecycle Stage:** `SIA`
   * **Land Area (Hectares):** `1800` | **Affected Families:** `3200`
   * **Compensation Disbursed (%):** `20` | **Active Legal Disputes:** `35` | **Documentation Score (%):** `40`
   * **SIA Stage Skipped?:** **ON**
   * **District Circle Rate (INR/ha):** `5000000`
   * **Approved Compensation (INR/ha):** `3000000` *(creates a **-40.0%** under-valuation anomaly!)*
   * **Wildlife Corridor Distance (km):** `1.2`
   * **Agricultural / Irrigated Land (%):** `82`
   * **Dust/Noise Pollution Risk Level:** `High`
   * **Near Water Body:** **ON**
3. Point out the **Live XGBoost ML Risk Preview** updating inside the modal, then click **`Save Assessment`**.
4. Point out the newly created row in the **District Projects Table** carrying both a High-Risk badge and the rose **`Valuation Anomaly`** badge.

### Minute 1:00 – 2:30 | Explainable AI (SHAP), Anomaly Banner & Eco-Health Warning
1. Click **`SHAP`** on **`Satara Agro-Corridor Bypass`** (opens `/projects/<id>`).
2. Show the red **Anti-Corruption Valuation & Compliance Anomaly Flagged** banner displaying Official Circle Rate (`₹50,00,000 / ha`), Approved Rate (`₹30,00,000 / ha`), Deviation (`-40.0%`), and both triggered reasons (underpayment + skipped SIA).
3. Show the **Explainable AI (SHAP) Risk Driver Attribution** chart — highlight the top positive red bars (e.g., *SIA Stage Bypassed*, *Active Court / LARR Litigation Cases*, *Landowner Consent %*, *Compensation vs Circle Rate Deviation*) and read the **Automated Mitigation Recommendations**.
4. Scroll down to the **Eco-Health & Nature Sustainability Advisor** card:
   * Show the score dropping to `12.0/100` (well below `40`) with the rose verdict **`Unsustainable - Realignment Recommended`**.
   * Point out the **Animal & Wildlife Impact** (`Critical`, mandating WII wildlife overpasses, 4m acoustic barriers, NBWL clearance) and **Human Health Impact** (`Critical`, mandating CAAQMS AQI monitoring, 100m riparian/settlement buffers, silt traps).

### Minute 2:30 – 3:30 | Live What-If Simulation & Risk Reduction
1. Click **`Run What-If Simulation`** in the top-right (opens `/simulator`).
2. Select **`Satara Agro-Corridor Bypass`** (or **`Nagpur-Goa Shaktipeeth Expressway`**) from **Target Infrastructure Project**.
3. Move the 4 policy sliders to simulate Collector intervention:
   * **Compensation Disbursed (%):** `85%`
   * **Active Legal Disputes:** `3`
   * **Documentation Completeness (%):** `92%`
   * **Stakeholder Responsiveness:** `9/10`
4. Wait ~0.3s and show the **Simulated Risk Outcome** gauge drop sharply, turning **Risk Score Delta** green (`-XX pts`) and showing positive **Delay Months Saved**.
5. Click **`Log Scenario`** to write the simulation into the SHA-256 audit chain.

### Minute 3:30 – 4:20 | Admin Dashboard, Bug Fixes & SHA-256 Chain Verification
1. Click **Sign Out** in the sidebar bottom-left, then on `/login` click **`1. Admin (System & ML Administrator)`**.
2. On `/dashboard`, point out:
   * **District-wise Delay Trend (Months)** showing full, angled, readable district names with rich tooltips.
   * **High-Risk Projects Requiring Intervention** showing only corridors with `Risk Score >= 70`.
   * *(Optional if you have a sample `.csv` ready with `delay_months` / `is_delayed`)*: attach it in **Model Ops & Retraining** and click **`Retrain Model`** to watch metrics update live.
3. Open **History & Audit Logs** (`/history`). Point out the **`SHA-256 Hash`** column showing the newly logged `SIMULATION` and `PROJECT_CREATED` hashes, then click **`Verify Chain Integrity`** to show the emerald **"Cryptographic Integrity Verified"** banner.

### Minute 4:20 – 5:00 | Public Citizen Transparency Ledger & Grievance Submission
1. Sign out and click **`3. Public (Citizen / Affected Landowner)`** on `/login`.
2. On `/dashboard`, scroll to the **Public Compensation Transparency Ledger**, search `Satara` (or `Sehore` / `Bengaluru`), and show how citizens can compare **Official Circle Rate** vs. **Approved Rate** and spot **`Flagged Anomaly`** vs. **`Fair Parity`** projects.
3. Submit a quick grievance in **Submit Grievance / Feedback** (select `Satara Agro-Corridor Bypass`, Category `Compensation Dispute`, Title `Below Circle Rate Award Appeal`, Description `Award is 40% below district Circle Rate without SIA hearing.`), then open **My Grievances** (`/history`) to show the live `Submitted` tracking ticket (`GRV-2026-...`).
