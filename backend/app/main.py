from contextlib import asynccontextmanager
from datetime import datetime, timezone
import json
import os
import re
import tempfile
from pathlib import Path
from typing import Any, Dict, List, Optional, Union

from fastapi import APIRouter, Depends, FastAPI, File, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlmodel import Session, select

from .database import get_session, init_db
from .gemini_service import generate_text
from .models import (
    Interview,
    JobApplication,
    JobDescription,
    LearningRoadmap,
    Profile,
    ProjectRec,
    Resume,
    SkillGapAnalysis,
    User,
    utc_now,
)
from .utils import compare_skills, extract_profile_metadata, extract_skills, extract_text_from_file

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield

app = FastAPI(title="Career IQ API", lifespan=lifespan)

# CORS – configurable via ALLOWED_ORIGINS comma-separated env var
_raw_origins = os.getenv("ALLOWED_ORIGINS", "*").strip()
_cors_origins = [o.strip() for o in _raw_origins.split(",") if o.strip()] if _raw_origins != "*" else ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=_cors_origins != ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

router = APIRouter()

@router.get("/health")
def health_check():
    return {"status": "ok"}

# ---------------------------------------------------------------------------
# Unified Candidate Career Profile Helpers
# ---------------------------------------------------------------------------
def _ensure_default_user(session: Session, user_id: int = 1) -> User:
    user = session.get(User, user_id)
    if not user:
        user = User(id=user_id, email=f"candidate_{user_id}@career-iq.ai", hashed_pw="placeholder_hash")
        session.add(user)
        session.commit()
        session.refresh(user)
    return user

def get_or_create_unified_profile(session: Session, user_id: int = 1) -> Profile:
    _ensure_default_user(session, user_id)
    profile = session.exec(select(Profile).where(Profile.user_id == user_id)).first()
    if not profile:
        profile = Profile(
            user_id=user_id,
            candidate_name="Candidate",
            target_role="Software Engineer",
            current_role="Technical Professional",
        )
        session.add(profile)
        session.commit()
        session.refresh(profile)

    # Sync latest resume data if profile skills or resume_text are empty
    resumes = session.exec(select(Resume).where(Resume.user_id == user_id).order_by(Resume.id.desc())).all()
    latest_resume = next((r for r in resumes if r.extracted_skills and r.extracted_skills != "[]"), None)
    if not latest_resume and resumes:
        latest_resume = resumes[0]

    if latest_resume and (not profile.technical_skills or profile.technical_skills == "[]" or not profile.resume_text):
        profile.resume_text = latest_resume.text or ""
        try:
            skills = json.loads(latest_resume.extracted_skills or "[]")
            skill_names = [s["name"] for s in skills if isinstance(s, dict) and "name" in s]
            profile.technical_skills = json.dumps(skill_names)
            meta = extract_profile_metadata(latest_resume.text, skills)
            if not profile.candidate_name or profile.candidate_name == "Candidate":
                profile.candidate_name = meta["candidate_name"]
            if not profile.current_role or profile.current_role == "Technical Professional":
                profile.current_role = meta["current_role"]
            if not profile.summary:
                profile.summary = meta["summary"]
            if not profile.education:
                profile.education = meta["education"]
            if not profile.experience_level:
                profile.experience_level = meta["experience_level"]
            profile.programming_languages = json.dumps(meta["programming_languages"])
            profile.data_science_ai_skills = json.dumps(meta["data_science_ai_skills"])
            profile.frameworks_libraries = json.dumps(meta["frameworks_libraries"])
            profile.tools_technologies = json.dumps(meta["tools_technologies"])
            profile.experience_projects = json.dumps(meta["projects"])
        except Exception:
            pass

    # Sync latest skill gap analysis if available
    latest_gap = session.exec(
        select(SkillGapAnalysis).where(SkillGapAnalysis.user_id == user_id).order_by(SkillGapAnalysis.id.desc())
    ).first()
    if latest_gap:
        if latest_gap.target_role and (not profile.target_role or profile.target_role == "Software Engineer"):
            profile.target_role = latest_gap.target_role
        profile.matched_skills = latest_gap.matched_skills or "[]"
        profile.missing_skills = latest_gap.missing_skills or "[]"
        profile.partial_skills = latest_gap.partial_skills or "[]"
        profile.match_percentage = latest_gap.match_percentage or 0.0
        profile.latest_analysis_id = latest_gap.id

    session.add(profile)
    session.commit()
    session.refresh(profile)
    return profile

def _serialize_profile(profile: Profile) -> dict:
    return {
        "id": profile.id,
        "user_id": profile.user_id,
        "candidate_name": profile.candidate_name or "Candidate",
        "current_role": profile.current_role or "Technical Professional",
        "target_role": profile.target_role or "Software Engineer",
        "experience_level": profile.experience_level or "Mid-Level",
        "summary": profile.summary or "",
        "education": profile.education or "",
        "technical_skills": json.loads(profile.technical_skills or "[]"),
        "programming_languages": json.loads(profile.programming_languages or "[]"),
        "data_science_ai_skills": json.loads(profile.data_science_ai_skills or "[]"),
        "frameworks_libraries": json.loads(profile.frameworks_libraries or "[]"),
        "tools_technologies": json.loads(profile.tools_technologies or "[]"),
        "experience_projects": json.loads(profile.experience_projects or "[]"),
        "matched_skills": json.loads(profile.matched_skills or "[]"),
        "missing_skills": json.loads(profile.missing_skills or "[]"),
        "partial_skills": json.loads(profile.partial_skills or "[]"),
        "match_percentage": profile.match_percentage,
        "latest_job_description": profile.latest_job_description or "",
        "latest_analysis_id": profile.latest_analysis_id,
        "has_profile": bool(profile.technical_skills and profile.technical_skills != "[]"),
        "updated_at": profile.updated_at.isoformat() if profile.updated_at else None,
    }

class ProfileUpdateRequest(BaseModel):
    candidate_name: Optional[str] = None
    target_role: Optional[str] = None
    current_role: Optional[str] = None
    summary: Optional[str] = None
    experience_level: Optional[str] = None
    education: Optional[str] = None
    technical_skills: Optional[Union[List[str], str]] = None
    programming_languages: Optional[Union[List[str], str]] = None
    data_science_ai_skills: Optional[Union[List[str], str]] = None
    frameworks_libraries: Optional[Union[List[str], str]] = None
    tools_technologies: Optional[Union[List[str], str]] = None
    missing_skills: Optional[Union[List[str], str]] = None
    matched_skills: Optional[Union[List[str], str]] = None
    partial_skills: Optional[Union[List[str], str]] = None
    match_percentage: Optional[float] = None

@router.get("/candidate_profile")
def get_candidate_profile(user_id: int = 1, session: Session = Depends(get_session)):
    profile = get_or_create_unified_profile(session, user_id=user_id)
    return _serialize_profile(profile)

@router.put("/candidate_profile")
def update_candidate_profile(req: ProfileUpdateRequest, user_id: int = 1, session: Session = Depends(get_session)):
    profile = get_or_create_unified_profile(session, user_id=user_id)
    for field, val in req.model_dump(exclude_unset=True).items():
        if val is not None:
            if isinstance(val, (list, dict)):
                val = json.dumps(val)
            setattr(profile, field, val)
    profile.updated_at = datetime.now(timezone.utc)
    session.add(profile)
    session.commit()
    session.refresh(profile)
    return _serialize_profile(profile)

# ---------------------------------------------------------------------------
# Dashboard (Fully Query-Driven & Unified)
# ---------------------------------------------------------------------------
@router.get("/dashboard")
def get_dashboard(user_id: int = 1, session: Session = Depends(get_session)):
    profile = get_or_create_unified_profile(session, user_id=user_id)
    p_data = _serialize_profile(profile)

    # 1. Real applications metrics
    applications = session.exec(
        select(JobApplication).where(JobApplication.user_id == user_id).order_by(JobApplication.id.desc())
    ).all()
    total_apps = len(applications)
    active_interviews = sum(1 for a in applications if (a.status or "").lower() in ["interview", "interviewing"])
    offers_received = sum(1 for a in applications if (a.status or "").lower() in ["offer", "offered"])
    recent_apps = [
        {
            "id": a.id,
            "company": a.company,
            "role": a.role,
            "status": a.status or "Applied",
            "applied_at": a.applied_at.isoformat() if a.applied_at else "",
            "job_url": a.job_url,
        }
        for a in applications[:4]
    ]

    # 2. Latest Mock Interview evaluation score
    interviews = session.exec(
        select(Interview).where(Interview.user_id == user_id).order_by(Interview.id.desc())
    ).all()
    latest_interview = interviews[0] if interviews else None
    interview_score = None
    interview_feedback = None
    if latest_interview and latest_interview.score:
        try:
            score_data = json.loads(latest_interview.score)
            if isinstance(score_data, dict):
                interview_score = score_data.get("overall_score")
                interview_feedback = score_data.get("feedback") or score_data.get("clarity")
        except Exception:
            pass

    # 3. Latest Learning Roadmap metrics
    latest_roadmap = session.exec(
        select(LearningRoadmap).where(LearningRoadmap.user_id == user_id).order_by(LearningRoadmap.id.desc())
    ).first()
    roadmap_weeks = latest_roadmap.duration_weeks if latest_roadmap else 4
    roadmap_tasks_count = 0
    if latest_roadmap and latest_roadmap.roadmap_json:
        try:
            parsed_rm = json.loads(latest_roadmap.roadmap_json)
            if isinstance(parsed_rm, list):
                for w in parsed_rm:
                    ts = w.get("tasks", [])
                    roadmap_tasks_count += len(ts) if isinstance(ts, list) else 1
        except Exception:
            pass

    # 4. Recommended projects for candidate
    recent_recs = session.exec(
        select(ProjectRec).where(ProjectRec.user_id == user_id).order_by(ProjectRec.id.desc())
    ).all()
    recommended_projects = []
    for rec in recent_recs[:3]:
        skills_demo = []
        try:
            skills_demo = json.loads(rec.skills_demonstrated or "[]")
        except Exception:
            pass
        recommended_projects.append({
            "title": rec.title,
            "description": rec.description,
            "difficulty": rec.difficulty or "Intermediate",
            "skills": skills_demo if skills_demo else ["Target Skill"],
        })

    # If no stored recommendations yet, provide 2 targeted preview cards matching target role
    if not recommended_projects:
        is_ai_role = any(
            kw in (profile.target_role or "").lower()
            for kw in ["data", "ai", "ml", "machine learning", "intelligence"]
        )
        if is_ai_role:
            recommended_projects = [
                {
                    "title": "Predictive Churn Modeling & Feature Pipeline",
                    "description": "Production ensemble classifier evaluating customer lifecycle behavior with Scikit-Learn and Pandas.",
                    "difficulty": "Intermediate",
                    "skills": ["Python", "Pandas", "Scikit-Learn"],
                },
                {
                    "title": "NLP Sentiment Analysis & Semantic Search",
                    "description": "Transformer-powered text classification and semantic document search pipeline.",
                    "difficulty": "Advanced",
                    "skills": ["Machine Learning", "NLP", "Deep Learning"],
                },
            ]
        else:
            recommended_projects = [
                {
                    "title": "Cloud-Native Distributed Task Queue",
                    "description": "Asynchronous task queue leveraging Redis pub/sub and containerized worker processes.",
                    "difficulty": "Advanced",
                    "skills": ["Python", "FastAPI", "Docker"],
                },
                {
                    "title": "Microservices Observability Telemetry Hub",
                    "description": "High-throughput metric streaming and real-time dashboard instrumentation.",
                    "difficulty": "Intermediate",
                    "skills": ["Docker", "Kubernetes", "PostgreSQL"],
                },
            ]

    user_count = len(session.exec(select(User)).all())
    match_pct = p_data["match_percentage"]

    # Compute realistic readiness score based on real inputs
    readiness_components = []
    if match_pct > 0:
        readiness_components.append(match_pct * 0.45)
    if total_apps > 0:
        readiness_components.append(min(total_apps * 5, 20))
    if interview_score is not None:
        readiness_components.append((interview_score / 100) * 25)
    if roadmap_tasks_count > 0:
        readiness_components.append(10)

    readiness_score = round(sum(readiness_components)) if readiness_components else (65 if match_pct == 0 and p_data["has_profile"] else 0)
    readiness_score = max(0, min(100, readiness_score))

    return {
        "user_count": max(1, user_count),
        "candidate_name": p_data["candidate_name"],
        "current_role": p_data["current_role"],
        "target_role": p_data["target_role"],
        "experience_level": p_data["experience_level"],
        "match_percentage": match_pct,
        "readiness_score": readiness_score,
        "matched_skills": p_data["matched_skills"],
        "missing_skills": p_data["missing_skills"],
        "partial_skills": p_data["partial_skills"],
        "total_applications": total_apps,
        "active_interviews": active_interviews,
        "interviews_count": active_interviews,
        "offers_received": offers_received,
        "recent_applications": recent_apps,
        "interview_score": interview_score,
        "interview_feedback": interview_feedback,
        "roadmap_weeks": roadmap_weeks,
        "roadmap_tasks_count": roadmap_tasks_count,
        "recommended_projects": recommended_projects,
        "has_profile": p_data["has_profile"],
        "sample_profile": {
            "current_role": p_data["current_role"],
            "target_role": p_data["target_role"],
        },
    }

# ---------------------------------------------------------------------------
# Resume upload
# ---------------------------------------------------------------------------
@router.post("/resume/upload")
async def upload_resume(file: UploadFile = File(...), session: Session = Depends(get_session)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file selected for upload.")

    suffix = Path(file.filename).suffix.lower()
    if suffix not in {".pdf", ".docx", ".txt", ".md"}:
        raise HTTPException(status_code=400, detail="Unsupported file type. Upload PDF, DOCX, or TXT.")

    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Resume file exceeds 10 MB limit.")

    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(content)
        tmp_path = Path(tmp.name)
    try:
        text = extract_text_from_file(tmp_path)
    finally:
        tmp_path.unlink(missing_ok=True)

    skills = extract_skills(text)
    meta = extract_profile_metadata(text, skills)

    _ensure_default_user(session, user_id=1)
    resume = Resume(
        user_id=1,
        filename=file.filename or "resume",
        text=text,
        extracted_skills=json.dumps(skills),
    )
    session.add(resume)
    session.commit()
    session.refresh(resume)

    # Sync with unified Candidate Profile
    profile = get_or_create_unified_profile(session, user_id=1)
    profile.candidate_name = meta["candidate_name"]
    profile.current_role = meta["current_role"]
    profile.summary = meta["summary"]
    profile.education = meta["education"]
    profile.experience_level = meta["experience_level"]
    profile.technical_skills = json.dumps([s["name"] for s in skills])
    profile.programming_languages = json.dumps(meta["programming_languages"])
    profile.data_science_ai_skills = json.dumps(meta["data_science_ai_skills"])
    profile.frameworks_libraries = json.dumps(meta["frameworks_libraries"])
    profile.tools_technologies = json.dumps(meta["tools_technologies"])
    profile.experience_projects = json.dumps(meta["projects"])
    profile.resume_text = text
    profile.updated_at = datetime.now(timezone.utc)
    session.add(profile)
    session.commit()
    session.refresh(profile)

    return {
        "id": resume.id,
        "resume_id": resume.id,
        "filename": file.filename,
        "extracted_skills": skills,
        "skills_count": len(skills),
        "profile": _serialize_profile(profile),
        "message": f"Resume uploaded. Extracted {len(skills)} skills and synchronized candidate profile for {profile.candidate_name}.",
    }

# ---------------------------------------------------------------------------
# Job description submission with skill extraction
# ---------------------------------------------------------------------------
@router.post("/job_description")
def submit_job_description(desc: Dict[str, str], session: Session = Depends(get_session)):
    text = (desc.get("text") or "").strip()
    role = (desc.get("role") or "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="Job description text cannot be empty.")

    skills = extract_skills(text)
    jd = JobDescription(user_id=1, text=text, extracted_skills=json.dumps(skills))
    session.add(jd)
    session.commit()
    session.refresh(jd)
    return {
        "id": jd.id,
        "job_desc_id": jd.id,
        "role": role,
        "message": "Job description saved",
        "extracted_skills": skills,
        "skills_count": len(skills),
    }

# ---------------------------------------------------------------------------
# Skill gap analysis
# ---------------------------------------------------------------------------
class SkillGapRequest(BaseModel):
    user_id: int = 1
    resume_id: Optional[int] = None
    job_desc_id: Optional[int] = None
    target_role: Optional[str] = None
    job_description_text: Optional[str] = None

def _compute_and_save_skill_gap(
    session: Session,
    user_id: int = 1,
    resume_id: Optional[int] = None,
    job_desc_id: Optional[int] = None,
    target_role: Optional[str] = None,
    job_description_text: Optional[str] = None,
):
    # 1. Retrieve target resume
    if resume_id:
        resume = session.get(Resume, resume_id)
    else:
        # Get user's latest resume that actually contains extracted skills or text
        resumes = session.exec(
            select(Resume).where(Resume.user_id == user_id).order_by(Resume.id.desc())
        ).all()
        # Prefer latest resume with non-empty skills
        resume = next((r for r in resumes if r.extracted_skills and r.extracted_skills != "[]"), None)
        if not resume and resumes:
            resume = resumes[0]

    if not resume:
        raise HTTPException(
            status_code=400,
            detail="No uploaded resume found. Please upload a resume before analyzing career fit.",
        )

    # 2. Retrieve or create target job description
    if job_description_text is not None:
        if not job_description_text.strip():
            raise HTTPException(
                status_code=400,
                detail="Job description text cannot be empty. Please paste target role requirements.",
            )
        jd_skills = extract_skills(job_description_text.strip())
        jd = JobDescription(
            user_id=user_id,
            text=job_description_text.strip(),
            extracted_skills=json.dumps(jd_skills),
        )
        session.add(jd)
        session.commit()
        session.refresh(jd)
    elif job_desc_id:
        jd = session.get(JobDescription, job_desc_id)
    else:
        jd = session.exec(
            select(JobDescription).where(JobDescription.user_id == user_id).order_by(JobDescription.id.desc())
        ).first()

    if not jd or not (jd.text or "").strip():
        raise HTTPException(
            status_code=400,
            detail="Job description text is empty. Please paste target role requirements.",
        )

    # 3. Parse skills
    try:
        resume_skills_raw = json.loads(resume.extracted_skills or "[]")
        resume_skills = [s["name"] for s in resume_skills_raw if isinstance(s, dict) and "name" in s]
    except Exception:
        resume_skills = []

    try:
        jd_skills_raw = json.loads(jd.extracted_skills or "[]")
        job_skills = [s["name"] for s in jd_skills_raw if isinstance(s, dict) and "name" in s]
    except Exception:
        job_skills = []

    if not job_skills and jd.text:
        re_extracted = extract_skills(jd.text)
        job_skills = [s["name"] for s in re_extracted]

    # 4. Compare skills
    matched, missing, partial = compare_skills(resume_skills, job_skills)
    total_required = len(job_skills)
    match_pct = round((len(matched) / total_required) * 100, 1) if total_required > 0 else 0.0

    role_name = target_role or "Target Role"
    if total_required == 0:
        explanation = f"No specific technical keywords recognized in the job description. Extracted {len(resume_skills)} skills from candidate resume."
    else:
        explanation = f"{len(matched)} of {total_required} required skills matched ({match_pct}%). Identified {len(partial)} transferable skill areas."

    # 5. Persist SkillGapAnalysis record
    analysis = SkillGapAnalysis(
        user_id=user_id,
        resume_id=resume.id,
        job_desc_id=jd.id,
        target_role=role_name,
        match_percentage=match_pct,
        matched_skills=json.dumps(matched),
        missing_skills=json.dumps(missing),
        partial_skills=json.dumps(partial),
        explanation=explanation,
    )
    session.add(analysis)
    session.commit()
    session.refresh(analysis)

    # 6. Synchronize unified candidate profile
    profile = get_or_create_unified_profile(session, user_id=user_id)
    profile.target_role = role_name
    profile.matched_skills = json.dumps(matched)
    profile.missing_skills = json.dumps(missing)
    profile.partial_skills = json.dumps(partial)
    profile.match_percentage = match_pct
    profile.latest_job_description = jd.text or ""
    profile.latest_analysis_id = analysis.id
    profile.updated_at = datetime.now(timezone.utc)
    session.add(profile)
    session.commit()
    session.refresh(profile)

    return {
        "analysis_id": analysis.id,
        "resume_id": resume.id,
        "job_desc_id": jd.id,
        "target_role": role_name,
        "matched": matched,
        "missing": missing,
        "partial": partial,
        "match_percentage": match_pct,
        "explanation": explanation,
        "resume_skills": resume_skills,
        "job_skills": job_skills,
        "profile": _serialize_profile(profile),
    }

@router.post("/skill_gap")
def post_skill_gap_analysis(req: SkillGapRequest, session: Session = Depends(get_session)):
    return _compute_and_save_skill_gap(
        session=session,
        user_id=req.user_id,
        resume_id=req.resume_id,
        job_desc_id=req.job_desc_id,
        target_role=req.target_role,
        job_description_text=req.job_description_text,
    )

@router.get("/skill_gap")
def get_skill_gap_analysis(
    user_id: int = 1,
    resume_id: Optional[int] = None,
    job_desc_id: Optional[int] = None,
    session: Session = Depends(get_session),
):
    return _compute_and_save_skill_gap(
        session=session,
        user_id=user_id,
        resume_id=resume_id,
        job_desc_id=job_desc_id,
    )

# ---------------------------------------------------------------------------
# Application Tracker CRUD
# ---------------------------------------------------------------------------
@router.get("/applications")
def list_applications(user_id: Optional[int] = None, session: Session = Depends(get_session)):
    stmt = select(JobApplication).order_by(JobApplication.id.desc())
    if user_id is not None:
        stmt = stmt.where(JobApplication.user_id == user_id)
    apps = session.exec(stmt).all()
    return apps

@router.post("/applications")
def create_application(app_data: JobApplication, session: Session = Depends(get_session)):
    uid = app_data.user_id or 1
    _ensure_default_user(session, uid)
    session.add(app_data)
    session.commit()
    session.refresh(app_data)

    # Sync role to profile if profile target_role is generic
    try:
        profile = get_or_create_unified_profile(session, user_id=uid)
        if not profile.target_role or profile.target_role in ["Software Engineer", "Technical Professional"]:
            profile.target_role = app_data.role
            session.add(profile)
            session.commit()
    except Exception:
        pass

    session.refresh(app_data)
    return app_data

@router.put("/applications/{app_id}")
def update_application(app_id: int, app_data: JobApplication, session: Session = Depends(get_session)):
    db_app = session.get(JobApplication, app_id)
    if not db_app:
        raise HTTPException(status_code=404, detail="Application not found")
    for field, value in app_data.model_dump(exclude_unset=True).items():
        setattr(db_app, field, value)
    session.add(db_app)
    session.commit()
    session.refresh(db_app)
    return db_app

@router.delete("/applications/{app_id}")
def delete_application(app_id: int, session: Session = Depends(get_session)):
    db_app = session.get(JobApplication, app_id)
    if not db_app:
        raise HTTPException(status_code=404, detail="Application not found")
    session.delete(db_app)
    session.commit()
    return {"deleted": app_id}

# ---------------------------------------------------------------------------
# Gemini‑powered endpoints & Dynamic Learning Roadmap
# ---------------------------------------------------------------------------
class RoadmapRequest(BaseModel):
    user_id: int = 1
    target_role: Optional[str] = None
    missing_skills: List[str] = []
    duration_weeks: int = 4
    hours_per_day: int = 2

def _clean_and_parse_roadmap_json(text: str, expected_weeks: int):
    if not text or not isinstance(text, str):
        return None
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
        cleaned = cleaned.strip()

    try:
        data = json.loads(cleaned)
        if isinstance(data, list) and len(data) == expected_weeks:
            return data
        if isinstance(data, dict):
            for key in ["roadmap", "weeks", "curriculum", "schedule"]:
                if key in data and isinstance(data[key], list) and len(data[key]) == expected_weeks:
                    return data[key]
    except Exception:
        pass

    start = cleaned.find("[")
    end = cleaned.rfind("]")
    if start != -1 and end != -1 and end > start:
        try:
            candidate = json.loads(cleaned[start : end + 1])
            if isinstance(candidate, list) and len(candidate) == expected_weeks:
                return candidate
        except Exception:
            pass

    return None

def _build_dynamic_curriculum(skills: List[str], duration_weeks: int, hours_per_day: int) -> List[dict]:
    duration_weeks = max(2, min(duration_weeks, 7))
    hours_per_day = max(1, min(hours_per_day, 12))

    clean_skills = [s.strip() for s in skills if s and s.strip()]
    if not clean_skills:
        clean_skills = ["Modern Engineering Core", "System Architecture", "Cloud & Deployment"]

    pace_name = "Intensive Sprint" if duration_weeks <= 3 else ("Balanced Mastery" if duration_weeks <= 5 else "Comprehensive Progression")

    stages_by_duration = {
        2: [
            "Core Foundations, Syntax & Essential Tooling",
            "Full Integration, Testing & Capstone Deployment",
        ],
        3: [
            "Foundations, Environment & Core Concepts",
            "Hands-on Implementation, State & Integration",
            "Testing, CI/CD & Production Portfolio Showcase",
        ],
        4: [
            "Foundations, Tooling & Core Architecture",
            "Deep-Dive Implementation & Modular Components",
            "Testing, Automation & Deployment Pipelines",
            "System Design, Optimization & Career Showcase",
        ],
        5: [
            "Prerequisites, Environment & Core Syntax",
            "Component Architecture & State Management",
            "API Integration, Middleware & Data Persistence",
            "End-to-End Testing, Security & Containerization",
            "Production Capstone, Observability & Polish",
        ],
        6: [
            "Core Principles & Development Environment",
            "Syntax, Idioms & Foundational Patterns",
            "Intermediate Architecture & Service Integration",
            "Advanced Mechanics, Concurrency & Data Flow",
            "Testing, Containerization & CI/CD Automation",
            "Production-Grade Portfolio Capstone & Performance",
        ],
        7: [
            "Foundations, Tooling & Environment Setup",
            "Language Syntax & Idiomatic Design Patterns",
            "Modular Architecture & Component Pipelines",
            "Service Integration, APIs & Data Layer",
            "Microservices, Containerization & Cloud Deployment",
            "Automated Testing, Security & Observability",
            "Production System Capstone & Career Showcase",
        ],
    }

    stages = stages_by_duration.get(duration_weeks, stages_by_duration[4])
    num_skills = len(clean_skills)

    weeks = []
    for i in range(1, duration_weeks + 1):
        if i == duration_weeks and num_skills > 1:
            skill_focus = " & ".join(clean_skills[:3])
            if len(clean_skills) > 3:
                skill_focus += " et al."
        else:
            skill_idx = min(int((i - 1) * num_skills / max(1, duration_weeks - 1)), num_skills - 1)
            skill_focus = clean_skills[skill_idx]

        stage_desc = stages[i - 1]
        title = f"Week {i}: {skill_focus} — {stage_desc}"
        focus = f"{skill_focus} ({pace_name}, {hours_per_day}h/day)"
        objective = (
            f"Master core {skill_focus} competencies through practical hands-on exercises "
            f"calibrated for a {hours_per_day} hr/day study schedule ({hours_per_day * 7} hrs/week)."
        )

        task_count = 3 if hours_per_day <= 1 else (4 if hours_per_day <= 3 else 5)
        tasks = [
            f"Review official documentation and core design patterns for {skill_focus}",
            f"Implement practical coding drills and exercises focusing on {stage_desc.lower()}",
            f"Create automated unit and integration tests to verify {skill_focus} functionality",
        ]
        if task_count >= 4:
            tasks.append(f"Integrate {skill_focus} components into a unified full-stack architecture repository")
        if task_count >= 5:
            tasks.append(f"Profile system performance, benchmark throughput, and eliminate latency bottlenecks")

        deliverable = f"Working code deliverable for {skill_focus} with clean git commits and verified documentation"
        resources = [
            f"{clean_skills[0]} Official Documentation & Architecture Guide",
            "Modern Cloud & Systems Reference Documentation",
        ]
        if len(clean_skills) > 1 and i > 1:
            resources.append(f"{clean_skills[min(1, len(clean_skills)-1)]} Production Handbook")

        weeks.append({
            "week": i,
            "title": title,
            "focus": focus,
            "objective": objective,
            "tasks": tasks,
            "deliverable": deliverable,
            "resources": resources,
        })

    return weeks

@router.post("/learning_roadmap/generate")
def generate_learning_roadmap(req: RoadmapRequest, session: Session = Depends(get_session)):
    profile = get_or_create_unified_profile(session, user_id=req.user_id)
    target_role = req.target_role or profile.target_role or "Software Engineer"
    duration_weeks = max(2, min(int(req.duration_weeks or 4), 7))
    hours_per_day = max(1, min(int(req.hours_per_day or 2), 12))

    cleaned_skills: List[str] = []
    if req.missing_skills:
        for s in req.missing_skills:
            if isinstance(s, str):
                for part in s.split(","):
                    p = part.strip()
                    if p and p not in cleaned_skills:
                        cleaned_skills.append(p)
    if not cleaned_skills and profile.missing_skills:
        try:
            stored = json.loads(profile.missing_skills)
            cleaned_skills = [s for s in stored if s and s not in cleaned_skills]
        except Exception:
            pass
    if not cleaned_skills:
        cleaned_skills = ["Docker", "React", "TypeScript", "Kubernetes"]

    skills_str = ", ".join(cleaned_skills)
    pace = "intensive fast-paced" if duration_weeks <= 3 else ("balanced progressive" if duration_weeks <= 5 else "comprehensive gradual")

    prompt = (
        f"You are an expert technical career coach. Generate a {duration_weeks}-week {pace} learning roadmap for an engineer "
        f"transitioning to the role of '{target_role}' and missing these skills: {skills_str}.\n"
        f"Student study availability: {hours_per_day} hour(s) per day.\n"
        f"CRITICAL REQUIREMENT: Return ONLY a valid JSON array of EXACTLY {duration_weeks} objects. "
        f"No markdown formatting, no conversational text, strictly JSON.\n"
        f"Each object must have the following keys:\n"
        f'- "week": integer (1 to {duration_weeks})\n'
        f'- "title": string (descriptive module title)\n'
        f'- "focus": string (primary skill / topic)\n'
        f'- "objective": string (measurable weekly learning goal)\n'
        f'- "tasks": array of 3 to 5 strings (concrete, actionable exercises calibrated for {hours_per_day} hr/day)\n'
        f'- "deliverable": string (tangible project/milestone deliverable)\n'
        f'- "resources": array of 2 to 3 strings (key docs, tutorials, or tools)'
    )

    gemini_raw = generate_text(prompt, timeout=18)
    parsed_weeks = _clean_and_parse_roadmap_json(gemini_raw, expected_weeks=duration_weeks)

    is_ai = False
    source = "adaptive_fallback"
    notice = None

    if parsed_weeks and isinstance(parsed_weeks, list) and len(parsed_weeks) == duration_weeks:
        is_ai = True
        source = "gemini_ai"
        roadmap_data = parsed_weeks
    else:
        roadmap_data = _build_dynamic_curriculum(cleaned_skills, duration_weeks, hours_per_day)
        notice = "Adaptive curriculum calibrated for your schedule (Gemini AI service unavailable or rate limited)."

    roadmap = LearningRoadmap(
        user_id=req.user_id,
        duration_weeks=duration_weeks,
        hours_per_day=hours_per_day,
        roadmap_json=json.dumps(roadmap_data),
    )
    session.add(roadmap)
    session.commit()
    session.refresh(roadmap)

    return {
        "roadmap_id": roadmap.id,
        "target_role": target_role,
        "duration_weeks": duration_weeks,
        "hours_per_day": hours_per_day,
        "is_ai_generated": is_ai,
        "source": source,
        "notice": notice,
        "roadmap": roadmap_data,
    }

@router.get("/learning_roadmap")
def get_latest_roadmap(user_id: int = 1, session: Session = Depends(get_session)):
    roadmap = session.exec(
        select(LearningRoadmap)
        .where(LearningRoadmap.user_id == user_id)
        .order_by(LearningRoadmap.id.desc())
    ).first()
    if not roadmap:
        raise HTTPException(status_code=404, detail="No roadmap found for user")
    try:
        parsed = json.loads(roadmap.roadmap_json)
    except Exception:
        parsed = roadmap.roadmap_json
    return {
        "roadmap_id": roadmap.id,
        "duration_weeks": roadmap.duration_weeks,
        "hours_per_day": roadmap.hours_per_day,
        "roadmap": parsed,
    }

# ---------------------------------------------------------------------------
# Strategic Portfolio Recommendations (Profile-Connected)
# ---------------------------------------------------------------------------
class PortfolioRequest(BaseModel):
    user_id: int = 1
    target_role: Optional[str] = None
    missing_skills: Optional[List[str]] = None
    resume_skills: Optional[List[str]] = None
    transferable_skills: Optional[List[str]] = None

def _generate_portfolio_recommendations(req: PortfolioRequest, session: Session) -> dict:
    profile = get_or_create_unified_profile(session, user_id=req.user_id)
    target_role = req.target_role or profile.target_role or profile.current_role or "Software Engineer"

    # Skills context from unified profile
    resume_skills = req.resume_skills
    if not resume_skills:
        try:
            resume_skills = json.loads(profile.technical_skills or "[]")
        except Exception:
            resume_skills = []

    missing_skills = req.missing_skills
    if not missing_skills:
        try:
            missing_skills = json.loads(profile.missing_skills or "[]")
        except Exception:
            missing_skills = []

    transferable_skills = req.transferable_skills
    if not transferable_skills:
        try:
            transferable_skills = json.loads(profile.partial_skills or "[]")
        except Exception:
            transferable_skills = []

    prompt = (
        f"You are an expert technical career advisor. Recommend 3 distinct high-impact portfolio projects for a candidate "
        f"targeting the role of '{target_role}'.\n"
        f"Candidate Existing Skills: {', '.join(resume_skills) if resume_skills else 'General Software'}.\n"
        f"Candidate Missing Skills / Gaps to Bridge: {', '.join(missing_skills) if missing_skills else 'Advanced Architecture'}.\n"
        f"Transferable Skills: {', '.join(transferable_skills) if transferable_skills else 'Foundations'}.\n"
        "REQUIREMENTS: Each project must explain which existing skills it demonstrates and which skill gaps it addresses.\n"
        "Return ONLY a valid JSON array of 3 objects with keys:\n"
        '- "title": string (project title)\n'
        '- "description": string (2-3 sentences overview of the problem, tech stack and solution)\n'
        '- "difficulty": "Intermediate" | "Advanced" | "Production Grade"\n'
        '- "timeline": string (e.g. "2 Weeks", "3 Weeks")\n'
        '- "skills_demonstrated": array of strings (skills proven)\n'
        '- "skill_gaps_addressed": array of strings (missing skills closed)\n'
        '- "deliverables": array of 3 strings (tangible artifacts like API, pipeline, documentation)\n'
        "No conversational text, strictly JSON."
    )

    gemini_raw = generate_text(prompt, timeout=18)
    parsed = _clean_and_parse_roadmap_json(gemini_raw, expected_weeks=3)

    is_ai = False
    source = "adaptive_role_curriculum"
    projects: List[dict] = []

    if parsed and isinstance(parsed, list) and len(parsed) >= 1:
        is_ai = True
        source = "gemini_ai"
        for p in parsed:
            projects.append({
                "title": p.get("title", "Strategic Milestone Project"),
                "description": p.get("description", "Engineered to prove production capabilities in target stack."),
                "difficulty": p.get("difficulty", "Advanced"),
                "timeline": p.get("timeline", "2-3 Weeks"),
                "skills_demonstrated": p.get("skills_demonstrated", resume_skills[:3] if resume_skills else ["Core Foundations"]),
                "skill_gaps_addressed": p.get("skill_gaps_addressed", missing_skills[:2] if missing_skills else ["Target Architecture"]),
                "deliverables": p.get("deliverables", [
                    "Architectural design document and data flow diagram",
                    "Containerized application with automated CI/CD build check",
                    "Published GitHub repository with comprehensive README and video demo",
                ]),
            })

    # High quality role-aware fallback
    if not projects:
        role_lower = target_role.lower()
        is_ai_role = any(
            kw in role_lower
            for kw in ["data", "ai", "ml", "machine learning", "intelligence", "analytics", "nlp", "vision"]
        )
        is_backend_role = any(
            kw in role_lower
            for kw in ["backend", "distributed", "cloud", "devops", "systems", "platform", "infrastructure"]
        )

        if is_ai_role:
            demo_skills = [s for s in resume_skills if s in ["Python", "Pandas", "NumPy", "SQL", "Scikit-Learn", "Machine Learning"]] or ["Python", "Pandas", "Scikit-Learn"]
            gap_skills = missing_skills if missing_skills else ["Deep Learning", "Docker", "Model Serving"]

            projects = [
                {
                    "title": "Predictive Customer Churn & Lifetime Value Engine",
                    "description": "Production machine learning pipeline predicting customer churn probability and cohort lifetime value using feature store pipelines, Scikit-Learn ensembles, and automated model governance.",
                    "difficulty": "Production Grade",
                    "timeline": "2-3 Weeks",
                    "skills_demonstrated": demo_skills[:3],
                    "skill_gaps_addressed": gap_skills[:2],
                    "deliverables": [
                        "Automated feature engineering pipeline with data leakage prevention",
                        "Cross-validated ensemble model with ROC-AUC and PR-curve benchmarks",
                        "FastAPI inference microservice containerized with Docker and health probes",
                    ],
                },
                {
                    "title": "NLP Semantic Search & Document Intelligence API",
                    "description": "Natural language processing service leveraging vector embeddings, semantic ranking, and transformer classification for automated technical document retrieval.",
                    "difficulty": "Advanced",
                    "timeline": "3 Weeks",
                    "skills_demonstrated": [s for s in demo_skills if s in ["Python", "Machine Learning"]] or ["Python", "Machine Learning"],
                    "skill_gaps_addressed": [s for s in gap_skills if s in ["Deep Learning", "PyTorch", "NLP", "TensorFlow"]] or gap_skills[:2],
                    "deliverables": [
                        "Embedding ingestion pipeline processing unstructured PDF/text documents",
                        "Hybrid keyword-semantic retrieval scoring with cross-encoder re-ranking",
                        "Comprehensive evaluation suite testing precision@k and mean reciprocal rank",
                    ],
                },
                {
                    "title": "Automated ML Pipeline (AutoML) & Model Monitoring Hub",
                    "description": "End-to-end MLOps pipeline featuring continuous data drift detection, automated hyperparameter tuning, and real-time latency monitoring.",
                    "difficulty": "Intermediate",
                    "timeline": "2 Weeks",
                    "skills_demonstrated": demo_skills[-2:] if len(demo_skills) >= 2 else ["Python", "Statistics"],
                    "skill_gaps_addressed": gap_skills[-2:] if len(gap_skills) >= 2 else ["CI/CD", "Docker"],
                    "deliverables": [
                        "Automated model training script with experiment tracking metadata",
                        "Statistical drift detection alarm monitoring input feature distribution",
                        "Live interactive evaluation playground with model explanation cards",
                    ],
                },
            ]
        elif is_backend_role:
            demo_skills = [s for s in resume_skills if s in ["Python", "SQL", "Linux", "Git"]] or ["Python", "SQL"]
            gap_skills = missing_skills if missing_skills else ["FastAPI", "Docker", "Redis", "Kubernetes"]

            projects = [
                {
                    "title": "Cloud-Native Distributed Task Queue & Asynchronous Worker Engine",
                    "description": "High-throughput asynchronous job queue utilizing Redis pub/sub, worker pool orchestration, dead-letter queues, and exponential backoff retry algorithms.",
                    "difficulty": "Advanced",
                    "timeline": "2-3 Weeks",
                    "skills_demonstrated": demo_skills[:2],
                    "skill_gaps_addressed": [s for s in gap_skills if s in ["Redis", "Docker", "FastAPI"]] or gap_skills[:2],
                    "deliverables": [
                        "Containerized worker pool with graceful shutdown and auto-recovery",
                        "FastAPI queue management dashboard reporting throughput and worker health",
                        "Dead-letter queue (DLQ) retry policies handling poison pill payloads",
                    ],
                },
                {
                    "title": "High-Throughput API Gateway & Real-Time Event Broker",
                    "description": "Distributed API gateway implementing distributed rate limiting, JWT authentication, and asynchronous event publishing with transactional guarantees.",
                    "difficulty": "Production Grade",
                    "timeline": "3 Weeks",
                    "skills_demonstrated": ["Python", "Linux"],
                    "skill_gaps_addressed": [s for s in gap_skills if s in ["PostgreSQL", "Docker", "CI/CD"]] or gap_skills[:2],
                    "deliverables": [
                        "Sliding-window distributed rate limiter middleware",
                        "PostgreSQL persistence layer with database connection pooling",
                        "Automated GitHub Actions CI/CD pipeline running test matrix",
                    ],
                },
                {
                    "title": "Distributed Microservice Observability & Metrics Platform",
                    "description": "Telemetry ingestion platform gathering distributed traces, parsing Prometheus metrics, and visualizing latency bottlenecks.",
                    "difficulty": "Intermediate",
                    "timeline": "2 Weeks",
                    "skills_demonstrated": ["REST API", "Git"],
                    "skill_gaps_addressed": [s for s in gap_skills if s in ["Kubernetes", "Docker"]] or gap_skills[-2:],
                    "deliverables": [
                        "Distributed tracing middleware propagating trace and span IDs",
                        "Real-time health check endpoint reporting P95 and P99 latency percentiles",
                        "Docker Compose orchestration for local multi-service testing",
                    ],
                },
            ]
        else:
            demo_skills = resume_skills[:3] if resume_skills else ["Core Programming", "Git"]
            gap_skills = missing_skills if missing_skills else ["Cloud Deployment", "System Design"]

            projects = [
                {
                    "title": f"{target_role} Core Application & API Platform",
                    "description": f"Full-stack production service engineered specifically to demonstrate mastery of modern {target_role} workflows and architectural patterns.",
                    "difficulty": "Advanced",
                    "timeline": "2-3 Weeks",
                    "skills_demonstrated": demo_skills,
                    "skill_gaps_addressed": gap_skills[:2],
                    "deliverables": [
                        "Modular service architecture with cleanly separated domain layers",
                        "End-to-end integration test suite verifying core functional paths",
                        "Automated deployment pipeline with cloud environment configurations",
                    ],
                },
                {
                    "title": "Real-Time Telemetry & Data Management Dashboard",
                    "description": "Interactive data processing platform implementing streaming updates, persistent storage, and responsive UI components.",
                    "difficulty": "Intermediate",
                    "timeline": "2 Weeks",
                    "skills_demonstrated": demo_skills[:2],
                    "skill_gaps_addressed": gap_skills[-2:],
                    "deliverables": [
                        "Responsive UI interface visualizing operational status and key metrics",
                        "Data pipeline handling asynchronous updates and state synchronization",
                        "Comprehensive README documentation with architectural diagram",
                    ],
                },
                {
                    "title": "Scalable Microservice & Event Integration Engine",
                    "description": "Modular service platform integrating secure authentication, persistent relational storage, and background processing.",
                    "difficulty": "Production Grade",
                    "timeline": "3 Weeks",
                    "skills_demonstrated": ["Git", "Testing"],
                    "skill_gaps_addressed": gap_skills[:2],
                    "deliverables": [
                        "Containerized microservice with environment configuration profiles",
                        "Database schema migration scripts preserving relational integrity",
                        "Live demo deployment with video walkthrough",
                    ],
                },
            ]

    # Persist in ProjectRec
    for proj in projects:
        rec = ProjectRec(
            user_id=req.user_id,
            target_role=target_role,
            title=proj.get("title", "Milestone Project"),
            description=proj.get("description"),
            difficulty=proj.get("difficulty"),
            timeline=proj.get("timeline"),
            skill_ids=json.dumps(proj.get("skills_demonstrated", [])),
            skills_demonstrated=json.dumps(proj.get("skills_demonstrated", [])),
            skill_gaps_addressed=json.dumps(proj.get("skill_gaps_addressed", [])),
            deliverables=json.dumps(proj.get("deliverables", [])),
        )
        session.add(rec)
    session.commit()

    return {
        "target_role": target_role,
        "recommendations": projects,
        "projects": projects,
        "is_ai_generated": is_ai,
        "source": source,
    }

@router.get("/portfolio/recommend")
def get_portfolio_recommendations(user_id: int = 1, session: Session = Depends(get_session)):
    return _generate_portfolio_recommendations(PortfolioRequest(user_id=user_id), session=session)

@router.post("/portfolio/recommend")
def recommend_portfolio(req: PortfolioRequest, session: Session = Depends(get_session)):
    return _generate_portfolio_recommendations(req, session=session)

# ---------------------------------------------------------------------------
# Mock Interview (Profile-Connected & 4-Pillar Rubric)
# ---------------------------------------------------------------------------
class InterviewRequest(BaseModel):
    user_id: int = 1
    target_role: Optional[str] = None
    candidate_skills: Optional[List[str]] = None
    missing_skills: Optional[List[str]] = None
    experience_level: Optional[str] = None

@router.post("/mock_interview/generate")
def generate_mock_interview(req: InterviewRequest, session: Session = Depends(get_session)):
    profile = get_or_create_unified_profile(session, user_id=req.user_id)
    target_role = req.target_role or profile.target_role or profile.current_role or "Software Engineer"

    candidate_skills = req.candidate_skills
    if not candidate_skills:
        try:
            candidate_skills = json.loads(profile.technical_skills or "[]")
        except Exception:
            candidate_skills = []

    missing_skills = req.missing_skills
    if not missing_skills:
        try:
            missing_skills = json.loads(profile.missing_skills or "[]")
        except Exception:
            missing_skills = []

    exp_level = req.experience_level or profile.experience_level or "Mid-Level"

    prompt = (
        f"You are a principal technical interviewer conducting an interview for the role of '{target_role}'.\n"
        f"Candidate Experience Level: {exp_level}.\n"
        f"Candidate Core Skills: {', '.join(candidate_skills) if candidate_skills else 'General Software'}.\n"
        f"Key Growth / Missing Skill Areas: {', '.join(missing_skills) if missing_skills else 'Architecture'}.\n"
        f"Generate exactly 5 rigorous, practical interview questions tailored for the role '{target_role}'.\n"
        "Include questions on real-world system design, trade-offs, and core technical mechanics.\n"
        "Return ONLY a valid JSON array of 5 strings. No markdown, no numbering, strictly JSON."
    )

    gemini_raw = generate_text(prompt, timeout=18)
    parsed = _clean_and_parse_roadmap_json(gemini_raw, expected_weeks=5)

    questions = []
    if parsed and isinstance(parsed, list) and len(parsed) >= 3:
        questions = [str(q) for q in parsed[:5]]

    if not questions:
        role_lower = target_role.lower()
        is_ai_role = any(
            kw in role_lower
            for kw in ["data", "ai", "ml", "machine learning", "intelligence", "analytics", "nlp"]
        )
        if is_ai_role:
            questions = [
                "How do you detect and mitigate data leakage and multicollinearity when preparing features for predictive modeling?",
                "Explain the trade-offs between gradient-boosted decision trees (XGBoost/LightGBM) and neural network architectures for tabular versus unstructured data.",
                "Walk through how you evaluate an imbalanced classification model where false negatives have a significantly higher business cost than false positives.",
                "How do you optimize hyperparameter tuning for deep learning models while preventing overfitting on limited validation datasets?",
                "Describe how you would deploy a trained Scikit-Learn or PyTorch model as a low-latency, scalable inference microservice.",
            ]
        else:
            questions = [
                "How do you design database indexing and query patterns to maintain sub-50ms latency as table volume grows from thousands to millions of rows?",
                "Explain the trade-offs between monolithic databases and asynchronous event-driven messaging (Kafka/RabbitMQ) for inter-service communication.",
                "How does Python manage memory internally, and what concrete profiling tools and strategies do you use to diagnose memory leaks and GIL bottlenecks?",
                "Describe your strategy for designing an idempotency key mechanism and distributed rate limiting across multiple API container replicas.",
                "Walk through how you debug a production incident where response latency spikes abruptly under concurrent load without crashing the service.",
            ]

    interview = Interview(
        user_id=req.user_id,
        transcript=json.dumps(questions),
        score="{}",
        feedback=None,
    )
    session.add(interview)
    session.commit()
    session.refresh(interview)
    return {"interview_id": interview.id, "target_role": target_role, "questions": questions}

class InterviewSubmitRequest(BaseModel):
    interview_id: int
    answers: List[str]
    target_role: Optional[str] = None

@router.post("/mock_interview/submit")
def submit_mock_interview(req: InterviewSubmitRequest, session: Session = Depends(get_session)):
    interview = session.get(Interview, req.interview_id)
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")

    profile = get_or_create_unified_profile(session, user_id=interview.user_id)
    target_role = req.target_role or profile.target_role or "Software Engineer"

    # Build evaluation prompt for Gemini
    prompt = (
        f"You are a technical interview evaluator assessing candidate answers for the role of '{target_role}'.\n"
        f"Candidate Answers:\n{json.dumps(req.answers, indent=2)}\n\n"
        "Evaluate the candidate strictly on this 4-pillar rubric:\n"
        "1. Technical Accuracy: precision of concepts, correct terminology, sound architectural choices.\n"
        "2. Relevance: addressing the core question without irrelevant filler.\n"
        "3. Completeness: depth of explanation, addressing trade-offs and edge cases.\n"
        "4. Clarity: conciseness, structured communication, logical delivery.\n\n"
        "Return ONLY a valid JSON object with keys:\n"
        '- "overall_score": integer (0 to 100)\n'
        '- "technical_accuracy": "High" | "Medium" | "Low"\n'
        '- "relevance": "High" | "Medium" | "Low"\n'
        '- "completeness": "High" | "Medium" | "Low"\n'
        '- "clarity": "High" | "Medium" | "Low"\n'
        '- "feedback": string (2-3 sentences of constructive evaluation)\n'
        '- "strengths": array of 2 strings\n'
        '- "improvements": array of 2 strings\n'
        "No conversational text, strictly JSON."
    )

    evaluation = None
    try:
        raw_res = generate_text(prompt, timeout=18)
        cleaned = raw_res.strip()
        if cleaned.startswith("```"):
            cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
            cleaned = re.sub(r"\s*```$", "", cleaned).strip()
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict) and "overall_score" in parsed:
            evaluation = parsed
    except Exception:
        pass

    if not evaluation:
        # Constructive rubric calculation fallback
        valid_answers = [a for a in req.answers if a and len(a.strip()) > 15]
        total_len = sum(len(a.strip().split()) for a in valid_answers)
        avg_words = total_len / max(1, len(req.answers))

        if len(valid_answers) == len(req.answers) and avg_words >= 30:
            score = 86
            tech_acc = "High"
            rel = "High"
            comp = "High"
            clar = "High"
            fb = f"Strong conceptual responses demonstrating practical familiarity with {target_role} fundamentals and trade-offs."
            strengths = ["Structured explanation of core technical mechanisms", "Good understanding of production failure modes and trade-offs"]
            improvements = ["Provide concrete numerical benchmarks where applicable", "Deepen coverage of distributed edge-case handling"]
        elif len(valid_answers) >= 3:
            score = 72
            tech_acc = "Medium"
            rel = "High"
            comp = "Medium"
            clar = "Medium"
            fb = f"Competent foundation for {target_role}. Answers show solid conceptual direction but would benefit from greater architectural depth."
            strengths = ["Clear high-level problem comprehension", "Identified relevant technical tools and libraries"]
            improvements = ["Elaborate on low-level failure modes and recovery", "Explain specific architectural trade-offs in detail"]
        else:
            score = 55
            tech_acc = "Low"
            rel = "Medium"
            comp = "Partial"
            clar = "Medium"
            fb = "Answers require greater technical detail, specific implementation strategies, and trade-off considerations."
            strengths = ["Direct responses addressing question premise", "Identified primary domain concepts"]
            improvements = ["Expand explanations with end-to-end design details", "Demonstrate familiarity with production debugging tools"]

        evaluation = {
            "overall_score": score,
            "technical_accuracy": tech_acc,
            "relevance": rel,
            "completeness": comp,
            "clarity": clar,
            "feedback": fb,
            "strengths": strengths,
            "improvements": improvements,
        }

    interview.transcript = json.dumps(req.answers)
    interview.score = json.dumps(evaluation)
    interview.feedback = evaluation.get("feedback")
    session.add(interview)
    session.commit()
    session.refresh(interview)
    return {"interview_id": req.interview_id, "target_role": target_role, "evaluation": evaluation}

# Register all API routes at root (local dev/tests) and under /api (production)
app.include_router(router)
app.include_router(router, prefix="/api")

# Serve built React SPA in single-container deployments when SERVE_STATIC=true
if os.getenv("SERVE_STATIC", "").lower() == "true":
    _dist_dir = Path(__file__).resolve().parents[2] / "frontend" / "dist"
    if _dist_dir.is_dir():
        _assets_dir = _dist_dir / "assets"
        if _assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=str(_assets_dir)), name="assets")

        @app.get("/{full_path:path}")
        def serve_spa(full_path: str):
            if full_path == "api" or full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail="Not Found")
            candidate = (_dist_dir / full_path).resolve()
            if full_path and candidate.is_file() and candidate.is_relative_to(_dist_dir.resolve()):
                return FileResponse(str(candidate))
            return FileResponse(str(_dist_dir / "index.html"))
