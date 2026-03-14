import React, { useEffect, useRef, useCallback } from 'react';
import { normToColor } from '../utils/colorScale';

export default function Map2D({ gridData = null, colorScale = 'RdBu', onPointClick, vmin, vmax }) {
  const canvasRef = useRef(null);
  const bordersRef = useRef(null);
  const animFrameRef = useRef(null);

  const project = useCallback((lon, lat, w, h) => ({
    x: ((lon + 180) / 360) * w,
    y: ((90 - lat) / 180) * h,
  }), []);

  const unproject = useCallback((x, y, w, h) => ({
    lon: (x / w) * 360 - 180,
    lat: 90 - (y / h) * 180,
  }), []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = '#040d18';
    ctx.fillRect(0, 0, w, h);

    // Grid lines
    ctx.strokeStyle = 'rgba(16,190,129,0.07)';
    ctx.lineWidth = 0.5;
    for (let lat = -80; lat <= 80; lat += 20) {
      const { y } = project(0, lat, w, h);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    for (let lon = -180; lon <= 180; lon += 30) {
      const { x } = project(lon, 0, w, h);
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }

    // Heatmap
    if (gridData && gridData.lats && gridData.lons && gridData.z) {
      const { lats, lons, z } = gridData;

      // Collect all valid values to compute local min/max for proper color range
      const allVals = [];
      for (let i = 0; i < lats.length; i++) {
        if (!Array.isArray(z[i])) continue;
        for (let j = 0; j < lons.length; j++) {
          const v = z[i][j];
          if (v !== null && v !== undefined && !isNaN(v)) allVals.push(v);
        }
      }

      if (allVals.length > 0) {
        allVals.sort((a, b) => a - b);

        // Percentile clipping for best color contrast
        const localMin = allVals[Math.floor(allVals.length * 0.01)];
        const localMax = allVals[Math.floor(allVals.length * 0.99)];
        const range = localMax - localMin || 1;

        const dlat = lats.length > 1 ? Math.abs(lats[1] - lats[0]) : 2;
        const dlon = lons.length > 1 ? Math.abs(lons[1] - lons[0]) : 2;

        for (let i = 0; i < lats.length; i++) {
          if (!Array.isArray(z[i])) continue;
          for (let j = 0; j < lons.length; j++) {
            const val = z[i][j];
            if (val === null || val === undefined || isNaN(val)) continue;

            const norm = Math.max(0, Math.min(1, (val - localMin) / range));
            const color = normToColor(norm, colorScale);

            const p1 = project(lons[j] - dlon / 2, lats[i] + dlat / 2, w, h);
            const p2 = project(lons[j] + dlon / 2, lats[i] - dlat / 2, w, h);
            const pw = Math.max(1, Math.ceil(p2.x - p1.x));
            const ph = Math.max(1, Math.ceil(p2.y - p1.y));

            ctx.globalAlpha = 0.82;
            ctx.fillStyle = color;
            ctx.fillRect(Math.floor(p1.x), Math.floor(p1.y), pw, ph);
          }
        }
        ctx.globalAlpha = 1;
      }
    }

    // Country borders — antimeridian fix
    if (bordersRef.current) {
      ctx.strokeStyle = gridData ? 'rgba(255,255,255,0.6)' : 'rgba(16,190,129,0.6)';
      ctx.lineWidth = 0.8;

      bordersRef.current.forEach(ring => {
        if (ring.length < 2) return;
        ctx.beginPath();
        let penDown = false;
        let prevLon = null;

        ring.forEach(([lon, lat]) => {
          // Break line when crossing antimeridian (lon jump > 180)
          if (prevLon !== null && Math.abs(lon - prevLon) > 180) {
            penDown = false;
          }
          prevLon = lon;
          const { x, y } = project(lon, lat, w, h);
          if (!penDown) {
            ctx.moveTo(x, y);
            penDown = true;
          } else {
            ctx.lineTo(x, y);
          }
        });
        ctx.stroke();
      });
    }

    // Equator & Prime meridian
    ctx.strokeStyle = 'rgba(16,190,129,0.2)';
    ctx.lineWidth = 0.8;
    ctx.setLineDash([4, 4]);
    const eq = project(0, 0, w, h);
    ctx.beginPath(); ctx.moveTo(0, eq.y); ctx.lineTo(w, eq.y); ctx.stroke();
    const pm = project(0, 0, w, h);
    ctx.beginPath(); ctx.moveTo(pm.x, 0); ctx.lineTo(pm.x, h); ctx.stroke();
    ctx.setLineDash([]);

    // Axis labels
    ctx.fillStyle = 'rgba(16,190,129,0.35)';
    ctx.font = '9px monospace';
    [-60, -30, 0, 30, 60].forEach(lat => {
      const { y } = project(0, lat, w, h);
      ctx.fillText(`${lat}°`, 4, y - 2);
    });
    [-120, -60, 0, 60, 120].forEach(lon => {
      const { x } = project(lon, 0, w, h);
      ctx.fillText(`${lon}°`, x + 2, h - 4);
    });

  }, [gridData, colorScale, vmin, vmax, project]);

  useEffect(() => {
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')
      .then(r => r.json())
      .then(topo => { bordersRef.current = extractRings(topo); draw(); })
      .catch(() => draw());
  }, []); // eslint-disable-line

  useEffect(() => {
    cancelAnimationFrame(animFrameRef.current);
    animFrameRef.current = requestAnimationFrame(draw);
  }, [draw]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const obs = new ResizeObserver(() => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
      draw();
    });
    obs.observe(canvas);
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    return () => obs.disconnect();
  }, [draw]);

  const handleClick = useCallback((e) => {
    if (!onPointClick) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    const { lon, lat } = unproject(x, y, canvas.width, canvas.height);
    onPointClick({ lat: parseFloat(lat.toFixed(4)), lon: parseFloat(lon.toFixed(4)) });
  }, [onPointClick, unproject]);

  return (
    <canvas ref={canvasRef} onClick={handleClick}
      style={{ width: '100%', height: '100%', display: 'block', cursor: 'crosshair' }} />
  );
}

function extractRings(topo) {
  const name = Object.keys(topo.objects)[0];
  const obj = topo.objects[name];
  const scale = topo.transform?.scale || [1, 1];
  const transl = topo.transform?.translate || [0, 0];

  const decodeArc = arc => {
    let x = 0, y = 0;
    return arc.map(([dx, dy]) => {
      x += dx; y += dy;
      return [x * scale[0] + transl[0], y * scale[1] + transl[1]];
    });
  };

  const stitchArcs = indices => {
    const ring = [];
    indices.forEach(i => {
      const arc = i < 0 ? [...topo.arcs[~i]].reverse() : topo.arcs[i];
      ring.push(...decodeArc(arc));
    });
    return ring;
  };

  const rings = [];
  (obj.geometries || []).forEach(geom => {
    if (geom.type === 'Polygon')
      geom.arcs.forEach(a => rings.push(stitchArcs(a)));
    else if (geom.type === 'MultiPolygon')
      geom.arcs.forEach(p => p.forEach(a => rings.push(stitchArcs(a))));
  });
  return rings;
}