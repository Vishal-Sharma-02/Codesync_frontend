// src/pages/Editor.jsx
// Full collaborative editor — Monaco Editor + Socket.IO real-time sync
import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import MonacoEditor from '@monaco-editor/react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import api from '../utils/api';

const LANG_MAP = {
  js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript',
  py: 'python', java: 'java', cpp: 'cpp', c: 'c', cs: 'csharp',
  html: 'html', css: 'css', json: 'json', md: 'markdown', sh: 'shell',
  go: 'go', rs: 'rust', rb: 'ruby', php: 'php',
};

const getLanguage = (filename) => {
  const ext = filename?.split('.').pop()?.toLowerCase();
  return LANG_MAP[ext] || 'plaintext';
};

const CURSOR_COLORS = ['#4F46E5', '#059669', '#D97706', '#DC2626', '#7C3AED'];

export default function Editor() {
  const { id: projectId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    socket, connected, activeUsers, chatMessages, activity,
    emitCodeChange, emitCursorMove, emitFileSelect,
    emitChatMessage, emitVersionSaved, emitFileCreated, emitFileDeleted,
  } = useSocket();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeFile, setActiveFile] = useState(null);
  const [editorContent, setEditorContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [showVersions, setShowVersions] = useState(false);
  const [versions, setVersions] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [showChat, setShowChat] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [showNewFile, setShowNewFile] = useState(false);
  const [sidePanel, setSidePanel] = useState('activity'); // 'activity' | 'chat' | 'users'

  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const saveTimerRef = useRef(null);
  const decorationsRef = useRef([]);
  const suppressBroadcastRef = useRef(false);

  // ── Load project ──────────────────────────────────────────
  useEffect(() => {
    api.get(`/projects/${projectId}`)
      .then(({ data }) => {
        setProject(data.project);
        if (data.project.files?.length > 0) {
          const f = data.project.files[0];
          setActiveFile(f);
          setEditorContent(f.content || '');
        }
      })
      .catch(() => navigate('/dashboard'))
      .finally(() => setLoading(false));
  }, [projectId, navigate]);

  // ── Receive remote code changes ───────────────────────────
  useEffect(() => {
    if (!socket) return;
    // direct socket event (via SocketContext) - socket is provided by context
  }, []);

  // ── Auto-save on content change (debounced 2s) ────────────
  const scheduleAutoSave = useCallback((content) => {
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      handleSave(content, 'Auto-saved');
    }, 2000);
  }, [activeFile, projectId]);

  // ── Monaco editor ready ───────────────────────────────────
  const handleEditorMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // Cursor position broadcast
    editor.onDidChangeCursorPosition((e) => {
      if (activeFile) {
        emitCursorMove(activeFile._id, {
          lineNumber: e.position.lineNumber,
          column: e.position.column,
        });
      }
    });
  };

  // ── Handle local edits ────────────────────────────────────
  const handleEditorChange = (value) => {
    setEditorContent(value);
    if (activeFile && !suppressBroadcastRef.current) {
      emitCodeChange(activeFile._id, null, value);
      scheduleAutoSave(value);
    }
  };

  // ── Save file to DB ───────────────────────────────────────
  const handleSave = async (content = editorContent, message = 'Saved') => {
    if (!activeFile) return;
    setSaving(true);
    try {
      await api.put(`/projects/${projectId}/files/${activeFile._id}`, {
        content,
        message: `${message} by ${user.username}`,
      });
      setSaveMsg('Saved ✓');
      setTimeout(() => setSaveMsg(''), 2000);
      emitVersionSaved({
        fileId: activeFile._id,
        fileName: activeFile.name,
        hash: Math.random().toString(36).substring(2, 7),
        message,
      });
    } catch (err) {
      setSaveMsg('Save failed');
    } finally {
      setSaving(false);
    }
  };

  // Ctrl+S / Cmd+S
  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [editorContent, activeFile]);

  // ── Switch active file ────────────────────────────────────
  const switchFile = (file) => {
    setActiveFile(file);
    setEditorContent(file.content || '');
    emitFileSelect(file._id, file.name);
  };

  // ── Load version history ──────────────────────────────────
  const loadVersions = async () => {
    if (!activeFile) return;
    try {
      const { data } = await api.get(`/projects/${projectId}/files/${activeFile._id}/versions`);
      setVersions(data.versions);
      setShowVersions(true);
    } catch (_) {}
  };

  const restoreVersion = async (versionId) => {
    try {
      const { data } = await api.post(
        `/projects/${projectId}/files/${activeFile._id}/versions/${versionId}/restore`
      );
      setEditorContent(data.file.content);
      setProject((p) => ({
        ...p,
        files: p.files.map((f) => (f._id === activeFile._id ? data.file : f)),
      }));
      setShowVersions(false);
    } catch (_) {}
  };

  // ── Create new file ───────────────────────────────────────
  const createFile = async () => {
    if (!newFileName.trim()) return;
    try {
      const { data } = await api.post(`/projects/${projectId}/files`, {
        name: newFileName.trim(),
        language: getLanguage(newFileName.trim()),
        content: '',
      });
      setProject((p) => ({ ...p, files: [...p.files, data.file] }));
      emitFileCreated(data.file);
      setActiveFile(data.file);
      setEditorContent('');
      setNewFileName('');
      setShowNewFile(false);
    } catch (_) {}
  };

  // ── Delete file ───────────────────────────────────────────
  const deleteFile = async (file) => {
    if (!window.confirm(`Delete ${file.name}?`)) return;
    try {
      await api.delete(`/projects/${projectId}/files/${file._id}`);
      setProject((p) => ({ ...p, files: p.files.filter((f) => f._id !== file._id) }));
      emitFileDeleted(file._id);
      if (activeFile?._id === file._id) {
        const remaining = project.files.filter((f) => f._id !== file._id);
        if (remaining.length > 0) switchFile(remaining[0]);
        else { setActiveFile(null); setEditorContent(''); }
      }
    } catch (_) {}
  };

  // ── Send chat ─────────────────────────────────────────────
  const sendChat = (e) => {
    if (e.key === 'Enter' && chatInput.trim()) {
      emitChatMessage(chatInput.trim());
      setChatInput('');
    }
  };

  const timeAgo = (ts) => {
    const d = (Date.now() - ts) / 1000;
    if (d < 60) return 'just now';
    if (d < 3600) return `${Math.floor(d / 60)}m ago`;
    return `${Math.floor(d / 3600)}h ago`;
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#1E1E2E', color: '#ccc' }}>
        Loading editor…
      </div>
    );
  }

  return (
    <div style={s.root}>
      {/* ── Header ───────────────────────────────────────── */}
      <header style={s.header}>
        <button onClick={() => navigate('/dashboard')} style={s.backBtn}>
          ← Dashboard
        </button>
        <div style={s.headerCenter}>
          <span style={s.projectName}>{project?.name}</span>
          <span style={{ color: 'rgba(255,255,255,0.3)', margin: '0 6px' }}>/</span>
          <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: '13px' }}>
            {activeFile?.name || 'No file selected'}
          </span>
        </div>

        <div style={s.headerRight}>
          {/* Sync status */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}>
            <div style={{ ...s.dot, background: connected ? '#22c55e' : '#EF4444' }} />
            <span style={{ color: connected ? '#22c55e' : '#EF4444' }}>
              {connected ? 'Live' : 'Offline'}
            </span>
          </div>

          {/* Active users */}
          <div style={s.avatarRow}>
            {activeUsers.slice(0, 5).map((u, i) => (
              <div
                key={u.socketId}
                title={u.username}
                style={{ ...s.av, background: CURSOR_COLORS[i % CURSOR_COLORS.length], marginLeft: i > 0 ? '-6px' : 0 }}
              >
                {u.username?.charAt(0).toUpperCase()}
              </div>
            ))}
          </div>

          {saveMsg && <span style={{ fontSize: '12px', color: saveMsg.includes('✓') ? '#22c55e' : '#EF4444' }}>{saveMsg}</span>}

          <button onClick={() => handleSave(editorContent, 'Manual save')} disabled={saving} style={s.saveBtn}>
            {saving ? 'Saving…' : 'Save'}
          </button>

          <button onClick={loadVersions} style={s.outlineBtn}>History</button>

          <button
            onClick={() => navigator.clipboard.writeText(project?.inviteCode || '')}
            style={s.outlineBtn}
            title={`Invite code: ${project?.inviteCode}`}
          >
            Share
          </button>
        </div>
      </header>

      <div style={s.body}>
        {/* ── Sidebar: file explorer ────────────────────── */}
        <aside style={s.sidebar}>
          <div style={s.sidebarSection}>
            <div style={s.sidebarTitle}>
              Explorer
              <button onClick={() => setShowNewFile(true)} style={s.iconBtn} title="New file">+</button>
            </div>

            {showNewFile && (
              <div style={{ padding: '6px 10px' }}>
                <input
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && createFile()}
                  placeholder="filename.js"
                  style={s.fileInput}
                  autoFocus
                />
              </div>
            )}

            {project?.files?.map((file) => (
              <div
                key={file._id}
                onClick={() => switchFile(file)}
                style={{
                  ...s.fileItem,
                  ...(activeFile?._id === file._id ? s.fileItemActive : {}),
                }}
              >
                <span style={{ opacity: 0.6 }}>📄</span>
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {file.name}
                </span>
                {activeUsers.some((u) => u.fileId === file._id) && (
                  <div style={s.editingDot} title="Someone is here" />
                )}
                <button
                  onClick={(e) => { e.stopPropagation(); deleteFile(file); }}
                  style={s.deleteFileBtn}
                  title="Delete file"
                >×</button>
              </div>
            ))}
          </div>

          {/* Online users */}
          <div style={s.sidebarSection}>
            <div style={s.sidebarTitle}>Online ({activeUsers.length})</div>
            {activeUsers.map((u, i) => (
              <div key={u.socketId} style={s.userRow}>
                <div style={{ ...s.userDot, background: CURSOR_COLORS[i % CURSOR_COLORS.length] }} />
                <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.7)' }}>
                  {u.username} {u.socketId === user?._id && '(you)'}
                </span>
              </div>
            ))}
          </div>

          {/* Invite code */}
          <div style={{ padding: '10px 12px', marginTop: 'auto', borderTop: '0.5px solid rgba(255,255,255,0.07)' }}>
            <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.3)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Invite code
            </div>
            <div
              style={{ fontFamily: 'monospace', fontSize: '13px', color: '#89B4FA', cursor: 'pointer', letterSpacing: '0.1em' }}
              onClick={() => navigator.clipboard.writeText(project?.inviteCode || '')}
              title="Click to copy"
            >
              {project?.inviteCode}
            </div>
          </div>
        </aside>

        {/* ── Monaco editor ─────────────────────────────── */}
        <main style={s.editorWrapper}>
          {activeFile ? (
            <MonacoEditor
              height="100%"
              language={getLanguage(activeFile.name)}
              theme="vs-dark"
              value={editorContent}
              onChange={handleEditorChange}
              onMount={handleEditorMount}
              options={{
                fontSize: 14,
                fontFamily: "'JetBrains Mono', 'Fira Code', 'Courier New', monospace",
                fontLigatures: true,
                minimap: { enabled: true },
                scrollBeyondLastLine: false,
                wordWrap: 'on',
                automaticLayout: true,
                cursorBlinking: 'smooth',
                cursorSmoothCaretAnimation: 'on',
                renderLineHighlight: 'all',
                smoothScrolling: true,
                tabSize: 2,
                padding: { top: 16, bottom: 16 },
              }}
            />
          ) : (
            <div style={s.noFile}>
              <div style={{ fontSize: '40px', marginBottom: '16px' }}>📂</div>
              <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '15px' }}>Select a file to start editing</div>
              <button onClick={() => setShowNewFile(true)} style={{ ...s.saveBtn, marginTop: '16px' }}>
                + Create a file
              </button>
            </div>
          )}
        </main>

        {/* ── Right panel ───────────────────────────────── */}
        <aside style={s.rightPanel}>
          {/* Panel tabs */}
          <div style={s.panelTabs}>
            {['activity', 'chat', 'users'].map((tab) => (
              <button
                key={tab}
                onClick={() => setSidePanel(tab)}
                style={{ ...s.panelTab, ...(sidePanel === tab ? s.panelTabActive : {}) }}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>

          {/* Activity */}
          {sidePanel === 'activity' && (
            <div style={s.feedScroll}>
              {activity.length === 0 && (
                <div style={s.feedEmpty}>No activity yet</div>
              )}
              {activity.map((a, i) => (
                <div key={i} style={s.activityItem}>
                  <div style={s.activityText}>{a.text}</div>
                  <div style={s.activityTime}>{a.time}</div>
                </div>
              ))}
            </div>
          )}

          {/* Chat */}
          {sidePanel === 'chat' && (
            <>
              <div style={s.feedScroll}>
                {chatMessages.map((m, i) => (
                  <div key={i} style={s.chatMsg}>
                    <span style={{ ...s.chatName, color: CURSOR_COLORS[activeUsers.findIndex(u => u.userId === m.userId) % CURSOR_COLORS.length] || '#89B4FA' }}>
                      {m.username}
                    </span>
                    <span style={s.chatText}>{m.message}</span>
                    <span style={s.chatTime}>{timeAgo(m.timestamp)}</span>
                  </div>
                ))}
              </div>
              <div style={s.chatInputRow}>
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={sendChat}
                  placeholder="Message… (Enter to send)"
                  style={s.chatInput}
                />
              </div>
            </>
          )}

          {/* Users */}
          {sidePanel === 'users' && (
            <div style={s.feedScroll}>
              {activeUsers.map((u, i) => (
                <div key={u.socketId} style={s.userCard}>
                  <div style={{ ...s.bigAv, background: CURSOR_COLORS[i % CURSOR_COLORS.length] }}>
                    {u.username?.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ color: '#CDD6F4', fontSize: '13px', fontWeight: '500' }}>{u.username}</div>
                    <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px' }}>
                      {u.fileId ? `Editing a file` : 'Viewing'}
                    </div>
                  </div>
                  <div style={s.onlineIndicator} />
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* ── Version history modal ──────────────────────── */}
      {showVersions && (
        <div style={s.overlay} onClick={(e) => e.target === e.currentTarget && setShowVersions(false)}>
          <div style={s.versionModal}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ color: '#CDD6F4', fontWeight: '500', fontSize: '16px' }}>
                Version history — {activeFile?.name}
              </h2>
              <button onClick={() => setShowVersions(false)} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', cursor: 'pointer', fontSize: '18px' }}>✕</button>
            </div>
            {versions.length === 0 ? (
              <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px' }}>No saved versions yet</p>
            ) : (
              versions.map((v) => (
                <div key={v._id} style={s.versionRow}>
                  <div style={s.versionHash}>{v.hash}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: '#CDD6F4', fontSize: '13px', fontWeight: '500' }}>{v.message}</div>
                    <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px' }}>
                      {v.savedBy?.username} · {new Date(v.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <button onClick={() => restoreVersion(v._id)} style={s.restoreBtn}>
                    Restore
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const s = {
  root: { display: 'flex', flexDirection: 'column', height: '100vh', background: '#1E1E2E', color: '#CDD6F4', fontFamily: 'var(--font-sans, sans-serif)', overflow: 'hidden' },
  header: { height: '48px', background: '#181825', borderBottom: '0.5px solid rgba(255,255,255,0.07)', display: 'flex', alignItems: 'center', padding: '0 16px', gap: '12px', flexShrink: 0 },
  backBtn: { background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', fontSize: '13px', whiteSpace: 'nowrap' },
  headerCenter: { flex: 1, display: 'flex', alignItems: 'center' },
  projectName: { fontWeight: '500', fontSize: '14px', color: '#CDD6F4' },
  headerRight: { display: 'flex', alignItems: 'center', gap: '10px' },
  dot: { width: '7px', height: '7px', borderRadius: '50%' },
  avatarRow: { display: 'flex', alignItems: 'center' },
  av: { width: '24px', height: '24px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: '600', color: '#fff', border: '1.5px solid #181825', flexShrink: 0 },
  saveBtn: { background: '#4F46E5', color: '#fff', border: 'none', borderRadius: '6px', padding: '5px 12px', fontSize: '12px', fontWeight: '500', cursor: 'pointer', whiteSpace: 'nowrap' },
  outlineBtn: { background: 'none', color: 'rgba(255,255,255,0.6)', border: '0.5px solid rgba(255,255,255,0.15)', borderRadius: '6px', padding: '5px 12px', fontSize: '12px', cursor: 'pointer', whiteSpace: 'nowrap' },
  body: { flex: 1, display: 'flex', overflow: 'hidden' },
  sidebar: { width: '210px', background: '#181825', borderRight: '0.5px solid rgba(255,255,255,0.07)', display: 'flex', flexDirection: 'column', overflow: 'hidden', flexShrink: 0 },
  sidebarSection: { borderBottom: '0.5px solid rgba(255,255,255,0.07)' },
  sidebarTitle: { fontSize: '10px', fontWeight: '500', color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '10px 12px 6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  iconBtn: { background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', cursor: 'pointer', fontSize: '16px', lineHeight: 1 },
  fileInput: { width: '100%', background: 'rgba(255,255,255,0.08)', border: '0.5px solid rgba(255,255,255,0.2)', borderRadius: '4px', color: '#CDD6F4', fontSize: '12px', padding: '4px 8px', outline: 'none', boxSizing: 'border-box' },
  fileItem: { display: 'flex', alignItems: 'center', gap: '6px', padding: '5px 12px', cursor: 'pointer', fontSize: '12px', color: 'rgba(255,255,255,0.6)', position: 'relative' },
  fileItemActive: { background: 'rgba(79,70,229,0.2)', color: '#A5B4FC' },
  editingDot: { width: '6px', height: '6px', borderRadius: '50%', background: '#F59E0B', flexShrink: 0 },
  deleteFileBtn: { background: 'none', border: 'none', color: 'rgba(255,255,255,0.2)', cursor: 'pointer', fontSize: '14px', lineHeight: 1, padding: '0 2px', display: 'none' },
  userRow: { display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 12px' },
  userDot: { width: '8px', height: '8px', borderRadius: '50%', flexShrink: 0 },
  editorWrapper: { flex: 1, overflow: 'hidden', position: 'relative' },
  noFile: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'rgba(255,255,255,0.4)' },
  rightPanel: { width: '220px', background: '#181825', borderLeft: '0.5px solid rgba(255,255,255,0.07)', display: 'flex', flexDirection: 'column', flexShrink: 0, overflow: 'hidden' },
  panelTabs: { display: 'flex', borderBottom: '0.5px solid rgba(255,255,255,0.07)', flexShrink: 0 },
  panelTab: { flex: 1, padding: '8px 4px', textAlign: 'center', fontSize: '11px', background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', cursor: 'pointer', borderBottom: '2px solid transparent' },
  panelTabActive: { color: '#89B4FA', borderBottomColor: '#4F46E5' },
  feedScroll: { flex: 1, overflowY: 'auto', padding: '8px 0' },
  feedEmpty: { padding: '20px 12px', fontSize: '12px', color: 'rgba(255,255,255,0.3)', textAlign: 'center' },
  activityItem: { padding: '6px 12px', borderBottom: '0.5px solid rgba(255,255,255,0.04)' },
  activityText: { fontSize: '12px', color: 'rgba(255,255,255,0.6)', lineHeight: '1.4' },
  activityTime: { fontSize: '10px', color: 'rgba(255,255,255,0.25)', marginTop: '2px' },
  chatMsg: { padding: '6px 12px', borderBottom: '0.5px solid rgba(255,255,255,0.04)' },
  chatName: { display: 'block', fontSize: '11px', fontWeight: '600', marginBottom: '2px' },
  chatText: { display: 'block', fontSize: '12px', color: 'rgba(255,255,255,0.7)', lineHeight: '1.4' },
  chatTime: { display: 'block', fontSize: '10px', color: 'rgba(255,255,255,0.25)', marginTop: '2px' },
  chatInputRow: { padding: '8px', borderTop: '0.5px solid rgba(255,255,255,0.07)', flexShrink: 0 },
  chatInput: { width: '100%', background: 'rgba(255,255,255,0.07)', border: '0.5px solid rgba(255,255,255,0.1)', borderRadius: '6px', color: '#CDD6F4', fontSize: '12px', padding: '7px 10px', outline: 'none', boxSizing: 'border-box' },
  userCard: { display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 12px' },
  bigAv: { width: '28px', height: '28px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: '600', color: '#fff', flexShrink: 0 },
  onlineIndicator: { width: '7px', height: '7px', borderRadius: '50%', background: '#22c55e', marginLeft: 'auto', flexShrink: 0 },
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '24px' },
  versionModal: { background: '#24273A', borderRadius: '12px', border: '0.5px solid rgba(255,255,255,0.1)', padding: '24px', width: '100%', maxWidth: '540px', maxHeight: '70vh', overflowY: 'auto' },
  versionRow: { display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 0', borderBottom: '0.5px solid rgba(255,255,255,0.07)' },
  versionHash: { fontFamily: 'monospace', fontSize: '11px', color: '#89B4FA', background: 'rgba(137,180,250,0.1)', padding: '3px 8px', borderRadius: '4px', flexShrink: 0 },
  restoreBtn: { background: 'none', border: '0.5px solid rgba(137,180,250,0.3)', borderRadius: '6px', color: '#89B4FA', fontSize: '12px', padding: '4px 10px', cursor: 'pointer', whiteSpace: 'nowrap' },
};
