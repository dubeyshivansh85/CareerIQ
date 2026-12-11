// src/components/JobForm.tsx
import { useState } from 'react';

type Props = {
  onSubmit: (jobDesc: string, targetRole: string) => void;
  isLoading?: boolean;
  hasResume?: boolean;
};

const JobForm = ({ onSubmit, isLoading, hasResume = true }: Props) => {
  const [role, setRole] = useState('Senior Full Stack Engineer');
  const [text, setText] = useState('');
  const [validationError, setValidationError] = useState('');

  const sampleJDs: { [key: string]: string } = {
    'Full Stack Engineer': 'We are looking for a Full Stack Engineer with strong experience in Python, FastAPI, React, TypeScript, SQL, Docker, and Git. The ideal candidate builds responsive web applications and designs scalable microservices.',
    'AI & Data Scientist': 'Seeking an AI & Data Science Specialist proficient in Python, SQL, Machine Learning, Pandas, Scikit-Learn, PyTorch, and Deep Learning. Must have experience building data pipelines and training predictive models.',
    'DevOps / Cloud Specialist': 'Looking for a Cloud DevOps Engineer with deep hands-on expertise in Docker, Kubernetes, AWS, Git, Linux, and CI/CD pipelines. Familiarity with Python automation and infrastructure monitoring is a plus.',
  };

  const handlePresetSelect = (presetRole: string) => {
    setRole(presetRole);
    if (sampleJDs[presetRole]) {
      setText(sampleJDs[presetRole]);
      setValidationError('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError('');

    if (!role.trim()) {
      setValidationError('Please specify a target career role.');
      return;
    }

    if (!text.trim()) {
      setValidationError('Please paste or write the target job requirements.');
      return;
    }

    onSubmit(text.trim(), role.trim());
  };

  return (
    <div className="card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '8px' }}>
        <h3 className="card-title" style={{ margin: 0 }}>2. Target Role & Job Specification</h3>
        <span className="badge badge-cyan">Requirements Parser</span>
      </div>
      <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
        Specify your pivot target role and paste the job description to match skills against industry expectations.
      </p>

      {validationError && (
        <div style={{ background: 'var(--danger-bg)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 'var(--radius-md)', padding: '10px 14px', marginBottom: '1rem', color: '#FCA5A5', fontSize: '13px' }}>
          {validationError}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {/* Target Role Input */}
        <div style={{ marginBottom: '1rem' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '6px' }}>
            Target Career Role
          </label>
          <input
            type="text"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setValidationError('');
            }}
            placeholder="e.g. Senior Backend Engineer"
            style={{ width: '100%', boxSizing: 'border-box' }}
          />
        </div>

        {/* Preset Chips */}
        <div style={{ marginBottom: '1rem' }}>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginRight: '8px' }}>
            Quick Templates:
          </span>
          <div style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
            {Object.keys(sampleJDs).map((pRole) => (
              <button
                type="button"
                key={pRole}
                onClick={() => handlePresetSelect(pRole)}
                className="badge badge-primary"
                style={{ cursor: 'pointer', border: '1px solid rgba(139, 92, 246, 0.4)', background: 'var(--bg-input)' }}
              >
                {pRole}
              </button>
            ))}
          </div>
        </div>

        {/* Job Description Textarea */}
        <div style={{ marginBottom: '1.25rem' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '6px' }}>
            Job Description Requirements
          </label>
          <textarea
            rows={6}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setValidationError('');
            }}
            placeholder="Paste target job responsibilities, qualifications, and required tech stack (e.g. Python, SQL, Docker, React, Machine Learning, Pandas, Scikit-learn)..."
            style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical' }}
          />
        </div>

        {!hasResume && (
          <div style={{ fontSize: '12px', color: 'var(--warning)', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span>&#9888;</span> Note: Upload a resume above first to enable career fit comparison.
          </div>
        )}

        <button
          type="submit"
          disabled={!text.trim() || isLoading}
          className="btn-primary"
          style={{ width: '100%', padding: '12px' }}
        >
          {isLoading ? (
            <span>Computing Skill Vectors & Gap Matrix...</span>
          ) : (
            <>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              Analyze Career Fit & Skill Gap
            </>
          )}
        </button>
      </form>
    </div>
  );
};

export default JobForm;
