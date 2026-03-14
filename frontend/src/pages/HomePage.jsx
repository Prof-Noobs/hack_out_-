import React, { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Navbar from '../components/Navbar';
import Globe3D from '../components/Globe3D';

const stats = [
  { value: '1.5°C', label: 'Avg global warming since 1900' },
  { value: '44+',   label: 'Years of climate data supported' },
  { value: '3',     label: 'Visualization modes' },
  { value: '∞',     label: 'NetCDF datasets compatible' },
];

const team = [
  { initials: 'AR', name: 'Arnav', role: 'Full Stack & Visualization' },
  { initials: 'TM', name: 'Team Member 2', role: 'Data Engineering' },
  { initials: 'TM', name: 'Team Member 3', role: 'ML & Insights' },
  { initials: 'TM', name: 'Team Member 4', role: 'Frontend & Design' },
];

export default function HomePage() {
  const nav = useNavigate();

  const fadeUp = (delay = 0) => ({
    initial: { opacity: 0, y: 30 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] },
  });

  return (
    <div className="noise grid-bg" style={{ minHeight: '100vh', background: '#000' }}>
      <Navbar />

      {/* ── HERO ── */}
      <section style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        padding: '80px 5vw 40px',
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Left content */}
        <div style={{ flex: '0 0 50%', maxWidth: '600px', zIndex: 2 }}>
          <motion.div {...fadeUp(0.1)}>
            <span className="tag">TECHNEX '26 · IIT (BHU)</span>
          </motion.div>

          <motion.h1 {...fadeUp(0.2)} style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(42px, 5vw, 72px)',
            fontWeight: 800,
            lineHeight: 1.05,
            letterSpacing: '-0.03em',
            margin: '24px 0 28px',
          }}>
            Climate data,<br />
            <span style={{ color: '#10BE81' }} className="glow-text">finally visible.</span>
          </motion.h1>

          <motion.p {...fadeUp(0.3)} style={{
            fontSize: '17px',
            lineHeight: 1.75,
            color: '#999',
            maxWidth: '480px',
            marginBottom: '20px',
          }}>
            Raw NetCDF climate model output — temperatures, precipitation, wind — is locked
            behind dimensions that only specialists can read. <strong style={{ color: '#ccc' }}>PyClimaExplorer</strong> breaks
            that barrier: upload any NetCDF file and instantly explore decades of climate change
            on an interactive 3D globe.
          </motion.p>

          <motion.p {...fadeUp(0.35)} style={{
            fontSize: '15px',
            lineHeight: 1.7,
            color: '#666',
            maxWidth: '460px',
            marginBottom: '40px',
          }}>
            Built for researchers, students, policymakers — and anyone who wants to understand
            what the numbers actually mean for our planet.
          </motion.p>

          <motion.div {...fadeUp(0.45)} style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <button
              className="btn btn-solid"
              onClick={() => nav('/dashboard')}
              style={{ fontSize: '14px', padding: '12px 28px' }}
            >
              Launch Dashboard →
            </button>
            <button
              className="btn"
              onClick={() => nav('/tech')}
              style={{ fontSize: '14px', padding: '12px 28px' }}
            >
              View Tech Stack
            </button>
          </motion.div>
        </div>

        {/* Right — Globe */}
        <motion.div
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.2, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
          style={{
            flex: 1,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            minHeight: '520px',
            position: 'relative',
          }}
        >
          {/* Glow ring */}
          <div style={{
            position: 'absolute',
            width: '420px', height: '420px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(16,190,129,0.12) 0%, transparent 70%)',
            pointerEvents: 'none',
          }} />
          <div style={{ width: '420px', height: '420px' }}>
            <Globe3D autoRotate={true} />
          </div>
        </motion.div>

        {/* Scroll hint */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.5 }}
          style={{
            position: 'absolute', bottom: '32px', left: '50%', transform: 'translateX(-50%)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px',
            color: '#444', fontSize: '11px', fontFamily: 'var(--font-mono)', letterSpacing: '0.1em',
          }}
        >
          <span>SCROLL</span>
          <motion.div
            animate={{ y: [0, 6, 0] }}
            transition={{ repeat: Infinity, duration: 1.5 }}
            style={{ width: 1, height: 24, background: 'linear-gradient(#10BE81, transparent)' }}
          />
        </motion.div>
      </section>

      {/* ── QUOTE DIVIDER ── */}
      <motion.section
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        style={{
          padding: '20px 5vw',
          borderTop: '1px solid rgba(16,190,129,0.08)',
          borderBottom: '1px solid rgba(16,190,129,0.08)',
        }}
      >
        <p style={{
          fontFamily: 'var(--font-display)',
          fontSize: 'clamp(16px, 2vw, 22px)',
          color: '#444',
          fontStyle: 'italic',
          textAlign: 'center',
          letterSpacing: '0.01em',
        }}>
          "The Earth does not belong to us. We belong to the Earth."
          <span style={{ color: '#10BE81', fontSize: '14px', display: 'block', marginTop: '8px', fontStyle: 'normal', fontFamily: 'var(--font-mono)' }}>
            — Chief Seattle
          </span>
        </p>
      </motion.section>

      {/* ── STATS ── */}
      <section style={{ padding: '80px 5vw' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1px', border: '1px solid rgba(16,190,129,0.1)', borderRadius: '8px', overflow: 'hidden' }}>
          {stats.map((s, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              style={{
                padding: '40px 32px',
                background: 'var(--surface2)',
                borderRight: i < 3 ? '1px solid rgba(16,190,129,0.1)' : 'none',
                textAlign: 'center',
              }}
            >
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '48px', fontWeight: 800, color: '#10BE81', lineHeight: 1 }}>{s.value}</div>
              <div style={{ marginTop: '12px', fontSize: '13px', color: '#666', lineHeight: 1.5 }}>{s.label}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── ABOUT ── */}
      <section style={{
        padding: '80px 5vw',
        borderTop: '1px solid rgba(16,190,129,0.08)',
      }}>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          style={{ marginBottom: '48px' }}
        >
          <span className="tag">ABOUT THE PROJECT</span>
          <h2 style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(28px, 3vw, 42px)',
            fontWeight: 700,
            marginTop: '16px',
            letterSpacing: '-0.02em',
          }}>
            Built in 24 hours at <span style={{ color: '#10BE81' }}>Technex '26</span>
          </h2>
        </motion.div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginBottom: '60px' }}>
          {[
            { title: 'The Problem', body: 'Climate model output (NetCDF files from ERA5, CESM, and similar) contains multi-dimensional arrays that are impossible to interpret without specialized tools. Most scientists rely on ad-hoc scripts; the public has no access at all.' },
            { title: 'Our Solution', body: 'An interactive web dashboard — upload any NetCDF file and immediately see spatial heatmaps, temporal trends, comparison views, and auto-generated insights. No coding required.' },
            { title: 'Who It\'s For', body: 'Climate researchers who need quick exploratory views. Students learning about climate change. Policymakers who need visual evidence. Educators building climate literacy.' },
            { title: 'What Makes It Different', body: 'A real Three.js 3D globe with country outlines, animated timelapse, side-by-side comparison, story mode, city comparisons, and a formatted PDF export — all in one tool.' },
          ].map((card, i) => (
            <motion.div
              key={i}
              className="panel"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              style={{ padding: '28px 32px' }}
            >
              <div style={{ color: '#10BE81', fontFamily: 'var(--font-mono)', fontSize: '11px', letterSpacing: '0.1em', marginBottom: '12px' }}>
                {String(i + 1).padStart(2, '0')}
              </div>
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '20px', fontWeight: 600, marginBottom: '12px' }}>{card.title}</h3>
              <p style={{ fontSize: '14px', color: '#777', lineHeight: 1.7 }}>{card.body}</p>
            </motion.div>
          ))}
        </div>

        {/* Team */}
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
          <span className="tag" style={{ marginBottom: '32px', display: 'inline-block' }}>THE TEAM</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginTop: '24px' }}>
            {team.map((m, i) => (
              <motion.div
                key={i}
                className="panel"
                whileHover={{ borderColor: 'rgba(16,190,129,0.4)', y: -4 }}
                transition={{ duration: 0.2 }}
                style={{ padding: '24px', textAlign: 'center' }}
              >
                <div style={{
                  width: '52px', height: '52px', borderRadius: '50%',
                  background: 'rgba(16,190,129,0.1)',
                  border: '1px solid rgba(16,190,129,0.3)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  margin: '0 auto 16px',
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700, fontSize: '16px', color: '#10BE81',
                }}>
                  {m.initials}
                </div>
                <div style={{ fontWeight: 500, fontSize: '15px' }}>{m.name}</div>
                <div style={{ fontSize: '12px', color: '#666', marginTop: '6px' }}>{m.role}</div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* ── FOOTER ── */}
      <footer style={{
        padding: '32px 5vw',
        borderTop: '1px solid rgba(16,190,129,0.08)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        color: '#333',
        fontSize: '12px',
        fontFamily: 'var(--font-mono)',
      }}>
        <span>PyClimaExplorer · Technex '26 · IIT (BHU) Varanasi</span>
        <span style={{ color: '#10BE81' }}>Built with Python · React · Three.js</span>
      </footer>
    </div>
  );
}
