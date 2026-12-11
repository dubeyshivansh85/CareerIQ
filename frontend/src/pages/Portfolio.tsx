// src/pages/Portfolio.tsx
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiUrl } from '../api';

type Project = {
  title: string;
  description: string;
  difficulty?: 'Intermediate' | 'Advanced' | 'Production Grade' | string;
  skills?: string[];
  skills_demonstrated?: string[];
  skill_gaps_addressed?: string[];
  timeline?: string;
  deliverables?: string[];
};

const Portfolio = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [targetRole, setTargetRole] = useState<string>('Software Engineer');
  const [skillsInput, setSkillsInput] = useState<string>('');
  const [isRegenerating, setIsRegenerating] = useState<boolean>(false);
  const [isAiGenerated, setIsAiGenerated] = useState<boolean>(true);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const loadProjects = async (roleOverride?: string, skillsOverride?: string[]) => {
    setLoading(true);
    try {
      // First fetch candidate profile to ensure role & skills synchronization
      let currentRole = roleOverride || targetRole;
      let skillsToUse = skillsOverride;

      if (!roleOverride && !skillsOverride) {
        const profRes = await fetch(apiUrl('/api/candidate_profile?user_id=1'));
        if (profRes.ok) {
          const profile = await profRes.json();
          if (profile.target_role) {
            currentRole = profile.target_role;
            setTargetRole(profile.target_role);
          }
          if (profile.missing_skills && profile.missing_skills.length > 0) {
            skillsToUse = profile.missing_skills;
            setSkillsInput(profile.missing_skills.join(', '));
          } else if (profile.technical_skills && profile.technical_skills.length > 0) {
            setSkillsInput(profile.technical_skills.slice(0, 4).join(', '));
          }
        }
      }

      const res = await fetch(apiUrl('/api/portfolio/recommend'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: 1,
          target_role: currentRole,
          missing_skills: skillsToUse,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.target_role) setTargetRole(data.target_role);
        setIsAiGenerated(data.is_ai_generated ?? true);
        const recs = data.recommendations;
        if (Array.isArray(recs) && recs.length > 0) {
          const enriched: Project[] = recs.map((p: any, idx: number) => ({
            title: p.title || `Strategic Project #${idx + 1}`,
            description: p.description || 'Targeted project built to demonstrate production competency.',
            difficulty: p.difficulty || (idx === 0 ? 'Advanced' : idx === 1 ? 'Production Grade' : 'Intermediate'),
            timeline: p.timeline || (idx === 0 ? '2-3 Weeks' : '2 Weeks'),
            skills_demonstrated: p.skills_demonstrated || p.skills || ['Core Foundations'],
            skill_gaps_addressed: p.skill_gaps_addressed || ['Production Architecture'],
            deliverables: p.deliverables || [
              'Architectural design document and data flow diagram',
              'Containerized application with automated CI/CD build check',
              'Published GitHub repository with comprehensive README and video demo',
            ],
          }));
          setProjects(enriched);
        }
      }
    } catch (e) {
      console.warn('Portfolio recommendations load error:', e);
    } finally {
      setLoading(false);
      setIsRegenerating(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const handleRegenerate = (e: React.FormEvent) => {
    e.preventDefault();
    setIsRegenerating(true);
    const skillsList = skillsInput
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    loadProjects(targetRole, skillsList);
  };

  const copySpec = (proj: Project, index: number) => {
    const textToCopy = `# ${proj.title}\n\n${proj.description}\n\nDemonstrates: ${proj.skills_demonstrated?.join(', ')}\nBridges Gaps: ${proj.skill_gaps_addressed?.join(', ')}\nTimeline: ${proj.timeline}`;
    navigator.clipboard.writeText(textToCopy);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const getDifficultyBadge = (diff?: string) => {
    switch (diff) {
      case 'Production Grade':
        return <span className="badge badge-primary">Production Grade</span>;
      case 'Advanced':
        return <span className="badge badge-warning">Advanced</span>;
      default:
        return <span className="badge badge-cyan">Intermediate</span>;
    }
  };

  return (
    <div className="page-container">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <div className="page-title">
            <span>Strategic Portfolio Recommendations</span>
            <span className="badge badge-primary">Role-Aligned</span>
            {isAiGenerated ? (
              <span className="badge badge-cyan" style={{ fontSize: '11px' }}>Gemini AI Custom</span>
            ) : (
              <span className="badge badge-warning" style={{ fontSize: '11px' }}>Curated Curriculum</span>
            )}
          </div>
          <p className="page-subtitle">
            Stand out with high-signal projects chosen specifically to validate candidate competence in{' '}
            <strong style={{ color: 'var(--accent-secondary)' }}>{targetRole}</strong> stacks.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <Link to="/analysis" className="btn-secondary">
            &larr; Update Career Analysis
          </Link>
        </div>
      </div>

      {/* Role & Skills Input Filter */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        <form onSubmit={handleRegenerate} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '220px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                Target Career Role:
              </label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. Data Scientist, Machine Learning Engineer, Backend Engineer"
                style={{ width: '100%', boxSizing: 'border-box' }}
              />
            </div>
            <div style={{ flex: 2, minWidth: '280px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                Skills & Gaps to Demonstrate in Projects:
              </label>
              <input
                type="text"
                value={skillsInput}
                onChange={(e) => setSkillsInput(e.target.value)}
                placeholder="e.g. Scikit-Learn, PyTorch, Pandas, Docker, Kubernetes"
                style={{ width: '100%', boxSizing: 'border-box' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Projects demonstrate candidate competencies while closing identified skill gaps.
            </div>
            <button type="submit" disabled={isRegenerating || loading} className="btn-primary">
              {isRegenerating ? (
                <span>Synthesizing Tailored Specs...</span>
              ) : (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                  </svg>
                  Generate Projects for {targetRole}
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Projects Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.5rem' }}>
        {projects.map((proj, idx) => (
          <div
            key={idx}
            className="card card-hover"
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              background: 'linear-gradient(180deg, var(--bg-card) 0%, rgba(23, 27, 36, 0.7) 100%)',
            }}
          >
            <div>
              {/* Header Badges */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                {getDifficultyBadge(proj.difficulty)}
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  &#9201; {proj.timeline || '2 Weeks'}
                </span>
              </div>

              {/* Title & Description */}
              <h3 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.4, marginBottom: '8px' }}>
                {proj.title}
              </h3>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '1rem' }}>
                {proj.description}
              </p>

              {/* Skills Demonstrated vs Gaps Addressed */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '1.25rem' }}>
                {proj.skills_demonstrated && proj.skills_demonstrated.length > 0 && (
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--success)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '4px' }}>
                      &#10003; Skills Demonstrated:
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {proj.skills_demonstrated.map((s, sIdx) => (
                        <span key={sIdx} className="badge badge-success" style={{ fontSize: '11px', padding: '3px 8px' }}>
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {proj.skill_gaps_addressed && proj.skill_gaps_addressed.length > 0 && (
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--accent-primary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '4px' }}>
                      &uarr; Skill Gaps Addressed:
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {proj.skill_gaps_addressed.map((g, gIdx) => (
                        <span key={gIdx} className="badge badge-primary" style={{ fontSize: '11px', padding: '3px 8px' }}>
                          +{g}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Key Deliverables */}
              {proj.deliverables && proj.deliverables.length > 0 && (
                <div style={{ background: 'var(--bg-input)', padding: '12px', borderRadius: 'var(--radius-md)', marginBottom: '1.25rem', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '6px' }}>
                    Key Architecture Deliverables:
                  </div>
                  <ul style={{ paddingLeft: '1.2rem', margin: 0, fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                    {proj.deliverables.map((del, dIdx) => (
                      <li key={dIdx} style={{ marginBottom: '4px' }}>
                        {del}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Action Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '1rem', borderTop: '1px solid var(--border-subtle)' }}>
              <button
                onClick={() => copySpec(proj, idx)}
                className="btn-secondary"
                style={{ fontSize: '12px', padding: '7px 12px' }}
              >
                {copiedIndex === idx ? (
                  <>&#10003; Spec Copied!</>
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    Copy Spec
                  </>
                )}
              </button>

              <Link to="/learning-roadmap" className="btn-ghost" style={{ fontSize: '12px', color: 'var(--accent-primary)' }}>
                Map to Roadmap &rarr;
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Portfolio;