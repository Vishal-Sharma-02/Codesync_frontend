// src/pages/Register.jsx
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(form.username, form.email, form.password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.logo}>
          <div style={styles.logoIcon}>
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path d="M3 6l5 5-5 5M10 16h7" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <span style={styles.logoText}>CodeSync</span>
        </div>

        <h1 style={styles.heading}>Create your account</h1>
        <p style={styles.sub}>Join and start collaborating in real time</p>

        {error && <div style={styles.error}>{error}</div>}

        <form onSubmit={handleSubmit} style={styles.form}>
          <label style={styles.label}>Username</label>
          <input
            name="username"
            type="text"
            placeholder="yourname"
            value={form.username}
            onChange={handleChange}
            required
            minLength={3}
            style={styles.input}
          />

          <label style={styles.label}>Email</label>
          <input
            name="email"
            type="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={handleChange}
            required
            style={styles.input}
          />

          <label style={styles.label}>Password</label>
          <input
            name="password"
            type="password"
            placeholder="Min 6 characters"
            value={form.password}
            onChange={handleChange}
            required
            minLength={6}
            style={styles.input}
          />

          <button type="submit" disabled={loading} style={styles.btn}>
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p style={styles.footer}>
          Already have an account? <Link to="/login" style={styles.link}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#F8F8F7',
    padding: '24px',
  },
  card: {
    background: '#fff',
    borderRadius: '16px',
    border: '0.5px solid rgba(0,0,0,0.1)',
    padding: '40px',
    width: '100%',
    maxWidth: '400px',
  },
  logo: { display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '32px' },
  logoIcon: {
    width: '36px', height: '36px',
    background: '#4F46E5', borderRadius: '10px',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  logoText: { fontSize: '20px', fontWeight: '600', color: '#1a1a1a' },
  heading: { fontSize: '22px', fontWeight: '500', color: '#1a1a1a', margin: '0 0 6px' },
  sub: { fontSize: '14px', color: '#888', margin: '0 0 28px' },
  error: {
    background: '#FEF2F2', color: '#B91C1C',
    border: '0.5px solid #FECACA', borderRadius: '8px',
    padding: '10px 14px', fontSize: '13px', marginBottom: '16px',
  },
  form: { display: 'flex', flexDirection: 'column', gap: '6px' },
  label: { fontSize: '13px', fontWeight: '500', color: '#444', marginTop: '10px' },
  input: {
    width: '100%', padding: '10px 12px',
    borderRadius: '8px', border: '0.5px solid rgba(0,0,0,0.2)',
    fontSize: '14px', outline: 'none', boxSizing: 'border-box',
  },
  btn: {
    marginTop: '20px', padding: '11px',
    background: '#4F46E5', color: '#fff',
    border: 'none', borderRadius: '8px',
    fontSize: '14px', fontWeight: '500', cursor: 'pointer', width: '100%',
  },
  footer: { marginTop: '20px', textAlign: 'center', fontSize: '13px', color: '#888' },
  link: { color: '#4F46E5', textDecoration: 'none', fontWeight: '500' },
};
