import io
import json
import os
import sys
from fastapi.testclient import TestClient
from sqlmodel import Session, select

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from app.main import app
from app.database import engine
from app.models import Profile, JobApplication, ProjectRec, LearningRoadmap

client = TestClient(app)

def test_candidate_profile_get_and_put():
    # 1. Profile retrieval
    res = client.get("/candidate_profile?user_id=1")
    assert res.status_code == 200
    profile = res.json()
    assert "user_id" in profile
    assert "technical_skills" in profile
    assert "target_role" in profile

    # 2. Update profile
    update_data = {
        "user_id": 1,
        "candidate_name": "Dr. Sarah Chen",
        "current_role": "Data Analyst",
        "target_role": "Machine Learning Engineer",
        "experience_level": "Mid-Level",
        "technical_skills": ["Python", "SQL", "Pandas", "Scikit-Learn", "PyTorch"],
        "missing_skills": ["MLOps", "Docker", "Kubernetes"],
    }
    put_res = client.put("/candidate_profile", json=update_data)
    assert put_res.status_code == 200
    saved = put_res.json()
    assert saved["candidate_name"] == "Dr. Sarah Chen"
    assert saved["target_role"] == "Machine Learning Engineer"
    assert "PyTorch" in saved["technical_skills"]

def test_ai_ml_candidate_portfolio_and_interview_personalization():
    # Setup candidate profile for AI/ML Engineer
    ai_profile = {
        "user_id": 1,
        "candidate_name": "Alex Mercer",
        "current_role": "Junior Data Scientist",
        "target_role": "Machine Learning Engineer",
        "technical_skills": ["Python", "Pandas", "NumPy", "Scikit-Learn", "TensorFlow"],
        "data_science_ai_skills": ["Machine Learning", "Deep Learning", "NLP"],
        "missing_skills": ["Docker", "MLflow", "Model Serving"],
    }
    client.put("/candidate_profile", json=ai_profile)

    # 1. Verify Portfolio recommendations adapt to AI/ML target role
    port_res = client.get("/portfolio/recommend?user_id=1")
    assert port_res.status_code == 200
    port_data = port_res.json()
    assert port_data["target_role"] == "Machine Learning Engineer"
    assert len(port_data["projects"]) >= 2
    
    # Check that recommended projects have AI/ML context and structured fields
    combined_content = " ".join([f"{p['title']} {p.get('description', '')}" for p in port_data["projects"]]).lower()
    assert any(term in combined_content for term in ["churn", "nlp", "semantic", "automl", "machine learning", "model", "rag", "deep learning", "pipeline", "feature store", "ai"])
    
    first_proj = port_data["projects"][0]
    assert "skills_demonstrated" in first_proj
    assert "skill_gaps_addressed" in first_proj
    assert "deliverables" in first_proj

    # 2. Verify Mock Interview generates questions tailored to AI/ML
    interview_res = client.post("/mock_interview/generate", json={"user_id": 1, "target_role": "Machine Learning Engineer"})
    assert interview_res.status_code == 200
    interview_data = interview_res.json()
    assert len(interview_data["questions"]) >= 3
    interview_text = " ".join(interview_data["questions"]).lower()
    assert any(term in interview_text for term in ["model", "learning", "data", "feature", "pipeline", "overfitting", "validation", "neural", "algorithm"])

    # 3. Verify Mock Interview evaluation uses 4-pillar rubric
    sub_res = client.post(
        "/mock_interview/submit",
        json={
            "interview_id": interview_data["interview_id"],
            "answers": [
                "I use cross-validation and regularized loss to prevent overfitting.",
                "For feature engineering, I handle missing values with median imputation and encode categoricals.",
                "I monitor drift using population stability index and retrain pipelines with MLflow."
            ]
        }
    )
    assert sub_res.status_code == 200
    eval_data = sub_res.json()["evaluation"]
    assert "technical_accuracy" in eval_data
    assert "relevance" in eval_data
    assert "completeness" in eval_data
    assert "clarity" in eval_data
    assert "overall_score" in eval_data
    assert 0 <= eval_data["overall_score"] <= 100

def test_backend_candidate_personalization_shift():
    # Shift candidate to Backend / Systems Engineer
    backend_profile = {
        "user_id": 1,
        "candidate_name": "Jordan Lee",
        "current_role": "Software Developer",
        "target_role": "Senior Backend Engineer",
        "technical_skills": ["Go", "FastAPI", "PostgreSQL", "Docker", "Redis"],
        "missing_skills": ["Kubernetes", "gRPC", "Kafka"],
    }
    client.put("/candidate_profile", json=backend_profile)

    # Verify Portfolio recommendations shift to backend / distributed systems
    port_res = client.get("/portfolio/recommend?user_id=1")
    assert port_res.status_code == 200
    port_data = port_res.json()
    assert port_data["target_role"] == "Senior Backend Engineer"
    
    combined_content = " ".join([f"{p['title']} {p.get('description', '')}" for p in port_data["projects"]]).lower()
    assert any(term in combined_content for term in ["queue", "gateway", "distributed", "cache", "backend", "api", "microservice", "pipeline", "service", "system", "restful"])

    # Verify Mock Interview generates backend-focused questions
    interview_res = client.post("/mock_interview/generate", json={"user_id": 1, "target_role": "Senior Backend Engineer"})
    assert interview_res.status_code == 200
    interview_text = " ".join(interview_res.json()["questions"]).lower()
    assert any(term in interview_text for term in ["concurrency", "database", "api", "scale", "system", "transaction", "architecture", "backend", "service", "thread", "memory"])

def test_dashboard_reflects_unified_profile_and_stats():
    # Setup application data
    client.post("/applications", json={"company": "OpenAI", "role": "ML Engineer", "status": "Interviewing", "user_id": 1})
    client.post("/applications", json={"company": "Anthropic", "role": "Research Engineer", "status": "Applied", "user_id": 1})

    res = client.get("/dashboard")
    assert res.status_code == 200
    data = res.json()
    
    assert data["has_profile"] is True
    assert data["target_role"] == "Senior Backend Engineer"
    assert data["total_applications"] >= 2
    assert data["interviews_count"] >= 1
    assert data["readiness_score"] >= 0
    assert len(data["recommended_projects"]) >= 1

