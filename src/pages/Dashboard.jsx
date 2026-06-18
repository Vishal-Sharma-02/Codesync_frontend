// src/pages/Dashboard.jsx
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    try {
      const { data } = await api.get('/projects');
      setProjects(data.projects);
    } catch (err) {
      setError('Failed to load projects');
    } finally {
      setLoading(false);
    }
  };

  const createProject = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const { data } = await api.post('/projects', { name: newName, description: newDesc });
      setProjects([data.project, ...projects]);
      setShowNew(false);
      setNewName('');
      setNewDesc('');
      navigate(`/editor/${data.project._id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create project');
    } finally {
      setCreating(false);
    }
  };

  const joinProject = async (e) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    try {
      const { data } = await api.post(`/projects/join/${inviteCode.trim().toUpperCase()}`);
      navigate(`/editor/${data.projectId}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid invite code');
    }
  };

  const deleteProject = async (id) => {
    if (!window.confirm('Delete this project? This cannot be undone.')) return;
    try {
      await api.delete(`/projects/${id}`);
      setProjects(projects.filter((p) => p._id !== id));
    } catch (err) {
      setError('Failed to delete project');
    }
  };

  const timeAgo = (date) => {
    const diff = (Date.now() - new Date(date)) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  };

  return (
    <div style={s.page}>
      {/* Navbar */}
      <nav style={s.nav}>
        <div style={s.navLogo}>
          <div style={s.navIcon}>
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
              <path d="M3 6l5 5-5 5M10 16h7" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <span style={{ fontWeight: 600, fontSize: '16px' }}>CodeSync</span>
        </div>
        <div style={s.navRight}>
          <span style={{ fontSize: '13px', color: '#666' }}>
            {user?.username}
          </span>
          <button onClick={logout} style={s.logoutBtn}>Sign out</button>
        </div>
      </nav>

      <div style={s.content}>
        {/* Header row */}
        <div style={s.headerRow}>
          <div>
            <h1 style={s.h1}>Your projects</h1>
            <p style={s.sub}>{projects.length} workspace{projects.length !== 1 ? 's' : ''}</p>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button onClick={() => setShowJoin(true)} style={s.secondaryBtn}>
              Join with code
            </button>
            <button onClick={() => setShowNew(true)} style={s.primaryBtn}>
              + New project
            </button>
          </div>
        </div>

        {error && (
          <div style={s.errorBox}>
            {error}
            <span style={{ cursor: 'pointer', marginLeft: '10px' }} onClick={() => setError('')}>✕</span>
          </div>
        )}

        {/* New project modal */}
        {showNew && (
          <div style={s.modalOverlay} onClick={(e) => e.target === e.currentTarget && setShowNew(false)}>
            <div style={s.modal}>
              <h2 style={s.modalTitle}>New project</h2>
              <form onSubmit={createProject} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={s.label}>Project name</label>
                  <input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="my-awesome-project"
                    style={s.input}
                    autoFocus
                    required
                  />
                </div>
                <div>
                  <label style={s.label}>Description (optional)</label>
                  <input
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="What are you building?"
                    style={s.input}
                  />
                </div>
                <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                  <button type="button" onClick={() => setShowNew(false)} style={s.secondaryBtn}>Cancel</button>
                  <button type="submit" disabled={creating} style={s.primaryBtn}>
                    {creating ? 'Creating…' : 'Create project'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Join project modal */}
        {showJoin && (
          <div style={s.modalOverlay} onClick={(e) => e.target === e.currentTarget && setShowJoin(false)}>
            <div style={s.modal}>
              <h2 style={s.modalTitle}>Join a project</h2>
              <form onSubmit={joinProject} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={s.label}>Invite code</label>
                  <input
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="e.g. ABCDEF123456"
                    style={{ ...s.input, fontFamily: 'monospace', letterSpacing: '0.1em' }}
                    autoFocus
                    required
                  />
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" onClick={() => setShowJoin(false)} style={s.secondaryBtn}>Cancel</button>
                  <button type="submit" style={s.primaryBtn}>Join</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Project grid */}
        {loading ? (
          <div style={s.empty}>Loading projects…</div>
        ) : projects.length === 0 ? (
          <div style={s.emptyState}>
            <div style={s.emptyIcon}>⌨️</div>
            <p style={s.emptyText}>No projects yet</p>
            <p style={{ fontSize: '13px', color: '#999', marginBottom: '20px' }}>
              Create one to start collaborating in real time
            </p>
            <button onClick={() => setShowNew(true)} style={s.primaryBtn}>
              Create your first project
            </button>
          </div>
        ) : (
          <div style={s.grid}>
            {projects.map((p) => (
              <div key={p._id} style={s.card}>
                <div style={s.cardHeader}>
                  <div style={s.cardIcon}>
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={s.cardName}>{p.name}</div>
                    <div style={s.cardMeta}>
                      {p.owner?._id === user?._id ? 'Owner' : 'Collaborator'} · {timeAgo(p.updatedAt)}
                    </div>
                  </div>
                </div>
                {p.description && (
                  <p style={s.cardDesc}>{p.description}</p>
                )}
                <div style={s.cardCollabs}>
                  {[p.owner, ...p.collaborators.map((c) => c.user)].slice(0, 4).map((u, i) => (
                    <div key={i} style={{ ...s.miniAv, background: ['#4F46E5','#059669','#D97706','#DC2626'][i % 4] }}>
                      {u?.username?.charAt(0).toUpperCase() || '?'}
                    </div>
                  ))}
                  <span style={{ fontSize: '12px', color: '#999' }}>
                    {p.files?.length || 0} file{p.files?.length !== 1 ? 's' : ''}
                  </span>
                </div>
                <div style={s.cardActions}>
                  <Link to={`/editor/${p._id}`} style={s.openBtn}>Open editor</Link>
                  {p.owner?._id === user?._id && (
                    <button onClick={() => deleteProject(p._id)} style={s.deleteBtn}>
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const s = {
  page: { minHeight: '100vh', background: '#F8F8F7', display: 'flex', flexDirection: 'column' },
  nav: {
    height: '56px', background: '#fff',
    borderBottom: '0.5px solid rgba(0,0,0,0.08)',
    display: 'flex', alignItems: 'center',
    padding: '0 24px', justifyContent: 'space-between',
  },
  navLogo: { display: 'flex', alignItems: 'center', gap: '10px' },
  navIcon: {
    width: '30px', height: '30px', background: '#4F46E5', borderRadius: '8px',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  navRight: { display: 'flex', alignItems: 'center', gap: '16px' },
  logoutBtn: {
    background: 'none', border: '0.5px solid rgba(0,0,0,0.15)',
    borderRadius: '6px', padding: '5px 12px',
    fontSize: '12px', cursor: 'pointer', color: '#666',
  },
  content: { maxWidth: '1100px', margin: '0 auto', width: '100%', padding: '40px 24px' },
  headerRow: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '32px' },
  h1: { fontSize: '24px', fontWeight: '600', margin: '0 0 4px' },
  sub: { fontSize: '13px', color: '#999', margin: 0 },
  primaryBtn: {
    background: '#4F46E5', color: '#fff', border: 'none',
    borderRadius: '8px', padding: '9px 16px',
    fontSize: '13px', fontWeight: '500', cursor: 'pointer',
  },
  secondaryBtn: {
    background: '#fff', color: '#333',
    border: '0.5px solid rgba(0,0,0,0.15)',
    borderRadius: '8px', padding: '9px 16px',
    fontSize: '13px', cursor: 'pointer',
  },
  errorBox: {
    background: '#FEF2F2', color: '#B91C1C',
    border: '0.5px solid #FECACA', borderRadius: '8px',
    padding: '10px 14px', fontSize: '13px', marginBottom: '20px',
    display: 'flex', justifyContent: 'space-between',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
    gap: '16px',
  },
  card: {
    background: '#fff', borderRadius: '12px',
    border: '0.5px solid rgba(0,0,0,0.1)',
    padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px',
  },
  cardHeader: { display: 'flex', alignItems: 'center', gap: '12px' },
  cardIcon: {
    width: '40px', height: '40px',
    background: '#EEF2FF', color: '#4F46E5',
    borderRadius: '10px', display: 'flex', alignItems: 'center',
    justifyContent: 'center', fontWeight: '600', fontSize: '16px',
    flexShrink: 0,
  },
  cardName: { fontWeight: '500', fontSize: '15px', color: '#1a1a1a' },
  cardMeta: { fontSize: '12px', color: '#999', marginTop: '2px' },
  cardDesc: { fontSize: '13px', color: '#666', lineHeight: '1.5', margin: 0 },
  cardCollabs: { display: 'flex', alignItems: 'center', gap: '4px' },
  miniAv: {
    width: '22px', height: '22px', borderRadius: '50%',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: '9px', fontWeight: '600', color: '#fff',
    border: '2px solid #fff', marginLeft: '-4px',
  },
  cardActions: { display: 'flex', gap: '8px', marginTop: '4px' },
  openBtn: {
    flex: 1, background: '#4F46E5', color: '#fff', border: 'none',
    borderRadius: '8px', padding: '8px', textAlign: 'center',
    fontSize: '13px', fontWeight: '500', textDecoration: 'none',
    display: 'block',
  },
  deleteBtn: {
    background: 'none', color: '#DC2626',
    border: '0.5px solid #FECACA', borderRadius: '8px',
    padding: '8px 12px', fontSize: '13px', cursor: 'pointer',
  },
  empty: { textAlign: 'center', padding: '60px', color: '#999' },
  emptyState: {
    textAlign: 'center', padding: '80px 40px',
    background: '#fff', borderRadius: '16px',
    border: '0.5px solid rgba(0,0,0,0.08)',
  },
  emptyIcon: { fontSize: '48px', marginBottom: '16px' },
  emptyText: { fontSize: '18px', fontWeight: '500', color: '#333', marginBottom: '8px' },
  modalOverlay: {
    position: 'fixed', inset: 0,
    background: 'rgba(0,0,0,0.35)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    zIndex: 1000, padding: '24px',
  },
  modal: {
    background: '#fff', borderRadius: '16px',
    padding: '32px', width: '100%', maxWidth: '420px',
    border: '0.5px solid rgba(0,0,0,0.1)',
  },
  modalTitle: { fontSize: '18px', fontWeight: '500', marginBottom: '20px' },
  label: { display: 'block', fontSize: '13px', fontWeight: '500', color: '#444', marginBottom: '5px' },
  input: {
    width: '100%', padding: '10px 12px',
    borderRadius: '8px', border: '0.5px solid rgba(0,0,0,0.2)',
    fontSize: '14px', outline: 'none', boxSizing: 'border-box',
  },
};
