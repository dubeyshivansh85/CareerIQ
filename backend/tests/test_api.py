import io
import json
import os
import sys
from fastapi.testclient import TestClient
from sqlmodel import Session, select

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from app.main import app
from app.database import engine
from app.models import LearningRoadmap, SkillGapAnalysis

client = TestClient(app)

def test_root():
    response = client.get("/")
    assert response.status_code == 404

def test_dashboard():
    response = client.get("/dashboard")
    assert response.status_code == 200
    data = response.json()
    assert "user_count" in data
    assert "sample_profile" in data

def test_job_description_submission():
    response = client.post("/job_description", json={"text": "Seeking Python and SQL expert with Docker experience."})
    assert response.status_code == 200
    data = response.json()
    assert data["message"] == "Job description saved"
    assert "extracted_skills" in data
    skill_names = [s["name"] for s in data["extracted_skills"]]
    assert "Python" in skill_names
    assert "SQL" in skill_names

def test_resume_upload_and_skill_gap():
    # Upload simulated text resume
    resume_text = "Proficient in Python, SQL, Machine Learning, Pandas, Scikit-learn, and Git."
    dummy_file = io.BytesIO(resume_text.encode("utf-8"))
    files = {"file": ("resume.txt", dummy_file, "text/plain")}
    upload_res = client.post("/resume/upload", files=files)
    assert upload_res.status_code == 200
    upload_data = upload_res.json()
    assert "extracted_skills" in upload_data
    resume_id = upload_data["resume_id"]
    skill_names = [s["name"] for s in upload_data["extracted_skills"]]
    assert "Python" in skill_names
    assert "Pandas" in skill_names
    assert "Scikit-Learn" in skill_names

    # Test POST /skill_gap with exact resume and job description
    jd_text = "Looking for Senior AI Engineer with Python, SQL, Machine Learning, Deep Learning, and Docker."
    gap_res = client.post(
        "/skill_gap",
        json={
            "user_id": 1,
            "resume_id": resume_id,
            "target_role": "Senior AI Engineer",
            "job_description_text": jd_text,
        },
    )
    assert gap_res.status_code == 200
    data = gap_res.json()
    assert data["match_percentage"] == 50.0  # 3 of 6 required skills (Python, SQL, Machine Learning)
    assert "Python" in data["matched"]
    assert "Machine Learning" in data["matched"]
    assert "SQL" in data["matched"]
    assert "Docker" in data["missing"]
    assert "Deep Learning" in data["missing"]
    assert "Deep Learning" in data["partial"]  # Transferable due to ML/Scikit-Learn
    assert data["analysis_id"] is not None

    # Verify record in SkillGapAnalysis DB table
    with Session(engine) as session:
        record = session.get(SkillGapAnalysis, data["analysis_id"])
        assert record is not None
        assert record.match_percentage == 50.0

    # Also verify GET /skill_gap returns the same analysis
    get_res = client.get(f"/skill_gap?user_id=1&resume_id={resume_id}")
    assert get_res.status_code == 200
    get_data = get_res.json()
    assert get_data["match_percentage"] == 50.0

def test_validation_errors():
    # Empty job description fails with 400
    bad_jd = client.post("/job_description", json={"text": ""})
    assert bad_jd.status_code == 400
    assert "empty" in bad_jd.json()["detail"].lower()

    # Empty job description in skill_gap fails with 400
    bad_gap = client.post("/skill_gap", json={"user_id": 9999, "job_description_text": ""})
    assert bad_gap.status_code == 400

def test_applications_crud():
    payload = {"company": "Tech Corp", "role": "Backend Engineer", "status": "Applied", "user_id": 1}
    create_res = client.post("/applications", json=payload)
    assert create_res.status_code == 200
    app_obj = create_res.json()
    app_id = app_obj["id"]
    assert app_obj["company"] == "Tech Corp"

    list_res = client.get("/applications")
    assert list_res.status_code == 200
    assert any(a["id"] == app_id for a in list_res.json())

    update_res = client.put(f"/applications/{app_id}", json={**payload, "status": "Interviewing"})
    assert update_res.status_code == 200
    assert update_res.json()["status"] == "Interviewing"

    del_res = client.delete(f"/applications/{app_id}")
    assert del_res.status_code == 200
    assert del_res.json()["deleted"] == app_id

def test_mock_interview_flow():
    gen_res = client.post("/mock_interview/generate", json={"user_id": 1, "target_role": "Python Developer"})
    assert gen_res.status_code == 200
    gen_data = gen_res.json()
    interview_id = gen_data["interview_id"]
    assert "questions" in gen_data

    submit_res = client.post(
        "/mock_interview/submit",
        json={"interview_id": interview_id, "answers": ["I have 3 years of Python experience.", "I use FastAPI."]},
    )
    assert submit_res.status_code == 200
    submit_data = submit_res.json()
    assert submit_data["interview_id"] == interview_id
    assert "evaluation" in submit_data

def test_learning_roadmap_dynamic_durations():
    # Test all 6 duration options: 2, 3, 4, 5, 6, 7 weeks
    for duration in [2, 3, 4, 5, 6, 7]:
        res = client.post(
            "/learning_roadmap/generate",
            json={
                "user_id": 1,
                "missing_skills": ["Docker", "React", "TypeScript"],
                "duration_weeks": duration,
                "hours_per_day": 3,
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert data["duration_weeks"] == duration
        assert data["hours_per_day"] == 3
        assert "roadmap" in data
        assert len(data["roadmap"]) == duration
        assert data["source"] in ["gemini_ai", "adaptive_fallback"]

        # Verify first week structure
        first_week = data["roadmap"][0]
        assert "week" in first_week
        assert "title" in first_week
        assert "tasks" in first_week
        assert len(first_week["tasks"]) >= 3

        # Verify SQLite persistence
        roadmap_id = data["roadmap_id"]
        with Session(engine) as session:
            db_record = session.get(LearningRoadmap, roadmap_id)
            assert db_record is not None
            assert db_record.duration_weeks == duration
            assert db_record.hours_per_day == 3
            stored_list = json.loads(db_record.roadmap_json)
            assert len(stored_list) == duration

    # Test GET /learning_roadmap returns the latest generated roadmap
    get_res = client.get("/learning_roadmap?user_id=1")
    assert get_res.status_code == 200
    latest_data = get_res.json()
    assert latest_data["duration_weeks"] == 7
    assert len(latest_data["roadmap"]) == 7
