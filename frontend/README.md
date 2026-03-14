# PyClimaExplorer — React Frontend

## Setup & Run

```bash
cd pyclima-frontend
npm install
npm start
```
Opens at http://localhost:3000

## Pages

| Route | Page |
|-------|------|
| `/` | Home — hero, globe, stats, about, team |
| `/dashboard` | Full dashboard — globe, controls, timelapse, charts |
| `/tech` | Tech stack, architecture, features, bonus checklist |

## Connecting to the Python Backend

The dashboard is designed to call a FastAPI backend. Start the backend with:

```bash
cd PyClimaExplorer
pip install fastapi uvicorn python-multipart xarray netCDF4 numpy pandas
uvicorn api:app --reload --port 8000
```

Then in `DashboardPage.jsx`, replace the `handleFile` stub with a real POST:

```js
const handleFile = async (e) => {
  const f = e.target.files[0];
  const form = new FormData();
  form.append('file', f);
  const res = await fetch('http://localhost:8000/upload', { method: 'POST', body: form });
  const data = await res.json();
  setVars(data.variables);
  setFile(f);
};
```

## Project Structure

```
src/
  components/
    Navbar.jsx       # Top navigation bar
    Globe3D.jsx      # Three.js WebGL globe
  pages/
    HomePage.jsx     # Landing page
    DashboardPage.jsx # Main dashboard
    TechStackPage.jsx # Tech stack reference
  index.css          # Global design tokens
  index.js           # App entry + router
public/
  index.html         # Loads Three.js from CDN
```
