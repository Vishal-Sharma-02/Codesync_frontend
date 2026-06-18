// src/App.jsx
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Editor from './pages/Editor';

// Protected route wrapper
function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ display:'flex',alignItems:'center',justifyContent:'center',height:'100vh',background:'#F8F8F7',color:'#999',fontSize:'14px' }}>Loading…</div>;
  return user ? children : <Navigate to="/login" replace />;
}

// Editor wrapped with SocketProvider
function EditorWithSocket() {
  const params = new URLSearchParams(window.location.pathname);
  // Extract projectId from URL via useParams inside Editor
  return (
    <SocketWrapper>
      <Editor />
    </SocketWrapper>
  );
}

function SocketWrapper({ children }) {
  // Pull projectId from pathname  /editor/:id
  const projectId = window.location.pathname.split('/editor/')[1];
  return <SocketProvider projectId={projectId}>{children}</SocketProvider>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/dashboard" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
          <Route path="/editor/:id" element={<PrivateRoute><EditorWithSocket /></PrivateRoute>} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
