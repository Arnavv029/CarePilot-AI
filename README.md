# CarePilot AI — Smart Healthcare Navigator & Intelligent Medical Cost Optimization Platform

Full-stack healthcare navigation, ML-powered cost estimation, hospital comparison, government schemes discovery, health insurance comparison, doctor & home lab booking, and Gemini AI bilingual assistant built with **React + Vite + Tailwind CSS** (`client/`) and **Django + Django REST Framework** (`backend/`).

## Project Structure

```text
Healthcare_Project/
├── backend/                          # Self-contained production Django + ML backend
│   ├── config/                       # Settings, URLs (API + integrated SPA fallback), WSGI
│   ├── accounts/                     # Token auth, registration, profile
│   ├── chat/                         # Gemini AI text & voice assistant (EN / हिन्दी)
│   ├── navigator/                    # Bhopal hospitals, doctors, labs, appointments, cost & comparison ML
│   │   ├── ml_artifacts/             # Server-bundled ML models & pricing dataset (deploy-ready)
│   │   │   ├── multiple_linear_regression.joblib
│   │   │   ├── hospital_model_metrics.json
│   │   │   ├── random_forest_cost_model.joblib
│   │   │   ├── cost_model_metrics.json
│   │   │   └── synthetic_hospital_cost_dataset.csv
│   │   └── services/                 # ML loaders & pricing services
│   ├── carehub/                      # Personalized Healthcare Planning, budgets, reminders, profile
│   ├── schemes/                      # Government Healthcare Schemes catalog, matcher, saved schemes
│   ├── insurance/                    # Health Insurance catalog, matcher, comparison, Bhopal hospitals
│   ├── Procfile                      # Gunicorn process definition
│   ├── requirements.txt              # Python + ML + production server dependencies
│   └── .env.example                  # Backend environment variable template
├── client/                           # React 19 + Vite + Tailwind CSS frontend
│   ├── public/                       # Logo, hero image, official scheme & insurance logos
│   ├── src/                          # Modular React views & API client
│   └── .env.example
├── Ml_Models/                        # Training notebooks/scripts for hospital comparison model
├── Cost_Estimater_Model/             # Training scripts & raw dataset for medical cost estimator model
├── build.sh                          # Single-service build script (Render / Railway / VPS)
├── render.yaml                       # Render Blueprint (Web Service + PostgreSQL)
├── Dockerfile                        # Multi-stage production container (Vite + Django + ML)
└── .dockerignore
```

## Quick Start (Local Development)

### 1. Backend (Django + ML Models + Gemini API)

```powershell
cd backend
.\venv\Scripts\Activate.ps1
copy .env.example .env   # Fill GEMINI_API_KEY and optional RAZORPAY_* keys
python manage.py migrate
python manage.py seed_healthcare_data
python manage.py seed_schemes
python manage.py seed_insurance
python manage.py runserver
```

Backend runs at `http://127.0.0.1:8000`.

### 2. Frontend (React + Vite + Tailwind CSS)

```powershell
cd client
npm install
npm run dev
```

Frontend runs at `http://localhost:5173` (proxying `/api` to Django).

## Production Deployment

Both ML models (`multiple_linear_regression.joblib` and `random_forest_cost_model.joblib`) and `synthetic_hospital_cost_dataset.csv` are bundled inside `backend/navigator/ml_artifacts/`, so the backend deploys cleanly without depending on external folders or files >100 MB.

### Option A: Render (using `render.yaml`)

1. Push the repository to GitHub/GitLab.
2. Create a new **Blueprint** on Render pointing to `render.yaml`.
3. Provide secret env vars (`GEMINI_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`).
4. Render runs `bash build.sh` (installs Python packages, builds React into `backend/frontend_build/`, runs `collectstatic`, `migrate`, and seeds Bhopal hospitals/schemes/insurance) and starts Gunicorn serving both `/api/*` and the React SPA from one origin.

### Option B: Docker (`Dockerfile`)

```bash
docker build -t carepilot-ai .
docker run -p 8000:8000 \
  -e SECRET_KEY="change-me" \
  -e GEMINI_API_KEY="your-key" \
  carepilot-ai
```

### Option C: Split Deployment (Vercel/Netlify Frontend + Render/Railway Backend)

- Deploy `backend/` with `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --timeout 120` and set `CORS_ALLOWED_ORIGINS` + `CSRF_TRUSTED_ORIGINS` to your frontend domain.
- Deploy `client/` with `VITE_API_BASE_URL=https://your-backend-domain/api`.
