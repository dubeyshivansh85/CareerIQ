# CareerIQ — AI Career Intelligence & Pivot Coach

> A unified, profile-driven AI career coaching platform that connects resume analysis, skill-gap detection, personalized learning roadmaps, portfolio projects, mock interviews, and application tracking around a single candidate profile.

**Live Demo:** [https://careeriq-1.onrender.com](https://careeriq-1.onrender.com)

---

## Core Modules

- **Unified Candidate Profile** — Extracts technical skills, role, education, and experience from uploaded resumes (PDF/DOCX/TXT) and keeps every module synchronized.
- **Career Fit & Skill Gap Analysis** — Compares your resume against target job descriptions to surface matched, missing, and transferable skills with a match score.
- **Dynamic Learning Roadmap** — Generates 2–7 week study plans calibrated to your daily hours and missing skills, with interactive task tracking.
- **Portfolio Project Recommendations** — Suggests role-specific projects (AI/ML, Backend, Full-Stack) mapped directly to the skills they prove and gaps they close.
- **Mock Interview** — Generates role-tailored technical questions and evaluates answers on a 4-pillar rubric (*Technical Accuracy, Relevance, Completeness, Clarity*).
- **Application Tracker** — Tracks applications, statuses, job descriptions, and URLs, feeding real metrics back into the Dashboard.

---

## Tech Stack

- **Frontend:** React, TypeScript, Vite, React Router
- **Backend:** FastAPI, SQLModel, SQLite / PostgreSQL
- **AI:** Google Gemini (`google-genai`) with deterministic fallbacks

---

## Local Setup

### 1. Backend
```bash
cd backend
pip install -r requirements.txt
# Create backend/.env with: GEMINI_API_KEY=your_key_here
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

---

## Deployment

Includes a multi-stage `Dockerfile` that builds the Vite frontend and serves both the static SPA and FastAPI `/api` routes from a single container.
