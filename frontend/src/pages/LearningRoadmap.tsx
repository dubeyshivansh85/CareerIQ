// src/pages/LearningRoadmap.tsx
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiUrl } from '../api';

type WeekPlan = {
  week: number | string;
  title?: string;
  focus?: string;
  objective?: string;
  tasks: string[] | string;
  deliverable?: string;
  resources?: string[];
};

const DURATION_OPTIONS = [2, 3, 4, 5, 6, 7];
const HOURS_OPTIONS = [1, 2, 3, 4, 5, 6];

const LearningRoadmap = () => {
  const [weeks, setWeeks] = useState<WeekPlan[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [targetRole, setTargetRole] = useState<string>('Software Engineer');
  const [completedTasks, setCompletedTasks] = useState<{ [key: string]: boolean }>({});
  const [expandedWeeks, setExpandedWeeks] = useState<{ [key: number]: boolean }>({ 1: true, 2: true });
  const [missingSkillsInput, setMissingSkillsInput] = useState<string>('Docker, React, TypeScript, Kubernetes');
  const [durationWeeks, setDurationWeeks] = useState<number>(4);
  const [hoursPerDay, setHoursPerDay] = useState<number>(2);
  const [isRegenerating, setIsRegenerating] = useState<boolean>(false);
  const [isAiGenerated, setIsAiGenerated] = useState<boolean>(true);
  const [generationNotice, setGenerationNotice] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Normalize API response into clean list of WeekPlan objects
  const parseRoadmapData = (rawRoadmap: any): WeekPlan[] => {
    if (Array.isArray(rawRoadmap)) {
      return rawRoadmap.map((item, index) => {
        let taskList: string[] = [];
        if (Array.isArray(item.tasks)) {
          taskList = item.tasks;
        } else if (typeof item.tasks === 'string') {
          taskList = item.tasks.split('\n').filter((t: string) => t.trim().length > 0);
        } else if (item.topics && Array.isArray(item.topics)) {
          taskList = item.topics;
        }

        let resList: string[] = [];
        if (Array.isArray(item.resources)) {
          resList = item.resources;
        } else if (typeof item.resources === 'string') {
          resList = [item.resources];
        }

        return {
          week: item.week || index + 1,
          title: item.title || `Week ${item.week || index + 1} Module`,
          focus: item.focus || item.skill || 'Core Technical Focus',
          objective: item.objective || '',
          tasks:
            taskList.length > 0
              ? taskList
              : [
                  'Study core architectural patterns and official documentation',
                  'Implement hands-on code sample project and practical exercises',
                  'Complete unit and integration tests with error verification',
                ],
          deliverable: item.deliverable || '',
          resources: resList,
        };
      });
    }

    return [];
  };

  const loadRoadmap = async (
    skillsToUse: string[],
    duration: number,
    hours: number,
    resetProgress: boolean = false,
    roleOverride?: string
  ) => {
    setLoading(true);
    setSuccessMessage(null);
    try {
      const res = await fetch(apiUrl('/api/learning_roadmap/generate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: 1,
          target_role: roleOverride || targetRole,
          missing_skills: skillsToUse,
          duration_weeks: duration,
          hours_per_day: hours,
        }),
      });

      if (!res.ok) throw new Error('Failed to generate roadmap from API.');
      const data = await res.json();
      if (data.target_role) setTargetRole(data.target_role);
      const parsed = parseRoadmapData(data.roadmap);
      setWeeks(parsed);
      setIsAiGenerated(data.is_ai_generated ?? true);
      setGenerationNotice(data.notice || null);

      if (resetProgress) {
        setCompletedTasks({});
        setSuccessMessage(`Customized ${duration}-week roadmap generated successfully (${hours} hrs/day commitment).`);
        setTimeout(() => setSuccessMessage(null), 6000);
      }

      // Pre-expand first two weeks
      setExpandedWeeks({ 1: true, 2: true });
    } catch (e: any) {
      console.warn('Roadmap API call fallback active:', e.message);
      setIsAiGenerated(false);
      setGenerationNotice('Operating in offline mode. Please check connection to server.');
    } finally {
      setLoading(false);
      setIsRegenerating(false);
    }
  };

  useEffect(() => {
    const initRoadmap = async () => {
      try {
        const profRes = await fetch(apiUrl('/api/candidate_profile?user_id=1'));
        if (profRes.ok) {
          const profile = await profRes.json();
          const role = profile.target_role || profile.current_role || 'Software Engineer';
          setTargetRole(role);
          let skills = ['Docker', 'React', 'TypeScript', 'Kubernetes'];
          if (profile.missing_skills && profile.missing_skills.length > 0) {
            skills = profile.missing_skills;
            setMissingSkillsInput(profile.missing_skills.join(', '));
          } else if (profile.technical_skills && profile.technical_skills.length > 0) {
            skills = profile.technical_skills.slice(0, 4);
            setMissingSkillsInput(skills.join(', '));
          }
          await loadRoadmap(skills, 4, 2, false, role);
          return;
        }
      } catch (e) {
        console.warn('Candidate profile fetch fallback for roadmap:', e);
      }
      loadRoadmap(['Docker', 'React', 'TypeScript', 'Kubernetes'], 4, 2, false);
    };

    initRoadmap();
  }, []);

  const handleTaskToggle = (taskKey: string) => {
    setCompletedTasks((prev) => ({
      ...prev,
      [taskKey]: !prev[taskKey],
    }));
  };

  const toggleWeek = (weekNum: number) => {
    setExpandedWeeks((prev) => ({
      ...prev,
      [weekNum]: !prev[weekNum],
    }));
  };

  // Calculate overall progress
  const allTasksCount = weeks.reduce((acc, curr) => acc + (Array.isArray(curr.tasks) ? curr.tasks.length : 1), 0);
  const completedCount = Object.values(completedTasks).filter(Boolean).length;
  const progressPct = allTasksCount > 0 ? Math.round((completedCount / allTasksCount) * 100) : 0;

  const handleRegenerate = (e: React.FormEvent) => {
    e.preventDefault();
    setIsRegenerating(true);
    const skillsList = missingSkillsInput
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    loadRoadmap(skillsList, durationWeeks, hoursPerDay, true);
  };

  const handleSkillTagAdd = (skillName: string) => {
    const current = missingSkillsInput.split(',').map((s) => s.trim()).filter(Boolean);
    if (!current.includes(skillName)) {
      setMissingSkillsInput(current.concat(skillName).join(', '));
    }
  };

  return (
    <div className="page-container">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <div className="page-title">
            <span>Adaptive Learning Roadmap</span>
            {isAiGenerated ? (
              <span className="badge badge-primary">Gemini AI Plan</span>
            ) : (
              <span
                className="badge badge-warning"
                style={{
                  background: 'rgba(234, 179, 8, 0.15)',
                  color: '#FACC15',
                  border: '1px solid rgba(234, 179, 8, 0.3)',
                }}
              >
                Adaptive Fallback Plan
              </span>
            )}
          </div>
          <p className="page-subtitle">
            A week-by-week curriculum engineered to eliminate high-priority skill gaps calibrated to your personal study pace.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <Link to="/portfolio" className="btn-secondary">
            View Matching Projects &rarr;
          </Link>
        </div>
      </div>

      {/* Success Notification Banner */}
      {successMessage && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 'var(--radius-md)',
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            color: '#34D399',
            fontSize: '13px',
            fontWeight: 500,
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
          <span>{successMessage}</span>
        </div>
      )}

      {/* Adaptive Generation Notice (Transparent Fallback Indicator) */}
      {generationNotice && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 'var(--radius-md)',
            background: 'rgba(234, 179, 8, 0.1)',
            border: '1px solid rgba(234, 179, 8, 0.25)',
            color: '#FDE047',
            fontSize: '13px',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{generationNotice}</span>
        </div>
      )}

      {/* Progress & Milestone Metric Banner */}
      <div
        className="card"
        style={{
          marginBottom: '2rem',
          border: '1px solid rgba(139, 92, 246, 0.25)',
          background: 'linear-gradient(135deg, var(--bg-card) 0%, rgba(139, 92, 246, 0.05) 100%)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
            marginBottom: '1rem',
          }}
        >
          <div>
            <div
              style={{
                fontSize: '13px',
                fontWeight: 600,
                color: 'var(--accent-secondary)',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Overall Roadmap Progress
            </div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: 'var(--text-primary)', marginTop: '2px' }}>
              {progressPct}% Completed
            </div>
          </div>

          <div style={{ display: 'flex', gap: '20px' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Tasks Mastered</div>
              <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--success)' }}>
                {completedCount} / {allTasksCount}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Timeline Duration</div>
              <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>
                {weeks.length} Weeks
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Daily Commitment</div>
              <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--accent-secondary)' }}>
                {hoursPerDay} hrs/day
              </div>
            </div>
          </div>
        </div>

        <div className="progress-container" style={{ height: '10px' }}>
          <div className="progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      {/* Customizable Duration, Availability, and Skills Card */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        <div style={{ marginBottom: '1.25rem' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
            Customize Learning Schedule
          </h3>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            Calibrate curriculum depth and task distribution to your specific timeline and daily availability.
          </p>
        </div>

        <form onSubmit={handleRegenerate}>
          {/* Duration Selector */}
          <div style={{ marginBottom: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                Timeline Duration:
              </label>
              <span style={{ fontSize: '12px', color: 'var(--accent-secondary)', fontWeight: 600 }}>
                {durationWeeks} Weeks ({durationWeeks <= 3 ? 'Intensive Sprint' : durationWeeks <= 5 ? 'Balanced Plan' : 'Comprehensive Plan'})
              </span>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {DURATION_OPTIONS.map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setDurationWeeks(num)}
                  style={{
                    padding: '8px 18px',
                    borderRadius: 'var(--radius-md)',
                    border: durationWeeks === num ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                    background: durationWeeks === num ? 'var(--accent-primary)' : 'var(--bg-input)',
                    color: durationWeeks === num ? '#FFFFFF' : 'var(--text-secondary)',
                    fontWeight: durationWeeks === num ? 700 : 500,
                    fontSize: '13px',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {num} Weeks
                </button>
              ))}
            </div>
          </div>

          {/* Available Study Hours Per Day */}
          <div style={{ marginBottom: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                Study Availability:
              </label>
              <span style={{ fontSize: '12px', color: 'var(--accent-secondary)', fontWeight: 600 }}>
                {hoursPerDay} Hours / Day ({hoursPerDay * 7} hours/week total)
              </span>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {HOURS_OPTIONS.map((hr) => (
                <button
                  key={hr}
                  type="button"
                  onClick={() => setHoursPerDay(hr)}
                  style={{
                    padding: '8px 18px',
                    borderRadius: 'var(--radius-md)',
                    border: hoursPerDay === hr ? '1px solid var(--accent-secondary)' : '1px solid var(--border-subtle)',
                    background: hoursPerDay === hr ? 'var(--accent-secondary)' : 'var(--bg-input)',
                    color: hoursPerDay === hr ? '#0B0D12' : 'var(--text-secondary)',
                    fontWeight: hoursPerDay === hr ? 700 : 500,
                    fontSize: '13px',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {hr} {hr === 1 ? 'Hour/day' : 'Hours/day'}
                </button>
              ))}
            </div>
          </div>

          {/* Missing Skills Input */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
              Target Skills to Bridge:
            </label>
            <input
              type="text"
              value={missingSkillsInput}
              onChange={(e) => setMissingSkillsInput(e.target.value)}
              placeholder="e.g. Docker, React, TypeScript, Kubernetes, Python"
              style={{ width: '100%', boxSizing: 'border-box', marginBottom: '8px' }}
            />
            {/* Quick Skill Tag Suggestions */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Quick Add:</span>
              {['Docker', 'React', 'TypeScript', 'Kubernetes', 'Python', 'FastAPI', 'PostgreSQL', 'AWS'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleSkillTagAdd(tag)}
                  style={{
                    fontSize: '11px',
                    padding: '2px 8px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                  }}
                >
                  +{tag}
                </button>
              ))}
            </div>
          </div>

          {/* Submit Action */}
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="submit"
              disabled={isRegenerating || loading}
              className="btn-primary"
              style={{ padding: '10px 24px', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              {isRegenerating ? (
                <>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    style={{ animation: 'spin 1s linear infinite' }}
                  >
                    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                  </svg>
                  <span>Generating {durationWeeks}-Week Curriculum...</span>
                </>
              ) : (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
                  </svg>
                  <span>Regenerate Roadmap ({durationWeeks} Weeks)</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Week-by-Week Accordion Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {weeks.map((weekPlan, idx) => {
          const weekNum = Number(weekPlan.week) || idx + 1;
          const isExpanded = expandedWeeks[weekNum] ?? true;
          const tasks = Array.isArray(weekPlan.tasks) ? weekPlan.tasks : [weekPlan.tasks];
          const weekCompletedTasks = tasks.filter((_, tIdx) => completedTasks[`w${weekNum}-t${tIdx}`]).length;
          const isWeekFinished = tasks.length > 0 && weekCompletedTasks === tasks.length;

          return (
            <div
              key={weekNum}
              className="card card-hover"
              style={{
                borderLeft: isWeekFinished ? '4px solid var(--success)' : '4px solid var(--accent-primary)',
                transition: 'all 0.2s ease',
              }}
            >
              {/* Header Bar */}
              <div
                onClick={() => toggleWeek(weekNum)}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: 'var(--radius-md)',
                      background: isWeekFinished ? 'var(--success-bg)' : 'rgba(139, 92, 246, 0.15)',
                      color: isWeekFinished ? 'var(--success)' : 'var(--accent-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 700,
                      fontSize: '14px',
                      flexShrink: 0,
                    }}
                  >
                    W{weekNum}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {weekPlan.title || `Week ${weekNum}`}
                      </h3>
                      {isWeekFinished && <span className="badge badge-success">&#10003; Complete</span>}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      Focus: <span style={{ color: 'var(--accent-secondary)' }}>{weekPlan.focus}</span> &bull; {weekCompletedTasks}/{tasks.length} tasks completed
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                    {isExpanded ? 'Collapse' : 'Expand'}
                  </span>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }}
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </div>
              </div>

              {/* Collapsible Tasks & Details List */}
              {isExpanded && (
                <div style={{ marginTop: '1.25rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-subtle)' }}>
                  {/* Objective Callout */}
                  {weekPlan.objective && (
                    <div
                      style={{
                        padding: '10px 14px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'rgba(6, 182, 212, 0.08)',
                        border: '1px solid rgba(6, 182, 212, 0.2)',
                        marginBottom: '1rem',
                        fontSize: '13px',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <strong style={{ color: 'var(--accent-secondary)' }}>Weekly Objective: </strong>
                      {weekPlan.objective}
                    </div>
                  )}

                  {/* Tasks with Checkboxes */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {tasks.map((taskText, taskIdx) => {
                      const key = `w${weekNum}-t${taskIdx}`;
                      const isDone = !!completedTasks[key];

                      return (
                        <div
                          key={taskIdx}
                          onClick={() => handleTaskToggle(key)}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '12px',
                            padding: '10px 14px',
                            borderRadius: 'var(--radius-md)',
                            backgroundColor: isDone ? 'rgba(16, 185, 129, 0.05)' : 'var(--bg-input)',
                            border: isDone ? '1px solid rgba(16, 185, 129, 0.2)' : '1px solid var(--border-subtle)',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isDone}
                            onChange={() => {}} // handled by parent div
                            style={{
                              accentColor: 'var(--accent-primary)',
                              marginTop: '3px',
                              cursor: 'pointer',
                              width: '16px',
                              height: '16px',
                            }}
                          />
                          <span
                            style={{
                              fontSize: '13px',
                              color: isDone ? 'var(--text-muted)' : 'var(--text-primary)',
                              textDecoration: isDone ? 'line-through' : 'none',
                              lineHeight: 1.5,
                              flex: 1,
                            }}
                          >
                            {taskText}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Deliverable Callout */}
                  {weekPlan.deliverable && (
                    <div
                      style={{
                        marginTop: '1rem',
                        padding: '10px 14px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'rgba(139, 92, 246, 0.08)',
                        border: '1px solid rgba(139, 92, 246, 0.2)',
                        fontSize: '13px',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <strong style={{ color: 'var(--accent-primary)' }}>Milestone Deliverable: </strong>
                      {weekPlan.deliverable}
                    </div>
                  )}

                  {/* Resources */}
                  {weekPlan.resources && weekPlan.resources.length > 0 && (
                    <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600 }}>Resources:</span>
                      {weekPlan.resources.map((res, rIdx) => (
                        <span
                          key={rIdx}
                          style={{
                            fontSize: '11px',
                            padding: '2px 8px',
                            borderRadius: 'var(--radius-sm)',
                            background: 'var(--bg-input)',
                            border: '1px solid var(--border-subtle)',
                            color: 'var(--accent-secondary)',
                          }}
                        >
                          {res}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default LearningRoadmap;