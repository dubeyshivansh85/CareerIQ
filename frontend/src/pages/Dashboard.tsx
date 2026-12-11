// src/pages/Dashboard.tsx
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiUrl } from '../api';
import './Dashboard.css';

type RecommendedProject = {
  title: string;
  description: string;
  difficulty: string;
  skills: string[];
};

type Application = {
  id: number;
  company: string;
  role: string;
  status: string;
  applied_at: string;
  job_url?: string;
};

type DashboardData = {
  user_count: number;
  candidate_name: string;
  current_role: string;
  target_role: string;
  experience_level: string;
  match_percentage: number;
  readiness_score: number;
  matched_skills: string[];
  missing_skills: string[];
  partial_skills: string[];
  total_applications: number;
  active_interviews: number;
  offers_received: number;
  recent_applications: Application[];
  interview_score: number | null;
  interview_feedback: string | null;
  roadmap_weeks: number;
  roadmap_tasks_count: number;
  recommended_projects: RecommendedProject[];
  has_profile: boolean;
};

const Dashboard = () => {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch(apiUrl('/api/dashboard'));
        if (res.ok) {
          const data = await res.json();
          setDashboard(data);
        }
      } catch (err) {
        console.error('Failed to load dashboard data', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'offer':
      case 'offered':
        return <span className="badge badge-success">Offer</span>;
      case 'interviewing':
      case 'interview':
        return <span className="badge badge-cyan">Interviewing</span>;
      case 'rejected':
        return <span className="badge badge-danger">Rejected</span>;
      default:
        return <span className="badge badge-primary">Applied</span>;
    }
  };

  const candidateName = dashboard?.candidate_name && dashboard.candidate_name !== 'Candidate'
    ? dashboard.candidate_name
    : null;
  const targetRole = dashboard?.target_role || 'Target Role';
  const matchScore = dashboard?.match_percentage ?? 0;
  const readinessScore = dashboard?.readiness_score ?? 0;
  const matchedSkills = dashboard?.matched_skills || [];
  const missingSkills = dashboard?.missing_skills || [];
  const applications = dashboard?.recent_applications || [];
  const projects = dashboard?.recommended_projects || [];

  if (loading && !dashboard) {
    return (
      <div className="page-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: 'var(--text-secondary)' }}>
          <div className="spinner" style={{ width: '24px', height: '24px' }}></div>
          <span>Loading unified career intelligence dashboard...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* Welcome Banner */}
      <div className="page-header">
        <div>
          <div className="page-title">
            <span>Career Intelligence Center</span>
            <span className="badge badge-primary">Unified Candidate Context</span>
          </div>
          <p className="page-subtitle">
            {candidateName ? `Welcome back, ${candidateName}.` : 'Welcome back.'}{' '}
            Accelerating your transition into <strong style={{ color: 'var(--accent-secondary)' }}>{targetRole}</strong> opportunities.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <Link to="/analysis" className="btn-primary">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            Career Fit Analysis
          </Link>
          <Link to="/mock-interview" className="btn-secondary">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12 5 5L20 7" />
            </svg>
            Mock Interview
          </Link>
        </div>
      </div>

      {/* KPI Metric Cards */}
      <div className="dashboard-metrics-grid">
        {/* Career Readiness Score */}
        <div className="metric-card card-hover">
          <div className="metric-header">
            <span className="metric-title">Career Readiness</span>
            <div className="metric-icon-box" style={{ background: 'rgba(139, 92, 246, 0.15)', color: '#A78BFA' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
              </svg>
            </div>
          </div>
          <div className="metric-value-row">
            <span className="metric-value">{readinessScore}%</span>
            <span className="badge badge-success">
              {readinessScore >= 70 ? 'High Competency' : readinessScore >= 40 ? 'Gaining Ground' : 'Foundation Phase'}
            </span>
          </div>
          <div className="progress-container" style={{ marginTop: '10px' }}>
            <div className="progress-fill" style={{ width: `${readinessScore}%` }} />
          </div>
          <p className="metric-subtext">
            {dashboard?.has_profile
              ? `Profile calibrated for ${targetRole} positions`
              : 'Upload resume in Career Analysis to calibrate score'}
          </p>
        </div>

        {/* Skill Match Rate */}
        <div className="metric-card card-hover">
          <div className="metric-header">
            <span className="metric-title">Target Role Fit</span>
            <div className="metric-icon-box" style={{ background: 'rgba(6, 182, 212, 0.15)', color: '#22D3EE' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="m4.93 4.93 4.24 4.24" />
                <path d="m14.83 9.17 4.24-4.24" />
                <path d="m14.83 14.83 4.24 4.24" />
                <path d="m9.17 14.83-4.24 4.24" />
              </svg>
            </div>
          </div>
          <div className="metric-value-row">
            <span className="metric-value">{matchScore}%</span>
            <span className="badge badge-cyan">{matchedSkills.length} Matched</span>
          </div>
          <div className="progress-container" style={{ marginTop: '10px' }}>
            <div className="progress-fill" style={{ width: `${matchScore}%`, background: 'linear-gradient(90deg, #06B6D4, #3B82F6)' }} />
          </div>
          <p className="metric-subtext">
            {matchedSkills.length + missingSkills.length > 0
              ? `${matchedSkills.length} of ${matchedSkills.length + missingSkills.length} required competencies verified`
              : 'Analyze job description to calculate live fit'}
          </p>
        </div>

        {/* Active Applications */}
        <div className="metric-card card-hover">
          <div className="metric-header">
            <span className="metric-title">Pipeline Tracking</span>
            <div className="metric-icon-box" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34D399' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
              </svg>
            </div>
          </div>
          <div className="metric-value-row">
            <span className="metric-value">{dashboard?.total_applications ?? 0}</span>
            <div style={{ display: 'flex', gap: '6px' }}>
              <span className="badge badge-cyan">{dashboard?.active_interviews ?? 0} Interviews</span>
              {(dashboard?.offers_received ?? 0) > 0 && (
                <span className="badge badge-success">{dashboard?.offers_received} Offers</span>
              )}
            </div>
          </div>
          <p className="metric-subtext" style={{ marginTop: '16px' }}>
            {(dashboard?.total_applications ?? 0) > 0
              ? `Pursuing opportunities aligned with ${targetRole}`
              : 'Log your first target job submission in Tracker'}
          </p>
        </div>

        {/* Interview Performance */}
        <div className="metric-card card-hover">
          <div className="metric-header">
            <span className="metric-title">Interview Readiness</span>
            <div className="metric-icon-box" style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#FBBF24' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
          </div>
          <div className="metric-value-row">
            <span className="metric-value">
              {dashboard?.interview_score !== null && dashboard?.interview_score !== undefined
                ? `${dashboard.interview_score}/100`
                : 'Pending'}
            </span>
            <span className="badge badge-warning">
              {dashboard?.interview_score !== null && dashboard?.interview_score !== undefined
                ? dashboard.interview_score >= 80 ? 'Strong Performance' : 'Practice Completed'
                : 'Not Assessed'}
            </span>
          </div>
          <p className="metric-subtext" style={{ marginTop: '16px' }}>
            {dashboard?.interview_feedback
              ? dashboard.interview_feedback
              : `Practice real technical questions for ${targetRole}`}
          </p>
        </div>
      </div>

      {/* 2-Column Main Split */}
      <div className="dashboard-split-layout">
        {/* Left Column: Applications & Skill Gaps */}
        <div className="dashboard-section">
          {/* Recent Applications Card */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <h3 className="card-title">Recent Target Applications</h3>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Latest entries in your interview pipeline</p>
              </div>
              <Link to="/applications" className="btn-ghost" style={{ fontSize: '13px' }}>
                View All &rarr;
              </Link>
            </div>

            {applications.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--text-muted)' }}>
                <p>No job applications logged yet.</p>
                <Link to="/applications" className="btn-secondary" style={{ marginTop: '10px' }}>
                  Log First Application
                </Link>
              </div>
            ) : (
              <div className="table-container">
                <table className="modern-table">
                  <thead>
                    <tr>
                      <th>Company</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Link</th>
                    </tr>
                  </thead>
                  <tbody>
                    {applications.map((app) => (
                      <tr key={app.id}>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{app.company}</td>
                        <td>{app.role}</td>
                        <td>{getStatusBadge(app.status)}</td>
                        <td>
                          {app.job_url ? (
                            <a href={app.job_url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent-secondary)', fontSize: '12px' }}>
                              Job Post &nearr;
                            </a>
                          ) : (
                            <Link to="/applications" style={{ color: 'var(--accent-primary)', fontSize: '12px' }}>
                              Details
                            </Link>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Skill Breakdown & Gap Card */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 className="card-title">Skill Matrix & Targeted Gaps</h3>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  Candidate competence evaluated for <strong style={{ color: 'var(--text-primary)' }}>{targetRole}</strong>
                </p>
              </div>
              <Link to="/learning-roadmap" className="btn-secondary" style={{ fontSize: '12px', padding: '6px 12px' }}>
                View {dashboard?.roadmap_weeks || 4}-Wk Plan &rarr;
              </Link>
            </div>

            <div style={{ marginTop: '1.25rem' }}>
              <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--success)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Validated Strengths ({matchedSkills.length})
              </div>
              <div className="skills-pill-wrap">
                {matchedSkills.length > 0 ? (
                  matchedSkills.map((s, idx) => (
                    <span key={idx} className="badge badge-success">
                      &#10003; {s}
                    </span>
                  ))
                ) : (
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    {dashboard?.has_profile ? 'Run Career Fit Analysis to map matched skills' : 'Upload resume to extract skills'}
                  </span>
                )}
              </div>
            </div>

            <div style={{ marginTop: '1.25rem' }}>
              <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--danger)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Priority Learning Gaps ({missingSkills.length})
              </div>
              <div className="skills-pill-wrap">
                {missingSkills.length > 0 ? (
                  missingSkills.map((s, idx) => (
                    <span key={idx} className="badge badge-danger">
                      + {s}
                    </span>
                  ))
                ) : (
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    Paste a job description in Career Analysis to identify exact gaps
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Recommended Projects & Activity */}
        <div className="dashboard-section">
          {/* Quick AI Recommended Projects */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <h3 className="card-title">Curated Portfolio Focus</h3>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Tailored for {targetRole}</p>
              </div>
              <Link to="/portfolio" style={{ fontSize: '12px', color: 'var(--accent-secondary)' }}>
                View All &rarr;
              </Link>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {projects.slice(0, 2).map((proj, idx) => (
                <div
                  key={idx}
                  style={{
                    background: 'var(--bg-input)',
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text-primary)' }}>{proj.title}</span>
                    <span className="badge badge-warning" style={{ fontSize: '10px' }}>{proj.difficulty}</span>
                  </div>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px', lineHeight: 1.4 }}>
                    {proj.description}
                  </p>
                  <div style={{ marginTop: '8px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {proj.skills.map((sk, sIdx) => (
                      <span key={sIdx} className="badge badge-cyan" style={{ fontSize: '10px' }}>
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* AI Activity Timeline */}
          <div className="card">
            <h3 className="card-title">Profile Synchronization Status</h3>
            <div className="activity-feed">
              <div className="activity-item">
                <div className="activity-dot" style={{ background: dashboard?.has_profile ? 'var(--success)' : 'var(--warning)' }} />
                <div className="activity-content">
                  <div className="activity-title">
                    {dashboard?.has_profile ? 'Candidate profile synchronized' : 'Profile awaiting resume upload'}
                  </div>
                  <div className="activity-time">
                    {dashboard?.has_profile
                      ? `${dashboard.candidate_name} &bull; ${dashboard.current_role} &bull; ${dashboard.experience_level}`
                      : 'Upload resume to extract skills and candidate background'}
                  </div>
                </div>
              </div>

              <div className="activity-item">
                <div className="activity-dot" style={{ background: 'var(--accent-secondary)' }} />
                <div className="activity-content">
                  <div className="activity-title">Target Goal: {targetRole}</div>
                  <div className="activity-time">
                    {matchedSkills.length} verified strengths &bull; {missingSkills.length} targeted skill gaps
                  </div>
                </div>
              </div>

              <div className="activity-item">
                <div className="activity-dot" style={{ background: 'var(--accent-primary)' }} />
                <div className="activity-content">
                  <div className="activity-title">Curriculum & Roadmap</div>
                  <div className="activity-time">
                    {dashboard?.roadmap_weeks ?? 4}-week structured roadmap &bull; {dashboard?.roadmap_tasks_count ?? 0} active milestones
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;