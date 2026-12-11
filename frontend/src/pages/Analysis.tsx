// src/pages/Analysis.tsx
import { useEffect, useState } from 'react';
import { apiUrl } from '../api';
import ResumeUpload from '../components/ResumeUpload';
import JobForm from '../components/JobForm';
import AnalysisResult from '../components/AnalysisResult';

type ResumeInfo = {
  id: number;
  filename: string;
  skillsCount: number;
};

const Analysis = () => {
  const [analysis, setAnalysis] = useState<any>(null);
  const [currentResume, setCurrentResume] = useState<ResumeInfo | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');

  // On mount, check if there is an existing resume or analysis in DB
  useEffect(() => {
    fetch(apiUrl('/api/skill_gap?user_id=1'))
      .then(async (res) => {
        if (res.ok) {
          const data = await res.json();
          if (data && data.resume_id) {
            setCurrentResume({
              id: data.resume_id,
              filename: 'Uploaded Resume',
              skillsCount: data.resume_skills?.length || data.matched?.length || 0,
            });
            // Only set analysis if it was already performed with actual matched/missing
            if (data.matched?.length || data.missing?.length) {
              setAnalysis(data);
            }
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleResumeSuccess = (data: { resumeId: number; filename: string; skills: any[] }) => {
    setCurrentResume({
      id: data.resumeId,
      filename: data.filename,
      skillsCount: data.skills.length,
    });
    setError('');
  };

  const handleSubmit = async (jobDesc: string, targetRole: string) => {
    if (!currentResume && !analysis?.resume_id) {
      setError('Please upload your resume before analyzing career fit.');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const res = await fetch(apiUrl('/api/skill_gap'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: 1,
          resume_id: currentResume?.id,
          target_role: targetRole,
          job_description_text: jobDesc,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.detail || `Analysis request failed with status ${res.status}`);
      }

      const gapData = await res.json();
      setAnalysis(gapData);

      // Smooth scroll to results
      setTimeout(() => {
        const resultsEl = document.getElementById('analysis-results-section');
        if (resultsEl) {
          resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
    } catch (e: any) {
      setError(e.message || 'An error occurred during career fit analysis.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="page-container">
      {/* Header */}
      <div className="page-header">
        <div>
          <div className="page-title">
            <span>Career Pivot Analysis</span>
            <span className="badge badge-primary">Skill Intelligence</span>
          </div>
          <p className="page-subtitle">
            Extract skills from your resume, compare against target job requirements, and identify high-impact gaps.
          </p>
        </div>
      </div>

      {error && (
        <div style={{ background: 'var(--danger-bg)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 'var(--radius-md)', padding: '12px 16px', marginBottom: '1.5rem', color: '#FCA5A5', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '16px' }}>&#9888;</span>
          <span>{error}</span>
        </div>
      )}

      {/* Two Column Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: analysis ? '1fr' : '1.1fr 0.9fr', gap: '1.5rem' }}>
        <div>
          <ResumeUpload
            onUploadSuccess={handleResumeSuccess}
            currentResume={currentResume}
          />
          <JobForm
            onSubmit={handleSubmit}
            isLoading={isLoading}
            hasResume={!!currentResume || !!analysis?.resume_id}
          />
        </div>

        {/* If no analysis yet, show helper card */}
        {!analysis && (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: '3rem 2rem', border: '1px dashed var(--border-card)' }}>
            <div style={{ width: '56px', height: '56px', borderRadius: 'var(--radius-full)', background: 'rgba(139, 92, 246, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-primary)', marginBottom: '1rem' }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
              </svg>
            </div>
            <h3 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
              Real-Time Gap Engine
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', maxWidth: '320px', lineHeight: 1.5 }}>
              1. Upload your resume above.<br />
              2. Paste a job description on the left.<br />
              3. Click <strong>Analyze Career Fit</strong> to instantly see matched, missing, and transferable skills.
            </p>
          </div>
        )}
      </div>

      {/* Results View */}
      {analysis && (
        <div id="analysis-results-section">
          <AnalysisResult data={analysis} />
        </div>
      )}
    </div>
  );
};

export default Analysis;
