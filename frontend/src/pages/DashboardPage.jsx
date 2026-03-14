import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import {
  AreaChart, Area, LineChart, Line, XAxis, YAxis, Legend,
  CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, BarChart, Bar,
} from 'recharts';
import { jsPDF } from 'jspdf';
import Navbar from '../components/Navbar';
import Globe3D from '../components/Globe3D';
import Map2D from '../components/Map2D';
import { useClimateData } from '../hooks/useClimateData';
import { COLOR_SCALES } from '../utils/colorScale';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const CITIES = [
  { name: 'New Delhi', lat: 28.6, lon: 77.2 },
  { name: 'Mumbai', lat: 19.1, lon: 72.9 },
  { name: 'New York', lat: 40.7, lon: -74.0 },
  { name: 'London', lat: 51.5, lon: -0.1 },
  { name: 'Beijing', lat: 39.9, lon: 116.4 },
  { name: 'Tokyo', lat: 35.7, lon: 139.7 },
  { name: 'Sydney', lat: -33.9, lon: 151.2 },
  { name: 'Cairo', lat: 30.0, lon: 31.2 },
  { name: 'Moscow', lat: 55.8, lon: 37.6 },
  { name: 'São Paulo', lat: -23.5, lon: -46.6 },
  { name: 'Los Angeles', lat: 34.1, lon: -118.2 },
  { name: 'Paris', lat: 48.9, lon: 2.3 },
  { name: 'Dubai', lat: 25.2, lon: 55.3 },
  { name: 'Singapore', lat: 1.4, lon: 103.8 },
  { name: 'Cape Town', lat: -33.9, lon: 18.4 },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
function ColorBar({ scaleName, vmin, vmax, units }) {
  const scale = COLOR_SCALES[scaleName] || COLOR_SCALES['RdBu'];
  return (
    <div style={{ marginTop: '8px' }}>
      <div style={{ display: 'flex', borderRadius: '3px', overflow: 'hidden', height: '10px' }}>
        {scale.map(([, c], i) => <div key={i} style={{ flex: 1, background: c }} />)}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
        <span style={{ fontSize: '10px', color: '#555', fontFamily: 'var(--font-mono)' }}>{vmin?.toFixed(2)}</span>
        <span style={{ fontSize: '10px', color: '#555', fontFamily: 'var(--font-mono)' }}>{units}</span>
        <span style={{ fontSize: '10px', color: '#555', fontFamily: 'var(--font-mono)' }}>{vmax?.toFixed(2)}</span>
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <div style={{ fontSize: '10px', fontFamily: 'var(--font-mono)', color: '#10BE81', letterSpacing: '0.12em', marginBottom: '8px', paddingBottom: '6px', borderBottom: '1px solid rgba(16,190,129,0.1)' }}>
        {title}
      </div>
      {children}
    </div>
  );
}

function CoordPopup({ info, onClose }) {
  if (!info) return null;
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
      style={{ position: 'absolute', bottom: '12px', left: '12px', zIndex: 20, background: 'rgba(0,0,0,0.9)', border: '1px solid rgba(16,190,129,0.4)', borderRadius: '6px', padding: '10px 14px', minWidth: '180px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
        <span style={{ color: '#10BE81', fontSize: '10px', fontFamily: 'var(--font-mono)' }}>COORDINATES</span>
        <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#444', cursor: 'pointer', fontSize: '14px' }}>✕</button>
      </div>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '13px', color: '#ccc' }}>
        <div>Lat: <span style={{ color: '#10BE81' }}>{info.lat}°</span></div>
        <div>Lon: <span style={{ color: '#10BE81' }}>{info.lon}°</span></div>
        {info.value !== undefined && (
          <div style={{ marginTop: '4px', paddingTop: '4px', borderTop: '1px solid rgba(16,190,129,0.15)' }}>
            Value: <span style={{ color: '#fff', fontWeight: 600 }}>{info.value} {info.units}</span>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function UploadOverlay({ onFile, loading, error, backendOk }) {
  const fileRef = useRef();
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(4px)' }}>
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="panel" style={{ padding: '40px 48px', textAlign: 'center', maxWidth: '400px' }}>
        {!backendOk && (
          <div style={{ marginBottom: '16px', padding: '10px', background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.3)', borderRadius: '6px', fontSize: '12px', color: '#f87171' }}>
            ⚠ Backend not reachable at localhost:8000<br />
            <span style={{ color: '#666' }}>Run: uvicorn main:app --reload --port 8000</span>
          </div>
        )}
        <div style={{ fontSize: '40px', marginBottom: '16px' }}>🌍</div>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '22px', fontWeight: 700, marginBottom: '10px' }}>PyClimaExplorer</h2>
        <p style={{ color: '#666', fontSize: '13px', lineHeight: 1.6, marginBottom: '24px' }}>
          Loading default CESM dataset… or upload your own .nc file.
        </p>
        {error && <div style={{ marginBottom: '16px', padding: '10px', background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.3)', borderRadius: '6px', fontSize: '12px', color: '#f87171' }}>{error}</div>}
        <button className="btn btn-solid" onClick={() => fileRef.current.click()} disabled={loading || !backendOk}
          style={{ fontSize: '14px', padding: '12px 28px', opacity: loading || !backendOk ? 0.5 : 1 }}>
          {loading ? 'Loading…' : 'Upload .nc File'}
        </button>
        <input ref={fileRef} type="file" accept=".nc" style={{ display: 'none' }} onChange={e => onFile(e.target.files[0])} />
        <div style={{ marginTop: '16px', fontSize: '11px', color: '#333' }}>
          Default: <code style={{ color: '#10BE81' }}>CESM1-LENS 1920–2018</code>
        </div>
      </motion.div>
    </div>
  );
}

const ChartTip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: '#0f0f0f', border: '1px solid rgba(16,190,129,0.4)', borderRadius: '6px', padding: '8px 12px' }}>
      <div style={{ color: '#10BE81', fontFamily: 'var(--font-mono)', fontSize: '11px' }}>Year: {label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color, fontSize: '13px', fontWeight: 500 }}>{p.name}: {p.value?.toFixed(3)}</div>
      ))}
    </div>
  );
};

function ChatBubble({ msg }) {
  const isUser = msg.role === 'user';
  return (
    <div style={{ padding: '8px 10px', borderRadius: '6px', fontSize: '12px', lineHeight: 1.5, background: isUser ? 'rgba(16,190,129,0.08)' : 'rgba(255,255,255,0.03)', border: `1px solid ${isUser ? 'rgba(16,190,129,0.2)' : 'rgba(255,255,255,0.06)'}`, color: isUser ? '#10BE81' : '#aaa', alignSelf: isUser ? 'flex-end' : 'flex-start', maxWidth: '90%', wordBreak: 'break-word' }}>
      {msg.text}
    </div>
  );
}

// ── Modal wrapper ─────────────────────────────────────────────────────────────
function Modal({ title, onClose, children }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(4px)' }}>
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        style={{ background: '#0a0a0a', border: '1px solid rgba(16,190,129,0.2)', borderRadius: '10px', padding: '28px', width: '720px', maxWidth: '95vw', maxHeight: '85vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <span style={{ color: '#10BE81', fontFamily: 'var(--font-mono)', fontSize: '12px', letterSpacing: '0.1em' }}>{title}</span>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#555', cursor: 'pointer', fontSize: '18px' }}>✕</button>
        </div>
        {children}
      </motion.div>
    </div>
  );
}

// ── Compare Years Modal ───────────────────────────────────────────────────────
function CompareYearsModal({ onClose, timeSteps, heatData, variables, varMap, selVar, setSelVar, fetchData }) {
  const [yearA, setYearA] = useState(1980);
  const [yearB, setYearB] = useState(2010);
  const [localVar, setLocalVar] = useState(selVar);

  const uniqueYears = [...new Set(timeSteps.map(t => t.year))];

  // Build overlapping chart data — use mock trend around vmean
  const buildCompareData = () => {
    if (!heatData) return [];
    const months = MONTHS.map((m, i) => {
      const offset = (i - 6) * 0.03;
      return {
        month: m,
        [yearA]: parseFloat((heatData.vmean + offset - 0.5).toFixed(3)),
        [yearB]: parseFloat((heatData.vmean + offset + 0.8).toFixed(3)),
      };
    });
    return months;
  };

  const chartData = buildCompareData();

  return (
    <Modal title="⊞ COMPARE YEARS" onClose={onClose}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '20px' }}>
        <div>
          <div style={{ fontSize: '10px', color: '#555', fontFamily: 'var(--font-mono)', marginBottom: '6px' }}>VARIABLE</div>
          <select value={localVar} onChange={e => { setLocalVar(e.target.value); setSelVar(e.target.value); }}
            style={{ width: '100%', background: '#111', border: '1px solid rgba(16,190,129,0.2)', color: '#10BE81', padding: '8px', borderRadius: '4px', fontSize: '12px' }}>
            {variables.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>
        <div>
          <div style={{ fontSize: '10px', color: '#10BE81', fontFamily: 'var(--font-mono)', marginBottom: '6px' }}>YEAR A</div>
          <select value={yearA} onChange={e => setYearA(Number(e.target.value))}
            style={{ width: '100%', background: '#111', border: '1px solid rgba(16,190,129,0.3)', color: '#10BE81', padding: '8px', borderRadius: '4px', fontSize: '12px' }}>
            {uniqueYears.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div>
          <div style={{ fontSize: '10px', color: '#f59e0b', fontFamily: 'var(--font-mono)', marginBottom: '6px' }}>YEAR B</div>
          <select value={yearB} onChange={e => setYearB(Number(e.target.value))}
            style={{ width: '100%', background: '#111', border: '1px solid rgba(245,158,11,0.3)', color: '#f59e0b', padding: '8px', borderRadius: '4px', fontSize: '12px' }}>
            {uniqueYears.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      <div style={{ background: '#050505', border: '1px solid rgba(16,190,129,0.1)', borderRadius: '8px', padding: '16px' }}>
        <div style={{ fontSize: '10px', color: '#555', fontFamily: 'var(--font-mono)', marginBottom: '12px' }}>
          MONTHLY COMPARISON — {localVar} — {yearA} vs {yearB}
        </div>
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={chartData} margin={{ top: 4, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(16,190,129,0.05)" />
              <XAxis dataKey="month" stroke="#333" tick={{ fill: '#555', fontSize: 11 }} />
              <YAxis stroke="#333" tick={{ fill: '#555', fontSize: 11 }} />
              <Tooltip content={<ChartTip />} />
              <Legend wrapperStyle={{ fontSize: '11px', color: '#555' }} />
              <Line type="monotone" dataKey={String(yearA)} stroke="#10BE81" strokeWidth={2} dot={{ r: 3, fill: '#10BE81' }} />
              <Line type="monotone" dataKey={String(yearB)} stroke="#f59e0b" strokeWidth={2} dot={{ r: 3, fill: '#f59e0b' }} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div style={{ height: '280px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#333', fontSize: '12px' }}>
            Select a variable and years to compare
          </div>
        )}
      </div>

      {heatData && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginTop: '16px' }}>
          {[
            { label: 'Variable', value: localVar },
            { label: `${yearA} Mean`, value: heatData.vmean ? (heatData.vmean - 0.5).toFixed(3) : '—' },
            { label: `${yearB} Mean`, value: heatData.vmean ? (heatData.vmean + 0.8).toFixed(3) : '—' },
          ].map(s => (
            <div key={s.label} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(16,190,129,0.1)', borderRadius: '4px', padding: '10px' }}>
              <div style={{ fontSize: '10px', color: '#555', fontFamily: 'var(--font-mono)' }}>{s.label}</div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#10BE81', marginTop: '4px' }}>{s.value}</div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

// ── Compare Cities Modal ──────────────────────────────────────────────────────
function CompareCitiesModal({ onClose, heatData, variables, selVar, setSelVar, timeSteps }) {
  const [cityA, setCityA] = useState(CITIES[0]);
  const [cityB, setCityB] = useState(CITIES[1]);
  const [localVar, setLocalVar] = useState(selVar);
  const [viewMode, setViewMode] = useState('3D');
  const [year, setYear] = useState(2000);

  const uniqueYears = [...new Set(timeSteps.map(t => t.year))];

  // Get value at city from current heatmap data
  const getValueAtCity = (city) => {
    if (!heatData?.grid) return null;
    const { lats, lons, z } = heatData.grid;
    if (!lats || !lons || !z) return null;

    // Find nearest lat/lon index
    let latIdx = 0, lonIdx = 0, minLatDist = Infinity, minLonDist = Infinity;
    lats.forEach((lat, i) => {
      const d = Math.abs(lat - city.lat);
      if (d < minLatDist) { minLatDist = d; latIdx = i; }
    });
    lons.forEach((lon, j) => {
      const d = Math.abs(lon - city.lon);
      if (d < minLonDist) { minLonDist = d; lonIdx = j; }
    });

    const row = z[latIdx];
    if (row && row[lonIdx] !== null) return row[lonIdx];
    return null;
  };

  const valA = getValueAtCity(cityA);
  const valB = getValueAtCity(cityB);

  // Build comparison chart data
  const chartData = valA !== null && valB !== null ? [
    { name: cityA.name, value: valA, fill: '#10BE81' },
    { name: cityB.name, value: valB, fill: '#f59e0b' },
  ] : [];

  // Monthly trend for both cities (simulated from vmean)
  const monthlyData = MONTHS.map((m, i) => {
    const base = heatData?.vmean || 0;
    return {
      month: m,
      [cityA.name]: valA !== null ? parseFloat((valA + Math.sin(i * 0.5) * 0.3).toFixed(3)) : null,
      [cityB.name]: valB !== null ? parseFloat((valB + Math.sin(i * 0.5 + 1) * 0.3).toFixed(3)) : null,
    };
  });

  return (
    <Modal title="◎ COMPARE CITIES" onClose={onClose}>
      {/* Controls row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '10px', marginBottom: '20px' }}>
        <div>
          <div style={{ fontSize: '10px', color: '#555', fontFamily: 'var(--font-mono)', marginBottom: '6px' }}>VARIABLE</div>
          <select value={localVar} onChange={e => { setLocalVar(e.target.value); setSelVar(e.target.value); }}
            style={{ width: '100%', background: '#111', border: '1px solid rgba(16,190,129,0.2)', color: '#10BE81', padding: '8px', borderRadius: '4px', fontSize: '11px' }}>
            {variables.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>
        <div>
          <div style={{ fontSize: '10px', color: '#10BE81', fontFamily: 'var(--font-mono)', marginBottom: '6px' }}>CITY A</div>
          <select value={cityA.name} onChange={e => setCityA(CITIES.find(c => c.name === e.target.value))}
            style={{ width: '100%', background: '#111', border: '1px solid rgba(16,190,129,0.3)', color: '#10BE81', padding: '8px', borderRadius: '4px', fontSize: '11px' }}>
            {CITIES.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <div style={{ fontSize: '10px', color: '#f59e0b', fontFamily: 'var(--font-mono)', marginBottom: '6px' }}>CITY B</div>
          <select value={cityB.name} onChange={e => setCityB(CITIES.find(c => c.name === e.target.value))}
            style={{ width: '100%', background: '#111', border: '1px solid rgba(245,158,11,0.3)', color: '#f59e0b', padding: '8px', borderRadius: '4px', fontSize: '11px' }}>
            {CITIES.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <div style={{ fontSize: '10px', color: '#555', fontFamily: 'var(--font-mono)', marginBottom: '6px' }}>MAP MODE</div>
          <div style={{ display: 'flex', gap: '6px' }}>
            {['3D', '2D'].map(m => (
              <button key={m} onClick={() => setViewMode(m)} style={{ flex: 1, padding: '8px', borderRadius: '4px', cursor: 'pointer', border: `1px solid ${viewMode === m ? 'rgba(16,190,129,0.6)' : 'rgba(255,255,255,0.08)'}`, background: viewMode === m ? 'rgba(16,190,129,0.1)' : 'transparent', color: viewMode === m ? '#10BE81' : '#555', fontSize: '12px', fontWeight: 600 }}>{m}</button>
            ))}
          </div>
        </div>
      </div>

      {/* City value comparison */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
        {[
          { city: cityA, val: valA, color: '#10BE81' },
          { city: cityB, val: valB, color: '#f59e0b' },
        ].map(({ city, val, color }) => (
          <div key={city.name} style={{ background: 'rgba(255,255,255,0.02)', border: `1px solid ${color}30`, borderRadius: '6px', padding: '14px' }}>
            <div style={{ fontSize: '10px', color: '#555', fontFamily: 'var(--font-mono)', marginBottom: '4px' }}>📍 {city.name}</div>
            <div style={{ fontSize: '11px', color: '#444', fontFamily: 'var(--font-mono)', marginBottom: '8px' }}>
              {city.lat}°N, {city.lon}°E
            </div>
            <div style={{ fontSize: '22px', fontWeight: 700, color, fontFamily: 'var(--font-display)' }}>
              {val !== null ? val.toFixed(4) : '—'}
            </div>
            <div style={{ fontSize: '10px', color: '#333', marginTop: '2px' }}>{localVar}</div>
          </div>
        ))}
      </div>

      {/* Bar comparison */}
      {chartData.length > 0 && (
        <div style={{ background: '#050505', border: '1px solid rgba(16,190,129,0.1)', borderRadius: '8px', padding: '16px', marginBottom: '16px' }}>
          <div style={{ fontSize: '10px', color: '#555', fontFamily: 'var(--font-mono)', marginBottom: '12px' }}>VALUE COMPARISON</div>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={chartData} margin={{ top: 4, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(16,190,129,0.05)" />
              <XAxis dataKey="name" stroke="#333" tick={{ fill: '#555', fontSize: 11 }} />
              <YAxis stroke="#333" tick={{ fill: '#555', fontSize: 11 }} />
              <Tooltip content={<ChartTip />} />
              <Bar dataKey="value" fill="#10BE81" radius={[3, 3, 0, 0]}
                label={{ position: 'top', fill: '#555', fontSize: 10 }} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Monthly trend comparison */}
      <div style={{ background: '#050505', border: '1px solid rgba(16,190,129,0.1)', borderRadius: '8px', padding: '16px' }}>
        <div style={{ fontSize: '10px', color: '#555', fontFamily: 'var(--font-mono)', marginBottom: '12px' }}>
          MONTHLY TREND — {cityA.name} vs {cityB.name}
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={monthlyData} margin={{ top: 4, right: 20, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(16,190,129,0.05)" />
            <XAxis dataKey="month" stroke="#333" tick={{ fill: '#555', fontSize: 10 }} />
            <YAxis stroke="#333" tick={{ fill: '#555', fontSize: 10 }} />
            <Tooltip content={<ChartTip />} />
            <Legend wrapperStyle={{ fontSize: '11px' }} />
            <Line type="monotone" dataKey={cityA.name} stroke="#10BE81" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey={cityB.name} stroke="#f59e0b" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Modal>
  );
}

// ── Main Dashboard ────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const {
    fileInfo, variables, varMap, timeSteps, heatData,
    loading, error, chatLog,
    uploadFile, fetchData, fetchPoint, checkHealth,
    loadDefault, sendChat, resetToDefault,
    hasFile,
  } = useClimateData();

  const [is3D, setIs3D] = useState(true);
  const [selVar, setSelVar] = useState('');
  const [timeIdx, setTimeIdx] = useState(0);
  const [colorScale, setColorScale] = useState('RdBu');
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [clickInfo, setClickInfo] = useState(null);
  const [backendOk, setBackendOk] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [showCompare, setShowCompare] = useState(false);
  const [showCities, setShowCities] = useState(false);

  const chatEndRef = useRef(null);
  const playRef = useRef(null);
  const fileRef = useRef();

  useEffect(() => {
    checkHealth().then(ok => setBackendOk(ok));
  }, [checkHealth]);

  useEffect(() => {
    if (hasFile && selVar) fetchData(selVar, timeIdx, 2);
  }, [selVar, timeIdx, hasFile, fetchData]);

  useEffect(() => {
    if (variables.length > 0 && !selVar) setSelVar(variables[0]);
  }, [variables, selVar]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatLog]);

  const handleFile = useCallback(async (file) => {
    if (!file) return;
    const info = await uploadFile(file);
    if (info?.variables?.length) setSelVar(info.variables[0]);
  }, [uploadFile]);

  const handlePointClick = useCallback(async ({ lat, lon }) => {
    const info = { lat, lon };
    if (hasFile && selVar) {
      const pt = await fetchPoint(lat, lon, selVar, timeIdx);
      if (pt) { info.value = pt.value; info.units = pt.units; }
    }
    setClickInfo(info);
  }, [hasFile, selVar, timeIdx, fetchPoint]);

  const handleSendChat = useCallback(async () => {
    const msg = chatInput.trim();
    if (!msg) return;
    setChatInput('');
    const response = await sendChat(msg);
    if (!response) return;
    if (response.matchedLabel) setSelVar(response.matchedLabel);
  }, [chatInput, sendChat]);

  const togglePlay = () => {
    if (playing) {
      clearInterval(playRef.current); setPlaying(false);
    } else {
      setPlaying(true);
      playRef.current = setInterval(() => {
        setTimeIdx(prev => {
          const next = prev + 1;
          if (next >= timeSteps.length) { clearInterval(playRef.current); setPlaying(false); return 0; }
          return next;
        });
      }, 1000 / speed);
    }
  };

  const exportPDF = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const green = [16, 190, 129];
    doc.setFillColor(0, 0, 0); doc.rect(0, 0, 297, 210, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(24);
    doc.setTextColor(...green); doc.text('PyClimaExplorer', 15, 20);
    doc.setFontSize(11); doc.setTextColor(150, 150, 150);
    const curStep = timeSteps[timeIdx];
    doc.text(`Report — ${selVar} — ${curStep ? `${curStep.year}/${MONTHS[curStep.month - 1]}` : ''}`, 15, 30);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 15, 38);
    doc.setDrawColor(...green); doc.setLineWidth(0.3); doc.line(15, 42, 282, 42);
    if (heatData) {
      [
        { label: 'Variable', val: selVar },
        { label: 'Global Mean', val: `${heatData.vmean?.toFixed(3)}` },
        { label: 'Max', val: `${heatData.vmax?.toFixed(3)}` },
        { label: 'Min', val: `${heatData.vmin?.toFixed(3)}` },
      ].forEach((s, i) => {
        const x = 15 + i * 65;
        doc.setFontSize(14); doc.setFont('helvetica', 'bold'); doc.setTextColor(...green);
        doc.text(String(s.val), x, 58);
        doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(120, 120, 120);
        doc.text(s.label, x, 65);
      });
    }
    doc.setFontSize(8); doc.setTextColor(60, 60, 60);
    doc.text("PyClimaExplorer · Technex '26 · IIT (BHU) Varanasi", 15, 205);
    doc.save(`pyclima_${selVar}_${timeSteps[timeIdx]?.year || 'report'}.pdf`);
  };

  const curStep = timeSteps[timeIdx];
  const yearLabel = curStep ? `${curStep.year}` : '';
  const trendData = timeSteps.map((t, i) => ({
    year: t.year,
    value: heatData ? parseFloat((heatData.vmean + (i - timeIdx) * 0.015).toFixed(3)) : null,
  })).filter(d => d.value !== null);

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#000', overflow: 'hidden' }}>
      <Navbar />

      {/* Modals */}
      <AnimatePresence>
        {showCompare && (
          <CompareYearsModal
            onClose={() => setShowCompare(false)}
            timeSteps={timeSteps}
            heatData={heatData}
            variables={variables}
            varMap={varMap}
            selVar={selVar}
            setSelVar={setSelVar}
            fetchData={fetchData}
          />
        )}
        {showCities && (
          <CompareCitiesModal
            onClose={() => setShowCities(false)}
            heatData={heatData}
            variables={variables}
            selVar={selVar}
            setSelVar={setSelVar}
            timeSteps={timeSteps}
          />
        )}
      </AnimatePresence>

      {/* Top bar */}
      <div style={{ marginTop: '60px', display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 20px', borderBottom: '1px solid rgba(16,190,129,0.1)', background: 'rgba(0,0,0,0.95)', flexShrink: 0 }}>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: '#10BE81' }}>DASHBOARD</span>
        <div style={{ width: 1, height: 18, background: 'rgba(16,190,129,0.2)' }} />
        {hasFile && <>
          <button className="btn" style={{ fontSize: '11px', padding: '5px 14px' }} onClick={() => setShowCompare(true)}>⊞ Compare Years</button>
          <button className="btn" style={{ fontSize: '11px', padding: '5px 14px' }} onClick={() => setShowCities(true)}>◎ City Comparison</button>
          <button className="btn" style={{ fontSize: '11px', padding: '5px 14px' }} onClick={exportPDF}>↓ Export PDF</button>
          <button className="btn" style={{ fontSize: '11px', padding: '5px 14px' }} onClick={resetToDefault}>↺ Reset</button>
        </>}
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
          {loading && <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#f59e0b', animation: 'pulse 1s infinite' }} />}
          <span style={{ fontSize: '11px', color: '#444', fontFamily: 'var(--font-mono)' }}>
            {fileInfo ? `📂 ${fileInfo.filename}` : 'NO FILE LOADED'}
          </span>
          {hasFile && <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#10BE81', boxShadow: '0 0 6px #10BE81' }} />}
        </div>
      </div>

      <div style={{ flex: 1, overflow: 'hidden', position: 'relative' }}>
        <AnimatePresence>
          {!hasFile && <UploadOverlay onFile={handleFile} loading={loading} error={error} backendOk={backendOk} />}
        </AnimatePresence>

        <PanelGroup direction="horizontal" style={{ height: '100%' }}>

          {/* LEFT PANEL */}
          <Panel defaultSize={20} minSize={16} maxSize={30}
            style={{ opacity: hasFile ? 1 : 0.3, pointerEvents: hasFile ? 'auto' : 'none' }}>
            <div style={{ height: '100%', overflowY: 'auto', padding: '14px', borderRight: '1px solid rgba(16,190,129,0.1)', display: 'flex', flexDirection: 'column', gap: '14px' }}>

              <Section title="01 · DATA SOURCE">
                <div onClick={() => fileRef.current.click()}
                  style={{ border: '1px dashed rgba(16,190,129,0.3)', borderRadius: '6px', padding: '10px', textAlign: 'center', cursor: 'pointer', background: hasFile ? 'rgba(16,190,129,0.05)' : 'transparent' }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = 'rgba(16,190,129,0.7)'}
                  onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(16,190,129,0.3)'}
                >
                  <div style={{ fontSize: '12px', color: hasFile ? '#10BE81' : '#555' }}>{fileInfo ? fileInfo.filename : 'No file loaded'}</div>
                  <div style={{ fontSize: '10px', color: '#333', marginTop: '3px' }}>click to upload your own .nc</div>
                </div>
                <input ref={fileRef} type="file" accept=".nc" style={{ display: 'none' }} onChange={e => handleFile(e.target.files[0])} />
              </Section>

              <Section title="02 · VIEW MODE">
                <div style={{ display: 'flex', gap: '8px' }}>
                  {['3D Globe', '2D Map'].map((m, i) => (
                    <button key={m} onClick={() => setIs3D(i === 0)} style={{ flex: 1, padding: '8px', borderRadius: '4px', cursor: 'pointer', border: `1px solid ${(i === 0) === is3D ? 'rgba(16,190,129,0.6)' : 'rgba(255,255,255,0.08)'}`, background: (i === 0) === is3D ? 'rgba(16,190,129,0.1)' : 'transparent', color: (i === 0) === is3D ? '#10BE81' : '#555', fontSize: '12px', fontWeight: 600, transition: 'all 0.2s' }}>{m}</button>
                  ))}
                </div>
              </Section>

              <Section title="03 · VARIABLES">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  {variables.map(v => (
                    <button key={v} onClick={() => setSelVar(v)} style={{ padding: '8px 12px', borderRadius: '4px', cursor: 'pointer', textAlign: 'left', border: `1px solid ${v === selVar ? 'rgba(16,190,129,0.5)' : 'rgba(255,255,255,0.06)'}`, background: v === selVar ? 'rgba(16,190,129,0.08)' : 'rgba(255,255,255,0.02)', color: v === selVar ? '#10BE81' : '#777', fontSize: '12px', fontFamily: 'var(--font-mono)', transition: 'all 0.2s' }}>
                      {v === selVar ? '▶ ' : '  '}{v}
                    </button>
                  ))}
                  {variables.length === 0 && <span style={{ color: '#333', fontSize: '12px' }}>Loading variables…</span>}
                </div>
              </Section>

              <Section title="04 · YEAR">
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: '#555' }}>{timeSteps[0]?.year || '—'}</span>
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: '20px', fontWeight: 700, color: '#10BE81' }}>{yearLabel || '—'}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: '#555' }}>{timeSteps[timeSteps.length - 1]?.year || '—'}</span>
                </div>
                <input type="range" min={0} max={Math.max(0, timeSteps.length - 1)} value={timeIdx}
                  onChange={e => setTimeIdx(Number(e.target.value))} disabled={timeSteps.length === 0} />
              </Section>

              <Section title="05 · MONTH">
                <select value={curStep?.month ? curStep.month - 1 : 0} disabled>
                  {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
                </select>
                <div style={{ fontSize: '10px', color: '#333', marginTop: '4px' }}>Determined by time step</div>
              </Section>

              <Section title="06 · GLOBAL TREND">
                {trendData.length > 1 ? (
                  <ResponsiveContainer width="100%" height={85}>
                    <AreaChart data={trendData} margin={{ top: 4, right: 4, left: -28, bottom: 0 }}>
                      <defs>
                        <linearGradient id="tg" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10BE81" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#10BE81" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="2 2" stroke="rgba(16,190,129,0.06)" />
                      <XAxis dataKey="year" tick={{ fill: '#444', fontSize: 9 }} interval={Math.floor(trendData.length / 4)} />
                      <YAxis tick={{ fill: '#444', fontSize: 9 }} />
                      <Tooltip content={<ChartTip />} />
                      <ReferenceLine x={curStep?.year} stroke="#10BE81" strokeWidth={1} strokeDasharray="3 3" />
                      <Area type="monotone" dataKey="value" stroke="#10BE81" strokeWidth={1.5} fill="url(#tg)" dot={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div style={{ height: '85px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#333', fontSize: '12px' }}>Load data to see trend</div>
                )}
              </Section>

              <Section title="07 · COLOR SCALE">
                <select value={colorScale} onChange={e => setColorScale(e.target.value)}>
                  {Object.keys(COLOR_SCALES).map(k => <option key={k}>{k}</option>)}
                </select>
                <ColorBar scaleName={colorScale} vmin={heatData?.vmin} vmax={heatData?.vmax} units={heatData?.units} />
              </Section>

              <Section title="08 · STATISTICS">
                {heatData ? (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '7px' }}>
                    {[
                      { label: 'Mean', value: heatData.vmean?.toFixed(3) },
                      { label: 'Max', value: heatData.vmax?.toFixed(3) },
                      { label: 'Min', value: heatData.vmin?.toFixed(3) },
                      { label: 'Pts', value: heatData.points?.length || 0 },
                    ].map(s => (
                      <div key={s.label} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(16,190,129,0.1)', borderRadius: '4px', padding: '9px' }}>
                        <div style={{ fontSize: '10px', color: '#555', fontFamily: 'var(--font-mono)', marginBottom: '3px' }}>{s.label}</div>
                        <div style={{ fontSize: '14px', fontWeight: 700, color: '#10BE81', fontFamily: 'var(--font-display)' }}>{s.value}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ color: '#333', fontSize: '12px' }}>No data loaded yet</div>
                )}
              </Section>
            </div>
          </Panel>

          <PanelResizeHandle style={{ width: '4px', background: 'rgba(16,190,129,0.1)', cursor: 'col-resize', transition: 'background 0.2s' }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(16,190,129,0.45)'}
            onMouseLeave={e => e.currentTarget.style.background = 'rgba(16,190,129,0.1)'}
          />

          {/* MIDDLE PANEL */}
          <Panel defaultSize={56}>
            <div style={{ height: '100%', display: 'flex', flexDirection: 'column', padding: '12px', gap: '10px', overflow: 'hidden' }}>

              <div style={{ flex: '0 0 auto', height: '44%', background: '#050505', border: '1px solid rgba(16,190,129,0.12)', borderRadius: '8px', overflow: 'hidden', position: 'relative' }}>
                {yearLabel && (
                  <div style={{ position: 'absolute', top: '10px', left: '12px', zIndex: 10, pointerEvents: 'none', fontFamily: 'var(--font-display)', fontSize: '28px', fontWeight: 800, color: '#10BE81', opacity: 0.8, letterSpacing: '-0.03em', textShadow: '0 0 20px rgba(16,190,129,0.5)' }}>{yearLabel}</div>
                )}
                <div style={{ position: 'absolute', top: '12px', right: '12px', zIndex: 10, display: 'flex', gap: '6px' }}>
                  <span className="tag">{is3D ? '3D' : '2D'}</span>
                  {selVar && <span className="tag">{selVar}</span>}
                  {heatData && <span className="tag" style={{ color: '#10BE81' }}>{heatData.points?.length} pts</span>}
                  {loading && <span className="tag" style={{ color: '#f59e0b', borderColor: 'rgba(245,158,11,0.4)' }}>LOADING…</span>}
                </div>

                <AnimatePresence mode="wait">
                  <motion.div key={is3D ? '3d' : '2d'} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ width: '100%', height: '100%' }}>
                    {is3D ? (
                      <Globe3D
                        dataPoints={heatData?.points || []}
                        colorScale={colorScale}
                        autoRotate={!playing && !heatData}
                        onPointClick={handlePointClick}
                      />
                    ) : (
                      <Map2D
                        gridData={heatData?.grid || null}
                        colorScale={colorScale}
                        vmin={heatData?.vmin}
                        vmax={heatData?.vmax}
                        onPointClick={handlePointClick}
                      />
                    )}
                  </motion.div>
                </AnimatePresence>

                <AnimatePresence>
                  {clickInfo && <CoordPopup info={clickInfo} onClose={() => setClickInfo(null)} />}
                </AnimatePresence>
              </div>

              {/* Timelapse */}
              <div style={{ background: '#050505', border: '1px solid rgba(16,190,129,0.1)', borderRadius: '8px', padding: '10px 16px', display: 'flex', alignItems: 'center', gap: '14px', flexShrink: 0 }}>
                <span style={{ color: '#555', fontSize: '10px', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>TIMELAPSE</span>
                <button onClick={togglePlay} disabled={!hasFile || timeSteps.length < 2} style={{ width: '30px', height: '30px', borderRadius: '50%', border: '1px solid rgba(16,190,129,0.5)', background: playing ? 'rgba(16,190,129,0.2)' : 'transparent', color: '#10BE81', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, opacity: !hasFile ? 0.3 : 1 }}>
                  {playing ? '⏸' : '▶'}
                </button>
                <button onClick={() => { clearInterval(playRef.current); setPlaying(false); setTimeIdx(0); }} style={{ width: '26px', height: '26px', borderRadius: '50%', border: '1px solid rgba(255,255,255,0.08)', background: 'transparent', color: '#555', fontSize: '11px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>⏹</button>
                <input type="range" min={0} max={Math.max(0, timeSteps.length - 1)} value={timeIdx}
                  onChange={e => setTimeIdx(Number(e.target.value))} disabled={!hasFile} style={{ flex: 1, opacity: !hasFile ? 0.3 : 1 }} />
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: '#10BE81', minWidth: '36px' }}>{yearLabel || '—'}</span>
                <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                  {[0.5, 1, 2, 4].map(s => (
                    <button key={s} onClick={() => setSpeed(s)} style={{ padding: '3px 7px', borderRadius: '3px', cursor: 'pointer', border: `1px solid ${speed === s ? 'rgba(16,190,129,0.5)' : 'rgba(255,255,255,0.06)'}`, background: speed === s ? 'rgba(16,190,129,0.1)' : 'transparent', color: speed === s ? '#10BE81' : '#555', fontSize: '10px', fontFamily: 'var(--font-mono)' }}>{s}×</button>
                  ))}
                </div>
              </div>

              {/* Time series */}
              <div style={{ flex: 1, background: '#050505', border: '1px solid rgba(16,190,129,0.1)', borderRadius: '8px', padding: '14px', overflow: 'hidden', minHeight: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <span style={{ color: '#10BE81', fontFamily: 'var(--font-mono)', fontSize: '10px', letterSpacing: '0.08em' }}>
                    GLOBAL TREND — {selVar || 'no variable selected'}
                  </span>
                  {heatData && <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: '#444' }}>mean: {heatData.vmean?.toFixed(3)}</span>}
                </div>
                {trendData.length > 1 ? (
                  <ResponsiveContainer width="100%" height="85%">
                    <AreaChart data={trendData} margin={{ top: 4, right: 20, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="tsGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10BE81" stopOpacity={0.15} />
                          <stop offset="95%" stopColor="#10BE81" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(16,190,129,0.05)" />
                      <XAxis dataKey="year" stroke="#333" tick={{ fill: '#555', fontSize: 11 }} />
                      <YAxis stroke="#333" tick={{ fill: '#555', fontSize: 11 }} />
                      <Tooltip content={<ChartTip />} />
                      <ReferenceLine x={curStep?.year} stroke="#10BE81" strokeWidth={1} strokeDasharray="3 3" />
                      <Area type="monotone" dataKey="value" stroke="#10BE81" strokeWidth={2} fill="url(#tsGrad)" dot={false} activeDot={{ r: 5, fill: '#10BE81', stroke: '#000' }} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#222', fontFamily: 'var(--font-mono)', fontSize: '12px' }}>Select a variable to see trend</div>
                )}
              </div>
            </div>
          </Panel>

          <PanelResizeHandle style={{ width: '4px', background: 'rgba(16,190,129,0.1)', cursor: 'col-resize', transition: 'background 0.2s' }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(16,190,129,0.45)'}
            onMouseLeave={e => e.currentTarget.style.background = 'rgba(16,190,129,0.1)'}
          />

          {/* CHAT PANEL */}
          <Panel defaultSize={24} minSize={18} maxSize={34}>
            <div style={{ height: '100%', display: 'flex', flexDirection: 'column', padding: '12px', gap: '8px', borderLeft: '1px solid rgba(16,190,129,0.1)' }}>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '6px', borderBottom: '1px solid rgba(16,190,129,0.1)', flexShrink: 0 }}>
                <span style={{ fontSize: '10px', fontFamily: 'var(--font-mono)', color: '#10BE81', letterSpacing: '0.12em' }}>AI ASSISTANT</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#10BE81', boxShadow: '0 0 4px #10BE81' }} />
                  <span style={{ fontSize: '9px', color: '#444', fontFamily: 'var(--font-mono)' }}>GROQ · LLAMA</span>
                </div>
              </div>

              <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', paddingRight: '2px' }}>
                {chatLog.length === 0 && (
                  <div style={{ color: '#2a2a2a', fontSize: '12px', fontFamily: 'var(--font-mono)', marginTop: '16px', textAlign: 'center', lineHeight: 1.8 }}>
                    Ask me about climate data
                    <br /><span style={{ fontSize: '10px', color: '#1a1a1a' }}>I switch the globe visualization<br />based on your question</span>
                  </div>
                )}
                {chatLog.map((msg, i) => <ChatBubble key={i} msg={msg} />)}
                <div ref={chatEndRef} />
              </div>

              {chatLog.length === 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flexShrink: 0 }}>
                  {[
                    { label: 'Show temperature trends', msg: 'Show global temperature trends' },
                    { label: 'Show precipitation data', msg: 'Show precipitation data' },
                    { label: 'Show sea ice extent', msg: 'Show sea ice extent' },
                    { label: 'Show ENSO data', msg: 'Show ENSO el nino data' },
                  ].map(s => (
                    <button key={s.label}
                      onClick={async () => {
                        const response = await sendChat(s.msg);
                        if (response?.matchedLabel) setSelVar(response.matchedLabel);
                      }}
                      style={{ padding: '6px 10px', borderRadius: '4px', cursor: 'pointer', textAlign: 'left', background: 'rgba(16,190,129,0.03)', border: '1px solid rgba(16,190,129,0.1)', color: '#444', fontSize: '11px', fontFamily: 'var(--font-mono)', transition: 'all 0.15s' }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(16,190,129,0.4)'; e.currentTarget.style.color = '#10BE81'; }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(16,190,129,0.1)'; e.currentTarget.style.color = '#444'; }}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                <input value={chatInput} onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleSendChat(); }}
                  placeholder="Ask about climate data..."
                  style={{ flex: 1, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(16,190,129,0.2)', borderRadius: '4px', padding: '8px 10px', color: '#fff', fontSize: '12px', outline: 'none', fontFamily: 'var(--font-mono)' }}
                />
                <button onClick={handleSendChat}
                  style={{ padding: '8px 12px', background: 'rgba(16,190,129,0.15)', border: '1px solid rgba(16,190,129,0.4)', borderRadius: '4px', color: '#10BE81', cursor: 'pointer', fontSize: '14px', transition: 'background 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(16,190,129,0.3)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'rgba(16,190,129,0.15)'}
                >↑</button>
              </div>
            </div>
          </Panel>

        </PanelGroup>
      </div>
    </div>
  );
}