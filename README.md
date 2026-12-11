# CareerIQ — AI Career Intelligence & Pivot Coach

🔗 **[Live Demo](https://careeriq-1-794z.onrender.com)**

A full-stack AI career coaching platform that unifies resume parsing, skill-gap analysis, personalized learning roadmaps, portfolio recommendations, mock interviews, and application tracking around a single persistent candidate profile.

## Problem

Most career tools operate in isolated silos — a resume analyzer doesn't inform interview prep, and portfolio suggestions ignore actual skill gaps. CareerIQ solves this by maintaining a unified candidate profile in SQLite/PostgreSQL so every module adapts to the user's real skills, target role, and job descriptions.

## Setup

### Backend

```bash
cd backend
pip install -r requirements.txt
```

Create `backend/.env` with your Gemini API key:

```env
GEMINI_API_KEY=your_gemini_api_key
```

### Frontend

```bash
cd frontend
npm install
```

## Running locally

Start the FastAPI backend:

```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

Start the Vite dev server (proxies `/api/*` to `http://localhost:8000`):

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173`.

## Architecture & Approach

- **Unified Candidate Profile:** Uploading a resume (`PDF`, `DOCX`, or `TXT`) extracts plain text and technical skills, infers candidate metadata (role, education, experience level, categorized skills), and persists a shared `Profile` record. Running Career Fit Analysis updates the target role, matched/missing/transferable skills, and match percentage across all modules.
- **Skill Normalization & Transferable Matching:** Normalizes skill aliases (e.g., `sklearn` → `Scikit-Learn`, `k8s` → `Kubernetes`) and maps prerequisite relationships (e.g., `Machine Learning` + `Python` → transferable toward `Deep Learning`).
- **Dynamic Learning Roadmap:** Generates 2–7 week study plans calibrated to daily study hours (1–6 hrs/day) and missing skills using Google Gemini (`google-genai`), with a deterministic structured fallback when API quota is unavailable.
- **Role-Adaptive Portfolio & Mock Interviews:** Portfolio recommendations and interview questions dynamically adapt to the candidate's target domain (e.g., AI/ML vs. Backend Engineering) rather than using static defaults. Interview answers are scored on a 4-pillar rubric (*Technical Accuracy*, *Relevance*, *Completeness*, *Clarity*).
- **Single-Container Production Serving:** A multi-stage `Dockerfile` builds `frontend/dist` and serves both the React SPA and FastAPI `/api` routes from one Uvicorn process (`SERVE_STATIC=true`).

## Screenshots

### Dashboard
![Dashboard](screenshots/dashboard.jpg)

### Career Fit & Skill Gap Analysis
![Career Analysis](screenshots/career-analysis.jpg)

### Adaptive Learning Roadmap
![Learning Roadmap](screenshots/learning-roadmap.jpg)

### Strategic Portfolio Recommendations
![Portfolio Projects](screenshots/portfolio-projects.jpg)

### AI Mock Technical Interview
![Mock Interview](screenshots/mock-interview.jpg)

### Application Tracker
![Application Tracker](screenshots/application-tracker.jpg)

## Modules

| Module | Purpose |
|---|---|
| **Dashboard** | Real-time readiness score, skill match %, application stats, and recent activity |
| **Career Analysis** | Resume upload + job description skill-gap comparison |
| **Learning Roadmap** | Customizable 2–7 week curriculum with interactive task progress |
| **Portfolio Projects** | Role-specific project ideas mapped to skills demonstrated and gaps closed |
| **Mock Interview** | Role-tailored technical questions with 4-pillar rubric evaluation |
| **Application Tracker** | CRUD tracker for companies, roles, statuses, job URLs, and descriptions |

## Limitations & future work

- **Single-user mode:** Currently operates with a default `user_id=1` profile without authentication or multi-tenant isolation.
- **Ephemeral storage on free hosting:** On free container tiers (e.g., Render), local SQLite (`career_iq.db`) resets on redeploys; connecting a managed PostgreSQL `DATABASE_URL` (Neon/Supabase) enables persistent storage.
- **Gemini free-tier quota:** Heavy usage can hit rate limits (`429 RESOURCE_EXHAUSTED`), automatically falling back to deterministic templates.

## Tech stack

Python, FastAPI, SQLModel, SQLite / PostgreSQL, Google Gemini (`google-genai`), React, TypeScript, Vite, Docker.

## Project structure

```
├── Dockerfile                   # Multi-stage Node + Python production build
├── screenshots/                 # App UI screenshots
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI routes, /api router, SPA static serving
│   │   ├── models.py            # SQLModel database schemas
│   │   ├── database.py          # Engine config & SQLite schema migrations
│   │   ├── gemini_service.py    # google-genai client with model fallbacks
│   │   └── utils.py             # Resume parsing, skill extraction & comparison
│   ├── tests/                   # Pytest API & candidate profile integration tests
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── api.ts               # VITE_API_URL helper
    │   ├── components/          # Sidebar, ResumeUpload, JobForm, AnalysisResult
    │   └── pages/               # Dashboard, Analysis, Roadmap, Portfolio, Interview, Tracker
    └── vite.config.ts
```
