import logging
import os
from pathlib import Path
from sqlmodel import SQLModel, create_engine, Session

# Load environment variables from .env if present
from dotenv import load_dotenv
load_dotenv()

logger = logging.getLogger(__name__)

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./career_iq.db")
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, echo=False, connect_args=connect_args)

def init_db():
    """Create database tables if they don't exist and ensure SQLite schema migrations."""
    from . import models  # noqa: F401
    SQLModel.metadata.create_all(engine)
    if engine.dialect.name != "sqlite":
        return
    try:
        with engine.connect() as conn:
            cursor = conn.connection.cursor()
            # learningroadmap migrations
            lr_cols = [col[1] for col in cursor.execute("PRAGMA table_info(learningroadmap)").fetchall()]
            if "duration_weeks" not in lr_cols:
                cursor.execute("ALTER TABLE learningroadmap ADD COLUMN duration_weeks INTEGER DEFAULT 4")
            if "hours_per_day" not in lr_cols:
                cursor.execute("ALTER TABLE learningroadmap ADD COLUMN hours_per_day INTEGER DEFAULT 2")

            # profile migrations
            p_cols = [col[1] for col in cursor.execute("PRAGMA table_info(profile)").fetchall()]
            profile_adds = [
                ("candidate_name", "TEXT"),
                ("summary", "TEXT"),
                ("experience_level", "TEXT"),
                ("education", "TEXT"),
                ("technical_skills", "TEXT DEFAULT '[]'"),
                ("programming_languages", "TEXT DEFAULT '[]'"),
                ("data_science_ai_skills", "TEXT DEFAULT '[]'"),
                ("frameworks_libraries", "TEXT DEFAULT '[]'"),
                ("tools_technologies", "TEXT DEFAULT '[]'"),
                ("experience_projects", "TEXT DEFAULT '[]'"),
                ("matched_skills", "TEXT DEFAULT '[]'"),
                ("missing_skills", "TEXT DEFAULT '[]'"),
                ("partial_skills", "TEXT DEFAULT '[]'"),
                ("match_percentage", "REAL DEFAULT 0.0"),
                ("latest_job_description", "TEXT"),
                ("latest_analysis_id", "INTEGER"),
            ]
            for col_name, col_def in profile_adds:
                if col_name not in p_cols:
                    cursor.execute(f"ALTER TABLE profile ADD COLUMN {col_name} {col_def}")

            # jobapplication migrations
            ja_cols = [col[1] for col in cursor.execute("PRAGMA table_info(jobapplication)").fetchall()]
            ja_adds = [
                ("job_description", "TEXT"),
                ("job_url", "TEXT"),
            ]
            for col_name, col_def in ja_adds:
                if col_name not in ja_cols:
                    cursor.execute(f"ALTER TABLE jobapplication ADD COLUMN {col_name} {col_def}")

            # projectrec migrations
            pr_cols = [col[1] for col in cursor.execute("PRAGMA table_info(projectrec)").fetchall()]
            pr_adds = [
                ("user_id", "INTEGER DEFAULT 1"),
                ("target_role", "TEXT"),
                ("difficulty", "TEXT"),
                ("timeline", "TEXT"),
                ("deliverables", "TEXT DEFAULT '[]'"),
                ("skills_demonstrated", "TEXT DEFAULT '[]'"),
                ("skill_gaps_addressed", "TEXT DEFAULT '[]'"),
            ]
            for col_name, col_def in pr_adds:
                if col_name not in pr_cols:
                    cursor.execute(f"ALTER TABLE projectrec ADD COLUMN {col_name} {col_def}")

            conn.connection.commit()
    except Exception as exc:
        logger.warning("SQLite schema migration check failed: %s", exc)




def get_session() -> Session:
    with Session(engine) as session:
        yield session

