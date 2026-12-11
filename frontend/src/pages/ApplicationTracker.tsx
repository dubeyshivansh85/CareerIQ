// src/pages/ApplicationTracker.tsx
import { useEffect, useState } from 'react';
import { apiUrl } from '../api';

type Application = {
  id?: number;
  user_id: number;
  company: string;
  role: string;
  job_description?: string;
  job_url?: string;
  status?: string;
  applied_at?: string;
};

const ApplicationTracker = () => {
  const [apps, setApps] = useState<Application[]>([]);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingApp, setEditingApp] = useState<Application | null>(null);
  const [defaultRole, setDefaultRole] = useState<string>('Software Engineer');
  const [error, setError] = useState<string>('');
  const [form, setForm] = useState({
    company: '',
    role: '',
    job_url: '',
    job_description: '',
    status: 'Applied',
  });

  const load = async () => {
    try {
      const res = await fetch(apiUrl('/api/applications'));
      if (!res.ok) throw new Error('Failed to load applications from API');
      const data = await res.json();
      setApps(data);

      // Load candidate profile for default role
      const profRes = await fetch(apiUrl('/api/candidate_profile?user_id=1'));
      if (profRes.ok) {
        const prof = await profRes.json();
        if (prof.target_role) {
          setDefaultRole(prof.target_role);
        }
      }
    } catch (e: any) {
      setError(e.message || 'Error fetching application records');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openAddModal = () => {
    setEditingApp(null);
    setForm({
      company: '',
      role: defaultRole,
      job_url: '',
      job_description: '',
      status: 'Applied',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (app: Application) => {
    setEditingApp(app);
    setForm({
      company: app.company,
      role: app.role,
      job_url: app.job_url || '',
      job_description: app.job_description || '',
      status: app.status || 'Applied',
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.company.trim() || !form.role.trim()) return;

    try {
      if (editingApp && editingApp.id) {
        // Edit
        const res = await fetch(apiUrl(`/api/applications/${editingApp.id}`), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...editingApp,
            company: form.company,
            role: form.role,
            job_url: form.job_url,
            job_description: form.job_description,
            status: form.status,
          }),
        });
        if (!res.ok) throw new Error('Update failed');
      } else {
        // Add new
        const res = await fetch(apiUrl('/api/applications'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: 1,
            company: form.company,
            role: form.role,
            job_url: form.job_url,
            job_description: form.job_description,
            status: form.status,
          }),
        });
        if (!res.ok) throw new Error('Add application failed');
      }

      setIsModalOpen(false);
      await load();
    } catch (e: any) {
      setError(e.message || 'Error saving application');
    }
  };

  const del = async (id: number) => {
    if (!window.confirm('Are you sure you want to remove this application record?')) return;
    try {
      const res = await fetch(apiUrl(`/api/applications/${id}`), { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      await load();
    } catch (e: any) {
      setError(e.message || 'Error deleting application');
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status?.toLowerCase()) {
      case 'offer':
      case 'offered':
        return <span className="badge badge-success">Offer Extended</span>;
      case 'interviewing':
      case 'interview':
        return <span className="badge badge-cyan">Interview Scheduled</span>;
      case 'rejected':
        return <span className="badge badge-danger">Not Selected</span>;
      default:
        return <span className="badge badge-primary">Application Submitted</span>;
    }
  };

  const filteredApps = apps.filter((a) => {
    const matchesSearch =
      a.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.role.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (a.job_description && a.job_description.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesStatus =
      statusFilter === 'All' || (a.status || 'Applied').toLowerCase() === statusFilter.toLowerCase();
    return matchesSearch && matchesStatus;
  });

  const totalCount = apps.length;
  const interviewingCount = apps.filter((a) => (a.status || '').toLowerCase().includes('interview')).length;
  const offerCount = apps.filter((a) => (a.status || '').toLowerCase().includes('offer')).length;

  return (
    <div className="page-container">
      {/* Header */}
      <div className="page-header">
        <div>
          <div className="page-title">
            <span>Target Opportunity Tracker</span>
            <span className="badge badge-primary">Pipeline Intelligence</span>
          </div>
          <p className="page-subtitle">
            Track job applications, requirements, and interview progress aligned with your career goals.
          </p>
        </div>

        <button onClick={openAddModal} className="btn-primary">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Add Job Application
        </button>
      </div>

      {error && (
        <div style={{ background: 'var(--danger-bg)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 'var(--radius-md)', padding: '12px 16px', marginBottom: '1.5rem', color: '#FCA5A5', fontSize: '13px' }}>
          {error}
        </div>
      )}

      {/* KPI Pipeline Cards */}
      <div className="dashboard-metrics-grid" style={{ marginBottom: '2rem' }}>
        <div className="metric-card card-hover">
          <div className="metric-header">
            <span className="metric-title">Active Opportunities</span>
            <div className="metric-icon-box" style={{ background: 'rgba(139, 92, 246, 0.15)', color: '#A78BFA' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
              </svg>
            </div>
          </div>
          <div className="metric-value-row">
            <span className="metric-value">{totalCount}</span>
            <span className="badge badge-primary">Total Pipeline</span>
          </div>
          <p className="metric-subtext">Directly tracked opportunities</p>
        </div>

        <div className="metric-card card-hover">
          <div className="metric-header">
            <span className="metric-title">Active Interviews</span>
            <div className="metric-icon-box" style={{ background: 'rgba(6, 182, 212, 0.15)', color: '#22D3EE' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
          </div>
          <div className="metric-value-row">
            <span className="metric-value">{interviewingCount}</span>
            <span className="badge badge-cyan">In Progress</span>
          </div>
          <p className="metric-subtext">Technical & recruiter interview stages</p>
        </div>

        <div className="metric-card card-hover">
          <div className="metric-header">
            <span className="metric-title">Offers Received</span>
            <div className="metric-icon-box" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34D399' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            </div>
          </div>
          <div className="metric-value-row">
            <span className="metric-value">{offerCount}</span>
            <span className="badge badge-success">Offer Phase</span>
          </div>
          <p className="metric-subtext">Offer decisions and compensation negotiations</p>
        </div>
      </div>

      {/* Filter and Table Container */}
      <div className="card">
        {/* Controls Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', gap: '8px', flex: 1, minWidth: '240px' }}>
            <input
              type="text"
              placeholder="Search by company, role, or description keywords..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ width: '100%', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '6px' }}>
            {['All', 'Applied', 'Interviewing', 'Offer', 'Rejected'].map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`btn-${statusFilter === status ? 'primary' : 'secondary'}`}
                style={{ fontSize: '12px', padding: '6px 12px' }}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {/* Applications Table */}
        {filteredApps.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
            <p style={{ fontSize: '15px', marginBottom: '10px' }}>No target job applications found.</p>
            <button onClick={openAddModal} className="btn-secondary">
              + Log Your First Target Application
            </button>
          </div>
        ) : (
          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Target Company</th>
                  <th>Role Designation</th>
                  <th>Pipeline Status</th>
                  <th>Job URL & Description</th>
                  <th>Date Logged</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredApps.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: 'var(--radius-sm)',
                            background: 'var(--bg-card-elevated)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--accent-primary)',
                            fontWeight: 700,
                            fontSize: '12px',
                          }}
                        >
                          {a.company.substring(0, 2).toUpperCase()}
                        </div>
                        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{a.company}</span>
                      </div>
                    </td>
                    <td style={{ fontWeight: 500 }}>{a.role}</td>
                    <td>{getStatusBadge(a.status)}</td>
                    <td style={{ fontSize: '12px', maxWidth: '240px' }}>
                      {a.job_url && (
                        <div>
                          <a
                            href={a.job_url}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: 'var(--accent-secondary)', textDecoration: 'none', fontWeight: 600 }}
                          >
                            Job Posting &nearr;
                          </a>
                        </div>
                      )}
                      {a.job_description && (
                        <div
                          style={{
                            color: 'var(--text-muted)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            marginTop: '2px',
                          }}
                          title={a.job_description}
                        >
                          {a.job_description}
                        </div>
                      )}
                      {!a.job_url && !a.job_description && (
                        <span style={{ color: 'var(--text-muted)' }}>No details attached</span>
                      )}
                    </td>
                    <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      {a.applied_at ? new Date(a.applied_at).toLocaleDateString() : 'Recent'}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        <button
                          onClick={() => openEditModal(a)}
                          className="btn-ghost"
                          style={{ padding: '6px 10px', fontSize: '12px' }}
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => a.id && del(a.id)}
                          className="btn-ghost"
                          style={{ padding: '6px 10px', fontSize: '12px', color: 'var(--danger)' }}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Dialog */}
      {isModalOpen && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '1rem',
          }}
        >
          <div
            className="card"
            style={{
              width: '100%',
              maxWidth: '520px',
              border: '1px solid rgba(139, 92, 246, 0.4)',
              background: 'var(--bg-card)',
              boxShadow: 'var(--shadow-lg)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h3 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>
                {editingApp ? 'Edit Job Application' : 'Log New Job Opportunity'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="btn-ghost"
                style={{ padding: '4px', color: 'var(--text-muted)' }}
              >
                &#x2715;
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Company Name:
                  </label>
                  <input
                    type="text"
                    required
                    value={form.company}
                    onChange={(e) => setForm({ ...form, company: e.target.value })}
                    placeholder="e.g. Google, DeepMind, Stripe"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Job Title / Role:
                  </label>
                  <input
                    type="text"
                    required
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    placeholder="e.g. Data Scientist, AI Engineer"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Application Status:
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      backgroundColor: 'var(--bg-input)',
                      color: 'var(--text-primary)',
                      border: '1px solid var(--border-card)',
                      borderRadius: 'var(--radius-md)',
                      padding: '10px 14px',
                    }}
                  >
                    <option value="Applied">Applied</option>
                    <option value="Interviewing">Interviewing</option>
                    <option value="Offer">Offer Received</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Job URL (Optional):
                  </label>
                  <input
                    type="url"
                    value={form.job_url}
                    onChange={(e) => setForm({ ...form, job_url: e.target.value })}
                    placeholder="https://company.com/jobs/123"
                    style={{ width: '100%', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  Target Role Description / Notes (Optional):
                </label>
                <textarea
                  rows={4}
                  value={form.job_description}
                  onChange={(e) => setForm({ ...form, job_description: e.target.value })}
                  placeholder="Paste key responsibilities or requirements to preserve role context..."
                  style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'var(--font-sans)', fontSize: '13px' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingApp ? 'Save Changes' : 'Record Opportunity'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ApplicationTracker;