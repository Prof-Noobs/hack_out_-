import React, { useEffect, useRef, useImperativeHandle, forwardRef, useCallback } from 'react';
import { normToColor, hexToThree } from '../utils/colorScale';

const Globe3D = forwardRef(function Globe3D(
  { dataPoints = [], autoRotate = true, colorScale = 'RdBu', onPointClick },
  ref
) {
  const mountRef  = useRef(null);
  const stateRef  = useRef({ autoRotate, scene: null, camera: null, renderer: null, dots: [] });

  useImperativeHandle(ref, () => ({
    stopRotation:  () => { stateRef.current.autoRotate = false; },
    startRotation: () => { stateRef.current.autoRotate = true; },
  }));

  // Helper: lat/lon → Vector3 on unit sphere
  const latLonToVec3 = (lat, lon, r = 1.012) => {
    const THREE = window.THREE;
    const phi   = (90 - lat)  * Math.PI / 180;
    const theta = (lon + 180) * Math.PI / 180;
    return new THREE.Vector3(
      -Math.sin(phi) * Math.cos(theta),
       Math.cos(phi),
       Math.sin(phi) * Math.sin(theta)
    ).multiplyScalar(r);
  };

  // ── Initial scene setup (runs once) ──────────────────────────────────────
  useEffect(() => {
    const THREE = window.THREE;
    if (!THREE || !mountRef.current) return;

    const w = mountRef.current.clientWidth  || 600;
    const h = mountRef.current.clientHeight || 600;

    const scene    = new THREE.Scene();
    const camera   = new THREE.PerspectiveCamera(45, w / h, 0.1, 1000);
    camera.position.z = 2.5;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setClearColor(0x000000, 0);
    mountRef.current.appendChild(renderer.domElement);

    // Ocean sphere
    const sphereGeo = new THREE.SphereGeometry(1, 64, 64);
    const texCanvas = document.createElement('canvas');
    texCanvas.width = 1024; texCanvas.height = 512;
    const ctx = texCanvas.getContext('2d');
    ctx.fillStyle = '#040d18';
    ctx.fillRect(0, 0, 1024, 512);
    ctx.strokeStyle = 'rgba(16,190,129,0.07)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 18; i++) { ctx.beginPath(); ctx.moveTo(0, i*512/18); ctx.lineTo(1024, i*512/18); ctx.stroke(); }
    for (let i = 0; i <= 36; i++) { ctx.beginPath(); ctx.moveTo(i*1024/36, 0); ctx.lineTo(i*1024/36, 512); ctx.stroke(); }
    const tex = new THREE.CanvasTexture(texCanvas);
    const sphereMat = new THREE.MeshPhongMaterial({ map: tex, specular: new THREE.Color(0x10BE81), shininess: 6 });
    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    scene.add(sphere);

    // Atmosphere
    const atmMat = new THREE.MeshPhongMaterial({ color: 0x10BE81, side: THREE.BackSide, transparent: true, opacity: 0.07 });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.04, 64, 64), atmMat));

    // Lights
    scene.add(new THREE.AmbientLight(0xffffff, 0.5));
    const dir = new THREE.DirectionalLight(0x10BE81, 0.5);
    dir.position.set(5, 3, 5);
    scene.add(dir);

    // Raycaster for click
    const raycaster = new THREE.Raycaster();
    const mouse     = new THREE.Vector2();

    const onClick = (e) => {
      if (!onPointClick) return;
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x =  ((e.clientX - rect.left)  / rect.width)  * 2 - 1;
      mouse.y = -((e.clientY - rect.top)   / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObject(sphere);
      if (hits.length > 0) {
        const p   = hits[0].point.normalize();
        const lat = 90 - Math.acos(p.y) * 180 / Math.PI;
        const lon = Math.atan2(p.z, -p.x) * 180 / Math.PI - 180;
        onPointClick({ lat: parseFloat(lat.toFixed(4)), lon: parseFloat(lon.toFixed(4)) });
      }
    };
    renderer.domElement.addEventListener('click', onClick);

    // Country border lines group
    const bordersGroup = new THREE.Group();
    scene.add(bordersGroup);

    const drawBorders = (features) => {
      while (bordersGroup.children.length) bordersGroup.remove(bordersGroup.children[0]);
      const mat = new THREE.LineBasicMaterial({ color: 0x10BE81, transparent: true, opacity: 0.6 });
      features.forEach(f => {
        const g = f.geometry;
        const coordSets = g.type === 'Polygon'      ? [g.coordinates[0]]
                        : g.type === 'MultiPolygon' ? g.coordinates.map(p => p[0])
                        : [];
        coordSets.forEach(coords => {
          if (!coords || coords.length < 2) return;
          const pts = coords.map(([lon, lat]) => latLonToVec3(lat, lon));
          bordersGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat.clone()));
        });
      });
    };

    // Fetch country borders
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')
      .then(r => r.json())
      .then(topo => drawBorders(topoToFeatures(topo)))
      .catch(() => console.warn('Country borders unavailable'));

    // Dots group for heatmap
    const dotsGroup = new THREE.Group();
    scene.add(dotsGroup);

    // Drag
    let isDragging = false, prev = { x: 0, y: 0 };
    const onDown = e => { isDragging = true; prev = { x: e.clientX, y: e.clientY }; stateRef.current.autoRotate = false; };
    const onUp   = ()  => { isDragging = false; };
    const onMove = e  => {
      if (!isDragging) return;
      sphere.rotation.y += (e.clientX - prev.x) * 0.005;
      sphere.rotation.x += (e.clientY - prev.y) * 0.005;
      bordersGroup.rotation.copy(sphere.rotation);
      dotsGroup.rotation.copy(sphere.rotation);
      prev = { x: e.clientX, y: e.clientY };
    };
    renderer.domElement.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('mousemove', onMove);

    // Resize
    const onResize = () => {
      if (!mountRef.current) return;
      const nw = mountRef.current.clientWidth;
      const nh = mountRef.current.clientHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    // Animate
    let frameId;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      if (stateRef.current.autoRotate && !isDragging) {
        sphere.rotation.y      += 0.0015;
        bordersGroup.rotation.y = sphere.rotation.y;
        dotsGroup.rotation.y    = sphere.rotation.y;
      }
      renderer.render(scene, camera);
    };
    animate();

    stateRef.current = {
      ...stateRef.current,
      scene, camera, renderer, sphere, bordersGroup, dotsGroup,
    };

    return () => {
      cancelAnimationFrame(frameId);
      renderer.domElement.removeEventListener('mousedown', onDown);
      renderer.domElement.removeEventListener('click', onClick);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('resize', onResize);
      if (mountRef.current?.contains(renderer.domElement)) {
        mountRef.current.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
    // eslint-disable-next-line
  }, []);

  // ── Update dots when dataPoints changes ───────────────────────────────────
  useEffect(() => {
    const THREE = window.THREE;
    const { dotsGroup, sphere } = stateRef.current;
    if (!THREE || !dotsGroup) return;

    // Clear old dots
    while (dotsGroup.children.length) dotsGroup.remove(dotsGroup.children[0]);

    if (dataPoints.length === 0) return;

    const dotGeo = new THREE.SphereGeometry(0.007, 4, 4);

    dataPoints.forEach(({ lat, lon, norm }) => {
      const color  = normToColor(norm, colorScale);
      const threeC = hexToThree(color);
      const mat    = new THREE.MeshBasicMaterial({
        color: threeC, transparent: true,
        opacity: norm > 0.9 ? 1.0 : 0.75,
      });
      const dot = new THREE.Mesh(dotGeo, mat);
      dot.position.copy(latLonToVec3(lat, lon));
      dotsGroup.add(dot);
    });

    // Sync rotation with sphere
    if (sphere) dotsGroup.rotation.copy(sphere.rotation);
  }, [dataPoints, colorScale]);

  return (
    <div ref={mountRef} style={{ width: '100%', height: '100%', cursor: 'crosshair' }} />
  );
});

// ── Minimal topojson → features ───────────────────────────────────────────────
function topoToFeatures(topo) {
  const name   = Object.keys(topo.objects)[0];
  const obj    = topo.objects[name];
  const scale  = topo.transform?.scale    || [1, 1];
  const transl = topo.transform?.translate || [0, 0];

  const decodeArc = arc => {
    let x = 0, y = 0;
    return arc.map(([dx, dy]) => { x += dx; y += dy; return [x * scale[0] + transl[0], y * scale[1] + transl[1]]; });
  };
  const stitchArcs = indices => {
    const ring = [];
    indices.forEach(i => {
      const arc = i < 0 ? [...topo.arcs[~i]].reverse() : topo.arcs[i];
      ring.push(...decodeArc(arc));
    });
    return ring;
  };
  return (obj.geometries || []).map(geom => {
    if (geom.type === 'Polygon')      return { geometry: { type: 'Polygon',      coordinates: geom.arcs.map(stitchArcs) } };
    if (geom.type === 'MultiPolygon') return { geometry: { type: 'MultiPolygon', coordinates: geom.arcs.map(p => p.map(stitchArcs)) } };
    return null;
  }).filter(Boolean);
}

export default Globe3D;
