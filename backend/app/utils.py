import os
import re
from pathlib import Path
from typing import Any, Dict, List, Set, Tuple

from pdfminer.high_level import extract_text as pdf_extract_text
from docx import Document

# Comprehensive technical skill dictionary for extraction & normalization
NORMALIZATION = {
    # Programming & Languages
    "python": "Python",
    "sql": "SQL",
    "javascript": "JavaScript",
    "typescript": "TypeScript",
    "node": "Node.js",
    "node.js": "Node.js",
    "nodejs": "Node.js",

    # Data Science & ML / AI
    "machine learning": "Machine Learning",
    "ml": "Machine Learning",
    "deep learning": "Deep Learning",
    "dl": "Deep Learning",
    "nlp": "Natural Language Processing",
    "natural language processing": "Natural Language Processing",
    "artificial intelligence": "Artificial Intelligence",
    "ai": "Artificial Intelligence",
    "generative ai": "Generative AI",
    "genai": "Generative AI",
    "pandas": "Pandas",
    "numpy": "NumPy",
    "scikit-learn": "Scikit-Learn",
    "sklearn": "Scikit-Learn",
    "tensorflow": "TensorFlow",
    "pytorch": "PyTorch",
    "data science": "Data Science",
    "statistics": "Statistics",

    # Backend & Web Frameworks
    "fastapi": "FastAPI",
    "flask": "Flask",
    "django": "Django",
    "react": "React",
    "react.js": "React",
    "reactjs": "React",
    "rest": "REST API",
    "rest api": "REST API",
    "graphql": "GraphQL",

    # Cloud, DevOps & Databases
    "docker": "Docker",
    "kubernetes": "Kubernetes",
    "k8s": "Kubernetes",
    "git": "Git",
    "github": "Git",
    "aws": "AWS",
    "azure": "Azure",
    "gcp": "GCP",
    "postgresql": "PostgreSQL",
    "postgres": "PostgreSQL",
    "redis": "Redis",
    "mongodb": "MongoDB",
    "linux": "Linux",
    "ci/cd": "CI/CD",
    "cicd": "CI/CD",
}

CATEGORIES = {
    "Python": "programming",
    "JavaScript": "programming",
    "TypeScript": "programming",
    "Node.js": "programming",
    "SQL": "databases",
    "PostgreSQL": "databases",
    "Redis": "databases",
    "MongoDB": "databases",
    "Machine Learning": "data science",
    "Deep Learning": "data science",
    "Natural Language Processing": "data science",
    "Artificial Intelligence": "data science",
    "Generative AI": "data science",
    "Pandas": "data science",
    "NumPy": "data science",
    "Scikit-Learn": "data science",
    "TensorFlow": "frameworks",
    "PyTorch": "frameworks",
    "Data Science": "data science",
    "Statistics": "data science",
    "FastAPI": "frameworks",
    "Flask": "frameworks",
    "Django": "frameworks",
    "React": "frameworks",
    "REST API": "backend",
    "GraphQL": "backend",
    "Docker": "tools",
    "Kubernetes": "tools",
    "Git": "tools",
    "AWS": "cloud",
    "Azure": "cloud",
    "GCP": "cloud",
    "Linux": "tools",
    "CI/CD": "tools",
}

# Mapping of required skills to related/prerequisite skills that make a candidate bridgeable
TRANSFERABLE_PREREQS: Dict[str, List[str]] = {
    "Deep Learning": ["Machine Learning", "Scikit-Learn", "Python"],
    "PyTorch": ["TensorFlow", "Scikit-Learn", "Machine Learning", "Python"],
    "TensorFlow": ["PyTorch", "Scikit-Learn", "Machine Learning", "Python"],
    "Natural Language Processing": ["Machine Learning", "Python", "Pandas"],
    "Generative AI": ["Machine Learning", "Python", "Natural Language Processing"],
    "Kubernetes": ["Docker", "Linux"],
    "Docker": ["Linux", "Git"],
    "FastAPI": ["Python", "Flask", "Django"],
    "TypeScript": ["JavaScript"],
    "React": ["JavaScript"],
    "PostgreSQL": ["SQL"],
    "Redis": ["SQL", "PostgreSQL"],
    "Scikit-Learn": ["Pandas", "NumPy", "Python"],
    "Pandas": ["Python", "SQL"],
}

def extract_text_from_file(file_path: Path) -> str:
    """Extract plain text from PDF, DOCX, or TXT files.
    Returns empty string on failure.
    """
    suffix = file_path.suffix.lower()
    try:
        if suffix == ".pdf":
            return pdf_extract_text(str(file_path)) or ""
        if suffix == ".docx":
            doc = Document(str(file_path))
            return "\n".join([p.text for p in doc.paragraphs if p.text])
        if suffix in (".txt", ".md"):
            return file_path.read_text(encoding="utf-8", errors="ignore")
    except Exception:
        return ""
    return ""

def normalize_skill(raw: str) -> str:
    key = raw.strip().lower()
    return NORMALIZATION.get(key, raw.title())

def extract_skills(text: str) -> List[Dict[str, str]]:
    """Extract technical skills from text using boundary-safe keyword matching.
    Returns list of dicts: [{"name": <canonical>, "category": <category>}].
    """
    if not text:
        return []

    found: Set[str] = set()
    lowered = text.lower()

    # Sort keys by length descending so multi-word phrases match before substrings
    sorted_keys = sorted(NORMALIZATION.keys(), key=lambda k: len(k), reverse=True)

    for key in sorted_keys:
        # Match using word/token boundaries
        pattern = rf'(?<![a-zA-Z0-9]){re.escape(key)}(?![a-zA-Z0-9])'
        if re.search(pattern, lowered):
            canon = normalize_skill(key)
            found.add(canon)

    result = []
    for skill in sorted(found):
        category = CATEGORIES.get(skill, "other")
        result.append({"name": skill, "category": category})
    return result

def compare_skills(resume_skills: List[str], job_skills: List[str]) -> Tuple[List[str], List[str], List[str]]:
    """Return (matched, missing, partial/transferable) skill lists.
    - matched: Skills present in both resume and job description.
    - missing: Skills required by job but absent in resume.
    - partial: Missing skills where candidate possesses adjacent or prerequisite foundation skills.
    """
    # Normalize skill names for clean set operations
    norm_resume = {normalize_skill(s): s for s in resume_skills}
    norm_job = {normalize_skill(s): s for s in job_skills}

    resume_set = set(norm_resume.keys())
    job_set = set(norm_job.keys())

    matched_keys = sorted(list(resume_set & job_set))
    missing_keys = sorted(list(job_set - resume_set))

    # Detect transferable / bridgeable skills
    partial_keys = []
    for m in missing_keys:
        prereqs = TRANSFERABLE_PREREQS.get(m, [])
        if any(p in resume_set for p in prereqs):
            partial_keys.append(m)

    matched = [norm_job.get(k, k) for k in matched_keys]
    missing = [norm_job.get(k, k) for k in missing_keys]
    partial = [norm_job.get(k, k) for k in partial_keys]

    return matched, missing, partial

def extract_profile_metadata(text: str, extracted_skills: List[Dict[str, str]]) -> Dict[str, Any]:
    """Extract candidate name, current role, summary, education, experience level,
    categorized skills, and projects from resume text.
    """
    lines = [line.strip() for line in (text or "").split("\n") if line.strip()]

    # 1. Candidate Name (from first few lines, filtering email/URL/headers)
    candidate_name = "Candidate"
    for line in lines[:5]:
        if not re.search(r"(@|https?://|\bphone\b|\bemail\b|\bcurriculum\b|\bresume\b|\bcv\b)", line, re.I):
            clean = re.sub(r"[^a-zA-Z\s\.\-]", "", line).strip()
            if 2 <= len(clean.split()) <= 4:
                candidate_name = clean
                break

    # 2. Current Role
    current_role = None
    role_pattern = r"\b(engineer|developer|scientist|analyst|architect|specialist|researcher|consultant|manager|lead)\b"
    for line in lines[1:6]:
        if re.search(role_pattern, line, re.I) and not re.search(r"(@|https?://)", line):
            current_role = line.strip("-|• ")
            break
    if not current_role:
        ai_count = sum(1 for s in extracted_skills if s.get("category") == "data science")
        current_role = "Data Scientist & ML Practitioner" if ai_count >= 2 else "Software Engineer"

    # 3. Professional Summary
    summary = ""
    m_sum = re.search(
        r"(?:Professional\s+Summary|Summary|Executive\s+Summary|Career\s+Objective|About\s+Me|Profile)[:\s]+(.*?)(?=\n\s*(?:Education|Technical\s+Skills|Skills|Experience|Work\s+History|Projects)|$)",
        text,
        re.I | re.S,
    )
    if m_sum:
        summary = " ".join(m_sum.group(1).split())[:400]
    elif lines:
        # Fallback to lines 2-4 if they read like a summary statement
        for l in lines[1:5]:
            if len(l.split()) >= 8 and not re.search(r"(@|https?://)", l):
                summary = l
                break

    # 4. Education
    education = ""
    m_edu = re.search(
        r"(?:Education|Academic\s+Background)[:\s]+(.*?)(?=\n\s*(?:Technical\s+Skills|Skills|Experience|Work\s+History|Projects)|$)",
        text,
        re.I | re.S,
    )
    if m_edu:
        edu_lines = [l.strip("-*• \t") for l in m_edu.group(1).split("\n") if l.strip("-*• \t")]
        education = "; ".join(edu_lines[:2])
    else:
        # Scan for common degree mentions
        deg_match = re.search(r"\b(B\.?S\.?|M\.?S\.?|B\.?Tech|B\.?E\.?|Ph\.?D|Bachelor|Master)[^\n\.,;]+(?:in\s+[^\n\.,;]+)?", text, re.I)
        if deg_match:
            education = deg_match.group(0).strip()

    # 5. Experience Level
    exp_level = "Mid-Level"
    if re.search(r"\b(senior|lead|principal|staff|architect|5\+\s*years|6\+\s*years|7\+\s*years|8\+\s*years)\b", text, re.I):
        exp_level = "Senior"
    elif re.search(r"\b(junior|entry|intern|graduate|student|0-1\s*years|fresh)\b", text, re.I):
        exp_level = "Entry-Level"

    # 6. Categorized skills
    prog = [s["name"] for s in extracted_skills if s.get("category") == "programming"]
    ds_ai = [
        s["name"]
        for s in extracted_skills
        if s.get("category") == "data science"
        or s["name"] in ["PyTorch", "TensorFlow", "Pandas", "NumPy", "Scikit-Learn"]
    ]
    fw = [
        s["name"]
        for s in extracted_skills
        if s.get("category") in ["frameworks", "backend"] and s["name"] not in ds_ai
    ]
    tools = [s["name"] for s in extracted_skills if s.get("category") in ["tools", "databases", "cloud"]]

    # 7. Projects
    projects = []
    m_proj = re.search(
        r"(?:Projects|Key\s+Projects|Academic\s+Projects|Selected\s+Projects)[:\s]+(.*?)(?=\n\s*(?:Education|Technical\s+Skills|Skills|Experience|Work\s+History)|$)",
        text,
        re.I | re.S,
    )
    if m_proj:
        proj_lines = [p.strip("-*• \t") for p in m_proj.group(1).split("\n") if p.strip("-*• \t")]
        projects = proj_lines[:4]

    return {
        "candidate_name": candidate_name,
        "current_role": current_role,
        "summary": summary,
        "education": education,
        "experience_level": exp_level,
        "programming_languages": prog,
        "data_science_ai_skills": ds_ai,
        "frameworks_libraries": fw,
        "tools_technologies": tools,
        "projects": projects,
    }
