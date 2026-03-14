import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';

export default function Navbar() {
  const nav = useNavigate();
  const loc = useLocation();

  const links = [
    { label: 'Home',      path: '/' },
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Tech Stack', path: '/tech' },
  ];

  return (
    <motion.nav
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 2rem', height: '60px',
        background: 'rgba(0,0,0,0.8)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid rgba(16,190,129,0.1)',
      }}
    >
      {/* Logo */}
      <div
        onClick={() => nav('/')}
        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px' }}
      >
        <div style={{
          width: 28, height: 28, borderRadius: '50%',
          border: '2px solid #10BE81',
          background: 'radial-gradient(circle at 35% 35%, #1a3a30, #000)',
          boxShadow: '0 0 12px rgba(16,190,129,0.4)',
          flexShrink: 0,
        }} />
        <span style={{
          fontFamily: 'var(--font-display)',
          fontWeight: 700,
          fontSize: '18px',
          letterSpacing: '-0.02em',
        }}>
          <span style={{ color: '#10BE81' }}>Py</span>
          <span style={{ color: '#f0f0f0' }}>Clima</span>
          <span style={{ color: '#10BE81' }}>Explorer</span>
        </span>
      </div>

      {/* Nav links */}
      <div style={{ display: 'flex', gap: '6px' }}>
        {links.map(({ label, path }) => {
          const active = loc.pathname === path;
          return (
            <button
              key={path}
              onClick={() => nav(path)}
              className="btn"
              style={{
                background: active ? 'rgba(16,190,129,0.12)' : 'transparent',
                color: active ? '#10BE81' : '#888',
                borderColor: active ? 'rgba(16,190,129,0.4)' : 'transparent',
                fontSize: '12px',
                padding: '6px 16px',
              }}
            >
              {label}
            </button>
          );
        })}
      </div>
    </motion.nav>
  );
}
