from sqlmodel import SQLModel, Field
from typing import Optional, List
from datetime import datetime, timezone

def utc_now() -> datetime:
    return datetime.now(timezone.utc)

class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    email: str = Field(index=True, unique=True)
    hashed_pw: str
    created_at: datetime = Field(default_factory=utc_now)

class Profile(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    candidate_name: Optional[str] = None
    summary: Optional[str] = None
    current_role: Optional[str] = None
    target_role: Optional[str] = None
    experience_level: Optional[str] = None
    education: Optional[str] = None
    technical_skills: str = "[]"
    programming_languages: str = "[]"
    data_science_ai_skills: str = "[]"
    frameworks_libraries: str = "[]"
    tools_technologies: str = "[]"
    experience_projects: str = "[]"
    matched_skills: str = "[]"
    missing_skills: str = "[]"
    partial_skills: str = "[]"
    match_percentage: float = 0.0
    latest_job_description: Optional[str] = None
    latest_analysis_id: Optional[int] = None
    resume_text: Optional[str] = None
    updated_at: datetime = Field(default_factory=utc_now)

class Skill(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(index=True, unique=True)
    category: Optional[str] = None

class UserSkill(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    skill_id: int = Field(foreign_key="skill.id")
    proficiency: int = Field(default=0, ge=0, le=5)
    last_assessed: datetime = Field(default_factory=utc_now)

class LearningPlan(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    week: int
    tasks: str  # JSON string for simplicity
    generated_at: datetime = Field(default_factory=utc_now)

class ProjectRec(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1)
    target_role: Optional[str] = None
    title: str
    description: Optional[str] = None
    difficulty: Optional[str] = None
    timeline: Optional[str] = None
    skill_ids: str = "[]"  # JSON list of skill ids or tags
    skills_demonstrated: str = "[]"
    skill_gaps_addressed: str = "[]"
    deliverables: str = "[]"
    repo_url: Optional[str] = None

class Interview(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    timestamp: datetime = Field(default_factory=utc_now)
    transcript: Optional[str] = None
    score: str  # JSON dict of rubric scores
    feedback: Optional[str] = None

class Resume(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    filename: str
    text: str = ""
    extracted_skills: str = ""  # JSON list of skill dicts

class JobDescription(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    text: str = ""
    extracted_skills: str = ""  # JSON list of skill dicts

class LearningRoadmap(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=utc_now)
    duration_weeks: int = Field(default=4)
    hours_per_day: int = Field(default=2)
    roadmap_json: str = ""  # JSON list of weeks with tasks

class Milestone(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    roadmap_id: int = Field(foreign_key="learningroadmap.id")
    week: int
    skill: str
    completed: bool = False
    notes: Optional[str] = None

class JobApplication(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    company: str
    role: str
    job_description: Optional[str] = None
    job_url: Optional[str] = None
    status: Optional[str] = "Applied"
    response_metrics: Optional[str] = None
    applied_at: datetime = Field(default_factory=utc_now)

class SkillGapAnalysis(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(default=1, foreign_key="user.id")
    resume_id: Optional[int] = Field(default=None, foreign_key="resume.id")
    job_desc_id: Optional[int] = Field(default=None, foreign_key="jobdescription.id")
    target_role: Optional[str] = None
    match_percentage: float = 0.0
    matched_skills: str = "[]"
    missing_skills: str = "[]"
    partial_skills: str = "[]"
    explanation: Optional[str] = None
    created_at: datetime = Field(default_factory=utc_now)
