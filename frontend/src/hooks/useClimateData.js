import { useState, useCallback, useRef } from 'react';

const API = 'http://localhost:8000';

// ── All available friendly variable names ─────────────────────────────────────
const FRIENDLY_VARS = [
  { label: 'Temperature Trend', key: 'tas_trends_mon' },
  { label: 'Annual Warming', key: 'tas_trends_ann' },
  { label: 'Global Avg Temp', key: 'tas_global_avg_mon' },
  { label: 'Precipitation', key: 'amo_pr_regression_mon' },
  { label: 'Sea Ice Extent', key: 'sic_nh_extent' },
];

// ── Keyword → label mapping for chatbot ──────────────────────────────────────
const KEYWORD_MAP = [
  { keywords: ['temperature', 'temp', 'warming', 'heat', 'trends'], label: 'Temperature Trend' },
  { keywords: ['annual', 'yearly'], label: 'Annual Warming' },
  { keywords: ['global avg', 'average', 'global average'], label: 'Global Avg Temp' },
  { keywords: ['precipitation', 'rain', 'rainfall', 'precip'], label: 'Precipitation' },
  { keywords: ['sea ice', 'arctic', 'ice', 'polar'], label: 'Sea Ice Extent' },
];
function findVariableFromText(text, variables) {
  const lower = text.toLowerCase();
  for (const entry of KEYWORD_MAP) {
    if (entry.keywords.some(k => lower.includes(k))) {
      const match = variables.find(v => v === entry.label);
      if (match) return match;
    }
  }
  return null;
}

export function useClimateData() {
  const [fileInfo, setFileInfo] = useState(null);
  const [variables, setVariables] = useState([]);
  const [varMap, setVarMap] = useState({});
  const [timeSteps, setTimeSteps] = useState([]);
  const [heatData, setHeatData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [chatLog, setChatLog] = useState([]);
  const abortRef = useRef(null);

  // keep a ref to variables so chatbot can always access latest list
  const variablesRef = useRef([]);
  variablesRef.current = variables;

  // ── Load default CESM dataset ───────────────────────────────────────────────
  const loadDefault = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/dataset-info`);
      const data = await res.json();
      if (data.error) return;

      const allVars = data.variables || [];

      // Match friendly names to what actually exists in dataset
      const matched = FRIENDLY_VARS.filter(f => allVars.includes(f.key));

      const map = {};
      matched.forEach(f => { map[f.label] = f.key; });

      const labels = matched.map(f => f.label);

      // Build time steps 1920-2018
      const steps = [];
      for (let i = 0; i < 1188; i++) {
        steps.push({ index: i, year: 1920 + Math.floor(i / 12), month: (i % 12) + 1 });
      }

      setVarMap(map);
      setVariables(labels);
      setTimeSteps(steps);
      setFileInfo({ filename: 'CESM1-LENS_011 (default)', source: 'default' });
    } catch (e) {
      console.warn('Could not load default dataset:', e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Upload researcher file ──────────────────────────────────────────────────
  const uploadFile = useCallback(async (file) => {
    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch(`${API}/upload-dataset`, { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Upload failed');

      const rawVars = data.variables || [];
      const map = {};
      rawVars.forEach(v => { map[v] = v; });

      const dimTime = data.dimensions?.time || 0;
      const steps = [];
      for (let i = 0; i < dimTime; i++) {
        steps.push({ index: i, year: 1900 + Math.floor(i / 12), month: (i % 12) + 1 });
      }

      setVarMap(map);
      setVariables(rawVars);
      setTimeSteps(steps);
      setFileInfo({ filename: data.filename, source: 'uploaded' });
      return data;
    } catch (e) {
      setError(e.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Fetch heatmap/map data ──────────────────────────────────────────────────
  const fetchData = useCallback(async (label, timeIndex, resolution = 2) => {
    if (!label) return;
    const variable = varMap[label] || label;

    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `${API}/variable-map?variable=${variable}`,
        { signal: abortRef.current.signal }
      );
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Data fetch failed');

      const lat = data.lat || [];
      const lon = data.lon || [];
      const values = data.values || [];

      // Collect all valid values
      const flat = [];
      for (let i = 0; i < values.length; i++) {
        if (!Array.isArray(values[i])) continue;
        for (let j = 0; j < values[i].length; j++) {
          const v = values[i][j];
          if (v !== null && v !== undefined && !isNaN(v)) flat.push(v);
        }
      }

      if (flat.length === 0) { setLoading(false); return null; }

      // Clip to 1st-99th percentile for much better color contrast
      flat.sort((a, b) => a - b);
      const vmin = flat[Math.floor(flat.length * 0.01)];
      const vmax = flat[Math.floor(flat.length * 0.99)];
      const vmean = flat.reduce((a, b) => a + b, 0) / flat.length;
      const range = vmax - vmin || 1;

      // Build points for 3D globe
      const step3d = Math.max(1, Math.floor((lat.length * lon.length) / 3000));
      const points = [];
      let count = 0;
      for (let i = 0; i < lat.length; i++) {
        if (!Array.isArray(values[i])) { count += lon.length; continue; }
        for (let j = 0; j < lon.length; j++) {
          if (count % step3d === 0) {
            const v = values[i][j];
            if (v !== null && v !== undefined && !isNaN(v)) {
              const norm = Math.max(0, Math.min(1, (v - vmin) / range));
              points.push({
                lat: Math.round(lat[i] * 100) / 100,
                lon: Math.round(lon[j] * 100) / 100,
                value: Math.round(v * 1000) / 1000,
                norm: Math.round(norm * 1000) / 1000,
              });
            }
          }
          count++;
        }
      }

      // Build grid for 2D map — pass raw values, Map2D normalizes itself
      const grid = {
        lats: lat,
        lons: lon,
        z: values.map(row =>
          Array.isArray(row)
            ? row.map(v => (v !== null && v !== undefined && !isNaN(v)) ? v : null)
            : []
        ),
      };

      const normalized = {
        variable,
        time_index: timeIndex,
        vmin: Math.round(vmin * 1000) / 1000,
        vmax: Math.round(vmax * 1000) / 1000,
        vmean: Math.round(vmean * 1000) / 1000,
        points,
        grid,
        units: '',
      };

      setHeatData(normalized);
      return normalized;
    } catch (e) {
      if (e.name !== 'AbortError') setError(e.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [varMap]);

  // ── Point lookup ────────────────────────────────────────────────────────────
  const fetchPoint = useCallback(async (lat, lon, label) => {
    try {
      const variable = varMap[label] || label;
      const res = await fetch(`${API}/variable-stats?variable=${variable}`);
      const data = await res.json();
      return { lat, lon, value: data.mean ? Math.round(data.mean * 10000) / 10000 : null, units: '' };
    } catch {
      return { lat, lon, value: null, units: '' };
    }
  }, [varMap]);

  // ── Chat — returns matched variable label so Dashboard can switch globe ─────
  const sendChat = useCallback(async (message) => {
    setChatLog(prev => [...prev, { role: 'user', text: message }]);
    try {
      const res = await fetch(`${API}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      const data = await res.json();
      const reply = data.reply || data.summary || 'Done.';

      // Find which variable label matches what user asked
      const matchedLabel = findVariableFromText(message, variablesRef.current);

      setChatLog(prev => [...prev, {
        role: 'ai',
        text: reply,
        action: data.action,
        matchedLabel,
      }]);

      // Return both API data AND matched label so Dashboard can switch variable
      return { ...data, matchedLabel };
    } catch {
      setChatLog(prev => [...prev, {
        role: 'ai',
        text: 'Could not reach backend. Is it running?',
      }]);
      return null;
    }
  }, []);

  // ── Reset to default ────────────────────────────────────────────────────────
  const resetToDefault = useCallback(async () => {
    await fetch(`${API}/reset-dataset`, { method: 'POST' });
    await loadDefault();
  }, [loadDefault]);

  // ── Health check ────────────────────────────────────────────────────────────
  const checkHealth = useCallback(async () => {
    try {
      const res = await fetch(`${API}/health`);
      if (res.ok) { loadDefault(); return true; }
      return false;
    } catch {
      return false;
    }
  }, [loadDefault]);

  return {
    fileInfo, variables, varMap, timeSteps, heatData,
    loading, error, chatLog,
    uploadFile, fetchData, fetchPoint, checkHealth,
    loadDefault, sendChat, resetToDefault,
    hasFile: !!fileInfo,
  };
}