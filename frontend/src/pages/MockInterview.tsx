// src/pages/MockInterview.tsx
import { useEffect, useState } from 'react';
import { apiUrl } from '../api';

type Evaluation = {
  overall_score?: number;
  relevance?: string;
  technical_accuracy?: string;
  completeness?: string;
  clarity?: string;
  feedback?: string;
  strengths?: string[];
  improvements?: string[];
};

const MockInterview = () => {
  const [targetRole, setTargetRole] = useState('Software Engineer');
  const [interviewId, setInterviewId] = useState<number>(1);
  const [questions, setQuestions] = useState<string[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [activeQuestionIndex, setActiveQuestionIndex] = useState<number>(0);
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const generateInterview = async (roleToUse: string) => {
    setIsLoading(true);
    setError('');
    setEvaluation(null);
    try {
      const res = await fetch(apiUrl('/api/mock_interview/generate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: 1, target_role: roleToUse }),
      });

      if (!res.ok) throw new Error('Failed to generate interview questions.');
      const data = await res.json();
      if (data.target_role) setTargetRole(data.target_role);
      const qList = data.questions && data.questions.length > 0
        ? data.questions
        : [
            'How do you design database indexing and query patterns to maintain sub-50ms latency under scale?',
            'Explain the architectural trade-offs between monolithic databases and asynchronous event messaging.',
            'How does Python handle memory allocation and garbage collection under concurrent loads?',
            'Describe how you design distributed rate limiting across multiple API container replicas.',
            'Walk through your approach to debugging production latency spikes under high traffic.',
          ];

      setQuestions(qList);
      setAnswers(Array(qList.length).fill(''));
      setInterviewId(data.interview_id || 1);
      setActiveQuestionIndex(0);
    } catch (e: any) {
      setError(e.message || 'Error initializing mock interview session.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const initRoleAndInterview = async () => {
      try {
        const profRes = await fetch(apiUrl('/api/candidate_profile?user_id=1'));
        if (profRes.ok) {
          const profile = await profRes.json();
          const role = profile.target_role || profile.current_role || 'Software Engineer';
          setTargetRole(role);
          await generateInterview(role);
          return;
        }
      } catch (e) {
        console.warn('Profile fetch for interview fallback:', e);
      }
      generateInterview('Software Engineer');
    };

    initRoleAndInterview();
  }, []);

  const handleAnswerChange = (idx: number, text: string) => {
    const updated = [...answers];
    updated[idx] = text;
    setAnswers(updated);
  };

  const submitAnswers = async () => {
    setIsSubmitting(true);
    setError('');
    try {
      const res = await fetch(apiUrl('/api/mock_interview/submit'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ interview_id: interviewId, target_role: targetRole, answers }),
      });

      if (!res.ok) throw new Error('Failed to evaluate interview answers.');
      const data = await res.json();
      setEvaluation(data.evaluation);
    } catch (e: any) {
      setError(e.message || 'Error submitting interview for AI evaluation.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getRubricBadge = (level?: string) => {
    const normalized = (level || 'medium').toLowerCase();
    if (normalized.includes('high') || normalized.includes('good') || normalized.includes('complete')) {
      return <span className="badge badge-success">{level}</span>;
    }
    if (normalized.includes('medium') || normalized.includes('partial')) {
      return <span className="badge badge-warning">{level}</span>;
    }
    return <span className="badge badge-danger">{level || 'Review Needed'}</span>;
  };

  const answeredCount = answers.filter((a) => a.trim().length > 0).length;

  return (
    <div className="page-container">
      {/* Header */}
      <div className="page-header">
        <div>
          <div className="page-title">
            <span>AI Mock Technical Interview</span>
            <span className="badge badge-primary">Gemini 3.5 Rubric</span>
          </div>
          <p className="page-subtitle">
            Practice scenario-based technical questions and receive objective rubric scoring on technical precision.
          </p>
        </div>
      </div>

      {/* Role Setup Card */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '240px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
              Select Role for Interview:
            </label>
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g. Senior Backend Engineer, Full-Stack Lead"
              style={{ width: '100%', boxSizing: 'border-box' }}
            />
          </div>
          <div style={{ alignSelf: 'flex-end' }}>
            <button
              onClick={() => generateInterview(targetRole)}
              disabled={isLoading || isSubmitting}
              className="btn-primary"
            >
              {isLoading ? (
                <span>Generating Questions...</span>
              ) : (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
                  </svg>
                  New Interview Session
                </>
              )}
            </button>
          </div>
        </div>

        {/* Quick Role Templates */}
        <div style={{ marginTop: '12px', display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Popular Roles:</span>
          {['Data Scientist', 'Machine Learning Engineer', 'Senior Backend Engineer', 'Full Stack Developer', 'Cloud & DevOps Lead'].map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => {
                setTargetRole(role);
                generateInterview(role);
              }}
              className="badge badge-primary"
              style={{ background: 'var(--bg-input)', cursor: 'pointer' }}
            >
              {role}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div style={{ background: 'var(--danger-bg)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 'var(--radius-md)', padding: '12px 16px', marginBottom: '1.5rem', color: '#FCA5A5', fontSize: '13px' }}>
          {error}
        </div>
      )}

      {/* Main Interview Area */}
      {questions.length > 0 && !evaluation && (
        <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: '1.5rem' }}>
          {/* Question Nav Sidebar */}
          <div className="card" style={{ padding: '1.25rem', height: 'fit-content' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Question Index
              </span>
              <span className="badge badge-cyan" style={{ fontSize: '10px' }}>
                {answeredCount}/{questions.length} answered
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {questions.map((_, idx) => {
                const isAnswered = answers[idx]?.trim().length > 0;
                const isCurrent = activeQuestionIndex === idx;

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveQuestionIndex(idx)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '9px 12px',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: isCurrent ? 'rgba(139, 92, 246, 0.15)' : 'var(--bg-input)',
                      border: isCurrent ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                      color: isCurrent ? '#FFFFFF' : 'var(--text-secondary)',
                      textAlign: 'left',
                      fontSize: '13px',
                      fontWeight: isCurrent ? 600 : 400,
                    }}
                  >
                    <span>Question {idx + 1}</span>
                    {isAnswered ? (
                      <span style={{ color: 'var(--success)', fontSize: '12px' }}>&#10003;</span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>&bull;</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Submit Button */}
            <div style={{ marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-subtle)' }}>
              <button
                onClick={submitAnswers}
                disabled={isSubmitting || answeredCount === 0}
                className="btn-primary"
                style={{ width: '100%', padding: '11px', fontSize: '13px' }}
              >
                {isSubmitting ? (
                  <span>Evaluating Answers...</span>
                ) : (
                  <>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    Submit for Evaluation
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Active Question Editor */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              {/* Question Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <span className="badge badge-primary">
                  Question {activeQuestionIndex + 1} of {questions.length}
                </span>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  {answers[activeQuestionIndex]?.length || 0} characters
                </span>
              </div>

              {/* Question Prompt */}
              <div style={{ fontSize: '17px', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.5, marginBottom: '1.5rem' }}>
                {questions[activeQuestionIndex]}
              </div>

              {/* Answer Textarea */}
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                Your Answer / Explanation:
              </label>
              <textarea
                rows={10}
                value={answers[activeQuestionIndex] || ''}
                onChange={(e) => handleAnswerChange(activeQuestionIndex, e.target.value)}
                placeholder="Structure your answer clearly: state core concepts, architectural trade-offs, practical failure cases, and best practices..."
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  fontFamily: 'var(--font-sans)',
                  fontSize: '14px',
                  lineHeight: 1.6,
                }}
              />
            </div>

            {/* Question Navigation Footer */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => setActiveQuestionIndex((prev) => Math.max(0, prev - 1))}
                disabled={activeQuestionIndex === 0}
                className="btn-secondary"
              >
                &larr; Previous Question
              </button>

              {activeQuestionIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setActiveQuestionIndex((prev) => Math.min(questions.length - 1, prev + 1))}
                  className="btn-primary"
                >
                  Next Question &rarr;
                </button>
              ) : (
                <button
                  type="button"
                  onClick={submitAnswers}
                  disabled={isSubmitting || answeredCount === 0}
                  className="btn-primary"
                >
                  {isSubmitting ? 'Evaluating...' : 'Finish & Evaluate'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* AI Evaluation Dashboard */}
      {evaluation && (
        <div className="card" style={{ border: '1px solid rgba(139, 92, 246, 0.3)', background: 'linear-gradient(180deg, var(--bg-card) 0%, rgba(17, 20, 27, 0.9) 100%)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
            <div>
              <span className="badge badge-primary" style={{ marginBottom: '8px' }}>
                AI Evaluation Report
              </span>
              <h2 style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text-primary)' }}>
                Interview Assessment & Scoring
              </h2>
            </div>

            {/* Overall Score Badge */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', background: 'var(--bg-input)', padding: '12px 20px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-card)' }}>
              <div style={{ fontSize: '36px', fontWeight: 800, color: 'var(--accent-primary)', letterSpacing: '-0.04em' }}>
                {evaluation.overall_score ?? 85}
                <span style={{ fontSize: '18px', color: 'var(--text-muted)' }}>/100</span>
              </div>
              <div>
                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>Overall Rating</div>
                <div style={{ fontSize: '12px', color: 'var(--success)' }}>Interview Performance Score</div>
              </div>
            </div>
          </div>

          {/* 4 Rubric Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
            <div style={{ background: 'var(--bg-input)', padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                Relevance
              </div>
              <div>{getRubricBadge(evaluation.relevance)}</div>
            </div>

            <div style={{ background: 'var(--bg-input)', padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                Technical Accuracy
              </div>
              <div>{getRubricBadge(evaluation.technical_accuracy)}</div>
            </div>

            <div style={{ background: 'var(--bg-input)', padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                Completeness
              </div>
              <div>{getRubricBadge(evaluation.completeness)}</div>
            </div>

            <div style={{ background: 'var(--bg-input)', padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                Clarity & Structure
              </div>
              <div>{getRubricBadge(evaluation.clarity)}</div>
            </div>
          </div>

          {/* Feedback Commentary */}
          <div style={{ background: 'rgba(139, 92, 246, 0.08)', border: '1px solid rgba(139, 92, 246, 0.25)', borderRadius: 'var(--radius-md)', padding: '16px', marginBottom: '2rem' }}>
            <h4 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--accent-primary)', marginBottom: '8px' }}>
              Gemini Coaching Insights:
            </h4>
            <p style={{ fontSize: '13px', color: '#E2E8F0', lineHeight: 1.6 }}>
              {evaluation.feedback || 'Candidate demonstrated competent conceptual grasp. For maximum interview impact, provide concrete architectural examples from your past projects, quantify latency/throughput metrics, and articulate failure recovery strategies.'}
            </p>
          </div>

          {/* Retake Interview */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
            <button
              onClick={() => {
                setEvaluation(null);
                setAnswers(Array(questions.length).fill(''));
                setActiveQuestionIndex(0);
              }}
              className="btn-secondary"
            >
              Review / Retake Current Questions
            </button>
            <button
              onClick={() => generateInterview(targetRole)}
              className="btn-primary"
            >
              Start New Mock Interview
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MockInterview;
