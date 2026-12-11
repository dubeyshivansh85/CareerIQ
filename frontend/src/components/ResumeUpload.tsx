// src/components/ResumeUpload.tsx
import { useState, useRef } from 'react';
import { apiUrl } from '../api';

type UploadSuccessPayload = {
  resumeId: number;
  filename: string;
  skills: any[];
};

type Props = {
  onUploadSuccess?: (data: UploadSuccessPayload) => void;
  currentResume?: { id: number; filename: string; skillsCount: number } | null;
};

const ResumeUpload = ({ onUploadSuccess, currentResume }: Props) => {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState<{ text: string; type: 'success' | 'error' | '' }>({ text: '', type: '' });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragging(true);
    } else if (e.type === 'dragleave') {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const selected = e.dataTransfer.files[0];
      setFile(selected);
      setUploadMessage({ text: '', type: '' });
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setUploadMessage({ text: '', type: '' });
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);
    setUploadMessage({ text: '', type: '' });

    const form = new FormData();
    form.append('file', file);

    try {
      const res = await fetch(apiUrl('/api/resume/upload'), {
        method: 'POST',
        body: form,
      });

      if (res.ok) {
        const data = await res.json();
        const count = data.extracted_skills?.length || 0;
        const resumeId = data.id || data.resume_id || 1;
        setUploadMessage({
          text: `Resume processed! Extracted ${count} technical skills.`,
          type: 'success',
        });
        if (onUploadSuccess) {
          onUploadSuccess({
            resumeId,
            filename: data.filename || file.name,
            skills: data.extracted_skills || [],
          });
        }
      } else {
        const errJson = await res.json().catch(() => null);
        setUploadMessage({
          text: errJson?.detail || 'Upload failed. Please verify the document format.',
          type: 'error',
        });
      }
    } catch (e: any) {
      setUploadMessage({ text: e.message || 'Network error connecting to API.', type: 'error' });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="card" style={{ marginBottom: '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '8px' }}>
        <h3 className="card-title" style={{ margin: 0 }}>1. Upload Candidate Resume</h3>
        {currentResume ? (
          <span className="badge badge-success">
            &#10003; Active: {currentResume.filename} ({currentResume.skillsCount} skills)
          </span>
        ) : (
          <span className="badge badge-primary">PDF or DOCX</span>
        )}
      </div>
      <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
        Antigravity CareerIQ extracts normalized technical skills, experience tokens, and framework proficiency.
      </p>

      {/* Drag & Drop Area */}
      <div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        style={{
          border: isDragging ? '2px dashed var(--accent-primary)' : '2px dashed var(--border-card)',
          borderRadius: 'var(--radius-lg)',
          backgroundColor: isDragging ? 'rgba(139, 92, 246, 0.08)' : 'var(--bg-input)',
          padding: '2rem 1.5rem',
          textAlign: 'center',
          cursor: 'pointer',
          transition: 'all 0.2s ease',
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.txt"
          onChange={handleChange}
          style={{ display: 'none' }}
        />

        <div style={{ width: '48px', height: '48px', margin: '0 auto 12px', borderRadius: 'var(--radius-md)', background: 'var(--bg-card-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-primary)' }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="12" y1="18" x2="12" y2="12" />
            <line x1="9" y1="15" x2="15" y2="15" />
          </svg>
        </div>

        {file ? (
          <div>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '14px' }}>
              {file.name}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
              {(file.size / 1024).toFixed(1)} KB — Click or drop to replace
            </div>
          </div>
        ) : (
          <div>
            <div style={{ fontWeight: 500, color: 'var(--text-primary)', fontSize: '14px' }}>
              Drop your resume here, or <span style={{ color: 'var(--accent-primary)', textDecoration: 'underline' }}>browse files</span>
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
              Supports PDF, DOCX, and TXT formats
            </div>
          </div>
        )}
      </div>

      {/* Upload button and status */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '1rem', flexWrap: 'wrap', gap: '10px' }}>
        <button
          onClick={handleUpload}
          disabled={!file || isUploading}
          className="btn-primary"
          style={{ minWidth: '150px' }}
        >
          {isUploading ? (
            <span>Extracting Skills...</span>
          ) : (
            <>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              Upload & Extract
            </>
          )}
        </button>

        {uploadMessage.text && (
          <span className={`badge ${uploadMessage.type === 'success' ? 'badge-success' : 'badge-danger'}`}>
            {uploadMessage.text}
          </span>
        )}
      </div>
    </div>
  );
};

export default ResumeUpload;
