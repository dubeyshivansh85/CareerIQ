// src/components/AnalysisResult.tsx
import React from 'react';
import { Link } from 'react-router-dom';

type Props = {
  data: {
    matched?: string[];
    missing?: string[];
    partial?: string[];
    match_percentage?: number;
    explanation?: string;
  } | null;
};

const AnalysisResult: React.FC<Props> = ({ data }) => {
  if (!data) return null;

  const matchPct = data.match_percentage ?? 0;
  const matched = data.matched || [];
  const missing = data.missing || [];
  const partial = data.partial || [];
  const total = matched.length + missing.length;

  const getScoreColor = (score: number) => {
    if (score >= 75) return 'var(--success)';
    if (score >= 50) return 'var(--warning)';
    return 'var(--danger)';
  };

  return (
    <div className="card" style={{ marginTop: '2rem', border: '1px solid rgba(139, 92, 246, 0.3)', background: 'linear-gradient(180deg, var(--bg-card) 0%, rgba(17, 20, 27, 0.8) 100%)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
        <div>
          <span className="badge badge-primary" style={{ marginBottom: '8px' }}>
            Career Match Intelligence
          </span>
          <h2 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)' }}>
            Fit Assessment Results
          </h2>
        </div>

        {/* Big Score Pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'var(--bg-input)', padding: '10px 18px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-card)' }}>
          <div style={{ fontSize: '32px', fontWeight: 800, color: getScoreColor(matchPct), letterSpacing: '-0.04em' }}>
            {matchPct}%
          </div>
          <div style={{ lineHeight: 1.2 }}>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>Skill Match Score</div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{matched.length} of {total} core criteria</div>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
          <span>Skill Alignment</span>
          <span style={{ fontWeight: 600, color: getScoreColor(matchPct) }}>
            {matchPct >= 70 ? 'Strong Candidate Fit' : matchPct >= 45 ? 'Moderate Gap (Bridgeable)' : 'Substantial Transition Needed'}
          </span>
        </div>
        <div className="progress-container" style={{ height: '10px' }}>
          <div
            className="progress-fill"
            style={{
              width: `${matchPct}%`,
              background: matchPct >= 70 
                ? 'linear-gradient(90deg, #10B981, #06B6D4)' 
                : matchPct >= 45 
                  ? 'linear-gradient(90deg, #8B5CF6, #F59E0B)' 
                  : 'linear-gradient(90deg, #EF4444, #F59E0B)',
            }}
          />
        </div>
      </div>

      {/* AI Explanation Callout */}
      {data.explanation && (
        <div style={{ background: 'rgba(139, 92, 246, 0.08)', border: '1px solid rgba(139, 92, 246, 0.25)', borderRadius: 'var(--radius-md)', padding: '14px 16px', marginBottom: '1.5rem', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
          <div style={{ color: 'var(--accent-primary)', marginTop: '2px', flexShrink: 0 }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
          </div>
          <p style={{ fontSize: '13px', color: '#E2E8F0', lineHeight: 1.5 }}>
            {data.explanation}
          </p>
        </div>
      )}

      {/* 3-Category Breakdown */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
        {/* Matched Skills */}
        <div style={{ background: 'var(--bg-input)', padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--success)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Matched Skills ({matched.length})
            </span>
            <span className="badge badge-success" style={{ padding: '2px 6px', fontSize: '10px' }}>&#10003; Verified</span>
          </div>
          {matched.length === 0 ? (
            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>None identified yet</p>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {matched.map((skill, idx) => (
                <span key={idx} className="badge badge-success">
                  {skill}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Missing Skills */}
        <div style={{ background: 'var(--bg-input)', padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--danger)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Missing Skills ({missing.length})
            </span>
            <span className="badge badge-danger" style={{ padding: '2px 6px', fontSize: '10px' }}>Priority Gaps</span>
          </div>
          {missing.length === 0 ? (
            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>All required skills matched!</p>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {missing.map((skill, idx) => (
                <span key={idx} className="badge badge-danger">
                  + {skill}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Partial or Secondary Skills */}
        <div style={{ background: 'var(--bg-input)', padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--accent-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Bridgeable Skills ({partial.length || 0})
            </span>
            <span className="badge badge-cyan" style={{ padding: '2px 6px', fontSize: '10px' }}>Transferable</span>
          </div>
          {partial.length === 0 ? (
            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Ready for custom roadmap build</p>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {partial.map((skill, idx) => (
                <span key={idx} className="badge badge-cyan">
                  {skill}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Action Footer */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', flexWrap: 'wrap' }}>
        <Link to="/learning-roadmap" className="btn-primary">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
          Build Learning Roadmap for Missing Skills
        </Link>
        <Link to="/portfolio" className="btn-secondary">
          View Recommended Projects
        </Link>
      </div>
    </div>
  );
};

export default AnalysisResult;
