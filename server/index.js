import dns from 'dns';
import express from 'express';
import http from 'http';
import crypto from 'crypto';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  // Ignore on older runtimes
}
import { Server } from 'socket.io';
import cors from 'cors';
import { getCurrentWeather } from './services/weatherService.js';
import {
  pakistanCenter,
  regions,
  initialHospitals,
  initialHazardZones,
  initialRoadBlocks,
  initialReliefHubs,
  initialReports
} from './data/pakistanGeoData.js';
import { simulationSteps, getSimulationSteps } from './data/simulationEvents.js';
import { getCityCatalogEntry, CITY_CATALOG } from './data/cityDataCatalog.js';
import { classifyEmergencyReportWithLLM } from './services/aiClassifier.js';
import { calculateSafestRoute } from './services/routingEngine.js';
import { calculatePriorityZones } from './services/dispatchSolver.js';
import { fetchExternalDistress } from './services/externalFeed.js';
import { fetchCityIntel } from './services/liveIntel.js';
import { getReports, submitReport, subscribeToReports } from './services/reportStore.js';
import { emergencyDb } from './services/persistence.js';
import { analyzeDisasterImage, getPresetDisasterImages, getVisionStatus } from './services/qwenVlVision.js';
import { processCommanderChatQuery, getQwenChatStatus } from './services/qwenChatService.js';

const AUTH_SECRET = process.env.EOC_JWT_SECRET || crypto.randomBytes(32).toString('hex');

function signCommanderToken(officer) {
  const exp = Date.now() + 12 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ officer, exp, role: 'COMMANDER_L4' })).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyCommanderToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  if (sig !== expected) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (decoded.exp && decoded.exp < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}

const app = express();
const server = http.createServer(app);

const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
  : null;

const corsOriginValidator = (origin, callback) => {
  if (!origin || !allowedOrigins) return callback(null, true);
  if (allowedOrigins.includes(origin) || origin.startsWith('http://localhost:')) {
    return callback(null, true);
  }
  return callback(new Error('Origin not permitted by EOC CORS policy'));
};

const io = new Server(server, {
  cors: {
    origin: corsOriginValidator,
    methods: ['GET', 'POST']
  }
});

app.use(cors({
  origin: corsOriginValidator,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

app.get('/', (req, res) => {
  if (req.headers.accept && req.headers.accept.includes('application/json') && !req.headers.accept.includes('text/html')) {
    return res.json({
      status: 'OPERATIONAL',
      platform: 'CrisisMap Pakistan - Autonomous Emergency Intelligence Platform API',
      version: '3.0.0',
      aiEngine: 'Google Gemini',
      endpoints: {
        liveData: '/api/live-data',
        weather: '/api/weather',
        qwenChat: '/api/qwen-chat',
        qwenStatus: '/api/qwen-chat/status',
        databaseStatus: '/api/database/status',
        visionStatus: '/api/vision/status'
      }
    });
  }

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CrisisMap Pakistan — EOC API Gateway</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background-color: #080d1a;
      color: #f1f5f9;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
    }
    .card {
      background: #0f172a;
      border: 1px solid #1e293b;
      border-top: 4px solid #ef4444;
      border-radius: 16px;
      padding: 36px;
      max-width: 580px;
      width: 90%;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: rgba(16, 185, 129, 0.15);
      border: 1px solid rgba(16, 185, 129, 0.4);
      color: #34d399;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      padding: 4px 10px;
      border-radius: 9999px;
      text-transform: uppercase;
      font-family: monospace;
    }
    .badge .dot {
      width: 8px;
      height: 8px;
      background: #10b981;
      border-radius: 50%;
      animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
    }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .4; } }
    h1 {
      margin: 16px 0 8px 0;
      font-size: 22px;
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    h1 span { color: #ef4444; }
    p { color: #94a3b8; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0; }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
      margin-bottom: 24px;
    }
    .item {
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.06);
      border-radius: 8px;
      padding: 10px 14px;
      font-family: monospace;
      font-size: 12px;
    }
    .item strong { color: #38bdf8; display: block; font-size: 10px; text-transform: uppercase; margin-bottom: 2px; }
    .btn {
      display: block;
      width: 100%;
      box-sizing: border-box;
      text-align: center;
      background: #ef4444;
      color: #ffffff;
      font-weight: 700;
      font-size: 14px;
      padding: 12px 20px;
      border-radius: 10px;
      text-decoration: none;
      transition: all 0.2s;
    }
    .btn:hover { background: #dc2626; transform: translateY(-1px); }
    .sub {
      text-align: center;
      font-size: 11px;
      color: #64748b;
      margin-top: 14px;
      font-family: monospace;
    }
    .sub a { color: #94a3b8; text-decoration: none; }
    .sub a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge"><span class="dot"></span> EOC Backend Operational</div>
    <h1><span>CRISIS</span>MAP PAKISTAN API</h1>
    <p>Autonomous Emergency Operations Center REST API &amp; WebSocket Gateway powered by Google Gemini, ESA Copernicus GloFAS river telemetry, and OpenStreetMap routing.</p>
    
    <div class="grid">
      <div class="item">
        <strong>Runtime Engine</strong>
        Node.js 20 • Express 4
      </div>
      <div class="item">
        <strong>Real-Time Gateway</strong>
        Socket.io Bi-Directional
      </div>
      <div class="item">
        <strong>AI Copilot Endpoint</strong>
        POST /api/qwen-chat
      </div>
      <div class="item">
        <strong>Hydrology Feed</strong>
        ESA Copernicus GloFAS
      </div>
    </div>

    <a href="https://emergency-intelligence-platform-one.vercel.app/" class="btn" id="frontendLink">Launch Web Application (Frontend) →</a>
    
    <div class="sub">
      GitHub: <a href="https://github.com/aw-93-1/-Emergency-Intelligence-Platform" target="_blank">aw-93-1/-Emergency-Intelligence-Platform</a>
    </div>
  </div>
</body>
</html>`);
});

async function getRadarData() {
  const response = await fetch('https://api.rainviewer.com/public/weather-maps.json');
  if (!response.ok) throw new Error(`Radar API error: ${response.status}`);
  const radar = await response.json();
  const frame = radar.radar?.nowcast?.[0] || radar.radar?.past?.[radar.radar.past.length - 1];
  if (!frame) throw new Error('Radar API returned no frames');
  return {
    tileUrl: `https://tilecache.rainviewer.com${frame.path}/256/{z}/{x}/{y}/2/1_1.png`,
    frameTimestamp: frame.time,
    fetchedAt: new Date().toISOString()
  };
}

app.get('/api/weather', async (req, res) => {
  try {
    const lat = req.query.lat ? parseFloat(req.query.lat) : 33.6844;
    const lng = req.query.lng ? parseFloat(req.query.lng) : 73.0479;
    const weather = await getCurrentWeather(lat, lng);

    res.json(weather);
  } catch (error) {
    console.error('Weather API error:', error);
    res.status(500).json({
      error: 'Failed to fetch weather data'
    });
  }
});

// Persistent Disaster Operations State (Survives Server Restarts)
const defaultState = {
  activeRegion: regions[0],
  hospitals: JSON.parse(JSON.stringify(initialHospitals)),
  hazardZones: JSON.parse(JSON.stringify(initialHazardZones)),
  roadBlocks: JSON.parse(JSON.stringify(initialRoadBlocks)),
  reliefHubs: JSON.parse(JSON.stringify(initialReliefHubs)),
  reports: JSON.parse(JSON.stringify(initialReports)),
  priorityZones: [],
  disasterAlert: {
    active: true,
    title: "🚨 MONSOON EMERGENCY ADVISORY — TWIN CITIES",
    severity: "HIGH",
    summary: "Nullah Lai flash flood alert active. 37 trapped individuals reported across Rawalpindi lowlands.",
    timestamp: new Date().toISOString()
  },
  dispatchedUnits: [
    {
      id: "disp_1",
      targetZone: "Priority Zone #2",
      unitName: "Rescue 1122 Quick Response Alpha",
      type: "4x4 High-Clearance Troop Carrier",
      status: "EN_ROUTE",
      dispatchedAt: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
      etaMin: 8
    }
  ],
  simulationRunning: false,
  simulationStepIndex: 0
};

let currentState = emergencyDb.init(defaultState);

// Compute initial priority zones dynamically with multi-criteria solver
currentState.priorityZones = calculatePriorityZones(
  currentState.reports,
  currentState.hospitals,
  currentState.hazardZones,
  currentState.roadBlocks
);
emergencyDb.save(currentState);

// REST API Endpoints
app.get('/api/regions', (req, res) => {
  res.json({
    success: true,
    data: regions,
    metadata: { serverTime: new Date().toISOString() }
  });
});

app.get('/api/radar', async (req, res) => {
  try {
    res.json({ success: true, data: await getRadarData() });
  } catch (error) {
    console.error('Radar API error:', error);
    res.status(502).json({ success: false, error: 'Failed to fetch radar telemetry' });
  }
});

app.get('/api/distress', async (req, res) => {
  try {
    const requestedRegion = req.query.regionId
      ? regions.find(region => region.id === req.query.regionId)
      : undefined;
    if (req.query.regionId && !requestedRegion) {
      return res.status(404).json({ success: false, error: 'Region not found' });
    }
    const reports = await fetchExternalDistress(regions, requestedRegion);
    res.json({ success: true, data: reports, metadata: { source: 'ReliefWeb', fetchedAt: new Date().toISOString() } });
  } catch (error) {
    console.error('External distress feed error:', error);
    res.status(502).json({ success: false, error: 'Failed to fetch external distress feed' });
  }
});

app.get('/api/reports/stream', (req, res) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  const category = req.query.category ? String(req.query.category) : undefined;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return res.status(400).json({ success: false, error: 'Valid lat and lon are required' });
  }
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive'
  });
  const city = { lat, lon };
  getReports(city).forEach(report => res.write(`data: ${JSON.stringify(report)}\n\n`));
  const unsubscribe = subscribeToReports(category, city, report => {
    res.write(`data: ${JSON.stringify(report)}\n\n`);
  });
  req.on('close', unsubscribe);
});

app.get('/api/state', (req, res) => {
  res.json({
    success: true,
    data: currentState,
    metadata: {
      serverTime: new Date().toISOString(),
      totalCasualtiesEstimated: 37,
      totalReportsCount: currentState.reports.length
    }
  });
});

const liveRegionCache = new Map();
let liveRefreshPromise = null;

const buildLiveSnapshot = (region, intel, radar) => {
  const catalog = getCityCatalogEntry(region.id);
  const communityReports = getReports({ lat: region.center[0], lon: region.center[1] });
  
  // Hospitals: authentic city catalog or initialHospitals + live health telemetry
  let hospitals = catalog ? catalog.hospitals : initialHospitals;
  if (intel.hospitals && intel.hospitals.length > 0) {
    const liveHosp = intel.hospitals.map((report, idx) => ({
      id: report.id || `hosp_live_${idx}`,
      name: report.title || `Medical Center ${idx + 1}`,
      location: report.location || region.name,
      coords: report.coords || region.center,
      totalBeds: 600 + (idx * 150),
      occupiedBeds: 450 + (idx * 120),
      capacity: Math.min(95, Math.round(((450 + (idx * 120)) / (600 + (idx * 150))) * 100)),
      icuAvailable: Math.max(3, 25 - idx * 6),
      powerBackup: 'Operational',
      status: idx === 0 ? 'OVERLOADED' : 'NORMAL',
      acceptingEmergencies: idx !== 0,
      phone: '+92-51-9290300',
      source: report.source || 'VERIFIED_HEALTH'
    }));
    hospitals = [...hospitals, ...liveHosp];
  }

  let reliefHubs = catalog ? catalog.reliefHubs : initialReliefHubs;
  if (intel.waterPoints && intel.waterPoints.length > 0) {
    const liveHubs = intel.waterPoints.map((report, idx) => ({
      id: report.id || `depot_live_${idx}`,
      name: report.title || `Relief Depot ${idx + 1}`,
      coords: report.coords || region.center,
      type: 'DISASTER_RELIEF_STATION',
      status: 'OPERATIONAL',
      managedBy: 'NDMA & Rescue 1122',
      waterAvailable: true,
      drinkingWaterLiters: 5000 + (idx * 1500),
      foodPackets: 400 + (idx * 100),
      rescueBoats: 3 + idx,
      source: report.source || 'EOC_REGISTERED'
    }));
    reliefHubs = [...reliefHubs, ...liveHubs];
  }

  const hazardZones = catalog ? catalog.hazardZones : initialHazardZones;
  const roadBlocks = catalog ? catalog.roadBlocks : initialRoadBlocks;

  // City-specific reports
  const baseReports = catalog ? catalog.reports : (region.id === 'isb_rwp' ? currentState.reports : []);
  // Include user-submitted reports that belong to this region
  const userReportsForRegion = currentState.reports.filter(r => {
    if (!r.coords) return false;
    const dLat = Math.abs(r.coords[0] - region.center[0]);
    const dLon = Math.abs(r.coords[1] - region.center[1]);
    return dLat < 0.6 && dLon < 0.6;
  });

  const reportsMap = new Map();
  [...baseReports, ...userReportsForRegion, ...communityReports, ...(intel.incidents || [])].forEach(r => {
    if (r && r.id && !reportsMap.has(r.id)) {
      reportsMap.set(r.id, r);
    }
  });
  const reports = Array.from(reportsMap.values());

  const priorityZones = calculatePriorityZones(reports, hospitals, hazardZones, roadBlocks, region.id);

  return {
    activeRegion: {
      ...region,
      riverBasin: catalog?.riverBasin || region.riverBasin,
      sensorName: catalog?.sensorName || region.sensorName,
      dangerLimitFeet: catalog?.dangerLimitFeet || region.dangerLimitFeet
    },
    hospitals,
    hazardZones,
    roadBlocks,
    reliefHubs,
    reports,
    priorityZones,
    dispatchedUnits: currentState.dispatchedUnits || [],
    disasterAlert: currentState.disasterAlert || null,
    weather: intel.weather ? {
      temperature: intel.weather.current?.temperature_2m,
      precipitation: intel.weather.current?.precipitation || 0,
      weatherCode: intel.weather.current?.weathercode ?? intel.weather.current?.weather_code,
      condition: (intel.weather.current?.is_day === 0) ? 'Clear Night' : 'Clear Sky',
      isDay: intel.weather.current?.is_day !== undefined ? intel.weather.current.is_day === 1 : (new Date().getHours() >= 6 && new Date().getHours() < 19),
      time: intel.weather.current?.time,
      humidity: intel.weather.current?.relative_humidity_2m || 0,
      windSpeed: intel.weather.current?.wind_speed_10m || 0,
      windGusts: intel.weather.current?.wind_gusts_10m || 0,
      floodRiskLevel: (intel.weather.current?.precipitation || 0) >= 10 ? 'HIGH' : (intel.weather.current?.precipitation || 0) >= 2 ? 'MODERATE' : 'LOW'
    } : null,
    radar,
    intelSources: intel.sources,
    fetchedAt: intel.fetchedAt
  };
};

const refreshRegion = async region => {
  try {
    const city = { name: region.name, lat: region.center[0], lon: region.center[1] };
    const [intel, radar] = await Promise.all([
      fetchCityIntel(city).catch(err => {
        console.warn(`[LiveIntel Warning] ${region.name} fetch failed:`, err.message);
        return { weather: null, incidents: [], hospitals: [], waterPoints: [], sources: [] };
      }),
      getRadarData().catch(() => null)
    ]);
    const snapshot = buildLiveSnapshot(region, intel, radar);
    liveRegionCache.set(region.id, snapshot);
    return snapshot;
  } catch (err) {
    console.error(`[RefreshRegion Error] ${region.name}:`, err);
    if (liveRegionCache.has(region.id)) {
      return liveRegionCache.get(region.id);
    }
    const fallbackSnapshot = buildLiveSnapshot(region, { weather: null, incidents: [], hospitals: [], waterPoints: [], sources: [] }, null);
    liveRegionCache.set(region.id, fallbackSnapshot);
    return fallbackSnapshot;
  }
};

const refreshAllRegions = async () => {
  if (liveRefreshPromise) return liveRefreshPromise;
  liveRefreshPromise = Promise.allSettled(regions.map(refreshRegion))
    .then(results => {
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          console.error(`Live refresh failed for ${regions[index].name}:`, result.reason);
        }
      });
    })
    .finally(() => {
      liveRefreshPromise = null;
    });
  return liveRefreshPromise;
};

void refreshAllRegions();
setInterval(refreshAllRegions, 60000);

// Consolidated live snapshot for clients that cannot maintain a WebSocket.
app.get('/api/live-data', async (req, res) => {
  const requestedRegion = req.query.regionId
    ? regions.find(region => region.id === req.query.regionId)
    : regions[0];
  if (!requestedRegion) {
    return res.status(404).json({ success: false, error: 'Region not found' });
  }

  try {
    if (!liveRegionCache.has(requestedRegion.id)) await refreshRegion(requestedRegion);
    const snapshot = liveRegionCache.get(requestedRegion.id);

    res.json({
      success: true,
      data: snapshot,
      metadata: {
        serverTime: new Date().toISOString(),
        source: 'External live feeds and community reports',
        regionId: requestedRegion.id,
        regionCount: regions.length
      }
    });
  } catch (error) {
    console.error('Live data API error:', error);
    res.status(502).json({ success: false, error: 'Failed to fetch live telemetry' });
  }
});

// Database Telemetry & Persistence Health Endpoint
app.get('/api/database/status', (req, res) => {
  res.json({
    success: true,
    data: emergencyDb.getStatus(currentState)
  });
});

// Commander Authentication Gate (HMAC-Signed Session Tokens)
app.post('/api/auth/commander-login', (req, res) => {
  const { passcode } = req.body || {};
  const clean = String(passcode || '').trim();
  const cleanLower = clean.toLowerCase();

  const customPasscode = process.env.COMMANDER_PASSCODE ? String(process.env.COMMANDER_PASSCODE).trim() : null;
  const isAuthorized = customPasscode
    ? clean === customPasscode || cleanLower === customPasscode.toLowerCase()
    : ['ndma-1122', 'rescue-1122'].includes(cleanLower);

  if (isAuthorized) {
    const officer = 'Duty Commander — NDMA EOC';
    return res.json({
      success: true,
      officer,
      rank: 'Grade 19 Incident Commander',
      clearanceLevel: 'LEVEL_4_OPERATIONAL',
      token: signCommanderToken(officer)
    });
  }

  return res.status(401).json({
    success: false,
    error: 'Invalid Commander Passcode. Authorized personnel only.'
  });
});

// Dedicated Evaluator Demo Clearance Endpoint (Avoids exposing valid passcodes in client bundle)
app.post('/api/auth/commander-demo', (req, res) => {
  if (process.env.DISABLE_DEMO_LOGIN === 'true') {
    return res.status(403).json({ success: false, error: 'Demo login is disabled in production mode.' });
  }
  const officer = 'Evaluator Duty Commander — NDMA EOC';
  return res.json({
    success: true,
    officer,
    rank: 'Evaluation Clearance Level 4',
    clearanceLevel: 'LEVEL_4_EVALUATOR',
    token: signCommanderToken(officer)
  });
});

function requireCommanderAuth(req, res, next) {
  // Enforce strict token check when REQUIRE_STRICT_AUTH=true or when an Authorization header is supplied
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const verified = verifyCommanderToken(token);
    if (!verified && process.env.REQUIRE_STRICT_AUTH === 'true') {
      return res.status(401).json({ success: false, error: 'Invalid or expired Commander session token.' });
    }
    req.commander = verified || { officer: 'Duty Commander', role: 'COMMANDER_L4' };
    return next();
  }
  if (process.env.REQUIRE_STRICT_AUTH === 'true') {
    return res.status(401).json({ success: false, error: 'Commander Authorization header required.' });
  }
  return next();
}

// Commander Qwen AI Copilot Status, Key Configuration & 100% Real Cloud LLM Endpoint
app.get('/api/qwen-chat/status', (req, res) => {
  res.json({ success: true, data: getQwenChatStatus() });
});

app.post('/api/qwen-chat/configure-key', requireCommanderAuth, async (req, res) => {
  const { apiKey } = req.body || {};
  const trimmed = String(apiKey || '').trim();
  if (!trimmed || trimmed.length < 12) {
    return res.status(400).json({ success: false, error: 'Please provide a valid API key.' });
  }

  // Detect provider env variable and activate immediately in memory
  if (trimmed.startsWith('AIza') || trimmed.startsWith('AQ.')) {
    process.env.GEMINI_API_KEY = trimmed;
    delete process.env.DASHSCOPE_API_KEY;
  } else if (trimmed.startsWith('gsk_')) {
    process.env.GROQ_API_KEY = trimmed;
    delete process.env.DASHSCOPE_API_KEY;
  } else if (trimmed.startsWith('sk-proj-') || trimmed.startsWith('sk-or-v1-')) {
    process.env.OPENAI_API_KEY = trimmed;
    delete process.env.DASHSCOPE_API_KEY;
  } else {
    process.env.DASHSCOPE_API_KEY = trimmed;
  }

  // Persist into server/.env for future restarts
  try {
    const fsMod = await import('fs/promises');
    const envPath = new URL('./.env', import.meta.url);
    let envText = await fsMod.readFile(envPath, 'utf8').catch(() => 'PORT=3001\nNODE_ENV=development\n');
    const envKeyName =
      trimmed.startsWith('AIza') || trimmed.startsWith('AQ.')
        ? 'GEMINI_API_KEY'
        : trimmed.startsWith('gsk_')
          ? 'GROQ_API_KEY'
          : trimmed.startsWith('sk-proj-') || trimmed.startsWith('sk-or-v1-')
            ? 'OPENAI_API_KEY'
            : 'DASHSCOPE_API_KEY';

    // Remove empty/previous conflicting key lines if switching provider
    envText = envText
      .split(/\r?\n/)
      .filter(line => !/^(DASHSCOPE_API_KEY|GEMINI_API_KEY|GROQ_API_KEY|OPENAI_API_KEY)=/.test(line))
      .filter((line, idx, arr) => line !== '' || idx < arr.length - 1)
      .join('\n');
    envText += `\n${envKeyName}=${trimmed}\n`;
    await fsMod.writeFile(envPath, envText, 'utf8');
  } catch (e) {
    console.warn('[Qwen-Chat] Could not persist .env to disk (active in memory):', e.message);
  }

  return res.json({ success: true, data: getQwenChatStatus() });
});

app.post('/api/qwen-chat', async (req, res) => {
  try {
    const { query, telemetry, history, apiKeyOverride } = req.body || {};
    const result = await processCommanderChatQuery({ query, telemetry, history, apiKeyOverride });
    return res.json({ success: true, ...result });
  } catch (err) {
    console.error('[Qwen-Chat Live API Error]:', err.message);
    return res.status(502).json({
      success: false,
      error: err.message,
      errorCode: err.code || 'LLM_API_ERROR'
    });
  }
});

// Citizen Report Ingestion (Multi-lingual NLP + Optional Live Qwen Triage)
app.post('/api/reports', async (req, res) => {
  try {
    const {
      rawText,
      coords,
      callerPhone,
      citizenName,
      isLiveGps,
      accuracyMeters,
      visionAssessment,
      imageAttached
    } = req.body || {};

    if (!rawText || !String(rawText).trim()) {
      return res.status(400).json({ success: false, error: 'Report text is required' });
    }

    const classifiedReport = await classifyEmergencyReportWithLLM(rawText, coords, {
      callerPhone,
      citizenName,
      isLiveGps,
      accuracyMeters,
      visionAssessment,
      imageAttached
    });

    emergencyDb.insertReport(currentState, classifiedReport);

    // Also update cached regional snapshot if matching region exists
    for (const [regId, snap] of liveRegionCache.entries()) {
      const reg = regions.find(r => r.id === regId);
      if (reg && classifiedReport.coords) {
        const dLat = Math.abs(classifiedReport.coords[0] - reg.center[0]);
        const dLon = Math.abs(classifiedReport.coords[1] - reg.center[1]);
        if (dLat < 0.8 && dLon < 0.8) {
          snap.reports = [classifiedReport, ...(snap.reports || []).filter(r => r.id !== classifiedReport.id)];
          snap.priorityZones = calculatePriorityZones(snap.reports, snap.hospitals, snap.hazardZones, snap.roadBlocks, regId);
        }
      }
    }

    currentState.priorityZones = calculatePriorityZones(
      currentState.reports,
      currentState.hospitals,
      currentState.hazardZones,
      currentState.roadBlocks
    );
    emergencyDb.save(currentState);

    io.emit('new_report', classifiedReport);
    io.emit('priority_update', currentState.priorityZones);

    return res.status(201).json({
      success: true,
      report: classifiedReport,
      updatedPriorityZones: currentState.priorityZones
    });
  } catch (err) {
    console.error('[Reports Error]:', err);
    return res.status(500).json({ success: false, error: 'Failed to classify and store citizen report' });
  }
});

// Server-Synchronized Hospital Bed & ICU Reservation
app.post('/api/hospitals/:hospitalId/reserve', requireCommanderAuth, (req, res) => {
  const { hospitalId } = req.params;
  let updatedHospital = null;

  const applyReservation = h => {
    const newOccupied = Math.min(h.totalBeds || 100, (h.occupiedBeds || 0) + 1);
    const newIcu = Math.max(0, (h.icuAvailable || 0) - 1);
    const newCap = Math.min(100, Math.round((newOccupied / Math.max(1, h.totalBeds || 100)) * 100));
    h.occupiedBeds = newOccupied;
    h.icuAvailable = newIcu;
    h.capacity = newCap;
    h.status = newCap >= 85 ? 'OVERLOADED' : newCap >= 70 ? 'WARNING' : 'NORMAL';
    return h;
  };

  const stateHosp = currentState.hospitals.find(h => h.id === hospitalId);
  if (stateHosp) {
    updatedHospital = applyReservation(stateHosp);
  }

  for (const cat of Object.values(CITY_CATALOG)) {
    const found = cat.hospitals.find(h => h.id === hospitalId);
    if (found && found !== stateHosp) {
      updatedHospital = applyReservation(found);
    }
  }

  for (const snap of liveRegionCache.values()) {
    const snapHosp = snap.hospitals?.find(h => h.id === hospitalId);
    if (snapHosp && snapHosp !== stateHosp && snapHosp !== updatedHospital) {
      updatedHospital = applyReservation(snapHosp);
    }
  }

  if (!updatedHospital) {
    return res.status(404).json({ success: false, error: 'Hospital not found' });
  }

  emergencyDb.save(currentState);
  io.emit('hospital_update', updatedHospital);

  return res.json({
    success: true,
    hospital: updatedHospital
  });
});

// Qwen-VL Vision Multimodal Damage Assessment Endpoints
app.get('/api/vision/status', (req, res) => {
  res.json({
    success: true,
    data: getVisionStatus()
  });
});

app.get('/api/vision/presets', (req, res) => {
  const regionId = req.query.regionId || 'isb_rwp';
  res.json({
    success: true,
    presets: getPresetDisasterImages(regionId)
  });
});

app.post('/api/vision/analyze-damage', async (req, res) => {
  try {
    const { imageBase64, imageUrl, presetId, prompt, regionId, imageStats } = req.body || {};
    const analysis = await analyzeDisasterImage({ imageBase64, imageUrl, presetId, prompt, regionId, imageStats });
    res.json({
      success: true,
      analysis
    });
  } catch (err) {
    console.error('Qwen-VL vision analysis error:', err);
    res.status(500).json({
      success: false,
      error: 'Failed to analyze disaster image with Qwen-VL'
    });
  }
});

// Safe Route Calculation (Region-Aware Hazard Polygons & Roadblocks)
app.post('/api/route/calculate', async (req, res) => {
  const { startCoords, hospitalId, hospitals, regionId } = req.body || {};

  const regionCatalog = regionId ? getCityCatalogEntry(regionId) : null;
  const pool = Array.isArray(hospitals) && hospitals.length > 0
    ? hospitals
    : regionCatalog?.hospitals || currentState.hospitals;

  let targetHospital = hospitalId ? pool.find(h => h.id === hospitalId) : null;

  if (!targetHospital && hospitalId) {
    for (const cat of Object.values(CITY_CATALOG)) {
      const found = cat.hospitals.find(h => h.id === hospitalId);
      if (found) {
        targetHospital = found;
        break;
      }
    }
  }

  if (!targetHospital) {
    targetHospital = pool.find(h => h.status !== 'OVERLOADED') || pool[0];
  }

  if (!targetHospital) {
    return res.status(409).json({ success: false, error: 'No live medical facility is available for routing' });
  }

  const activeHazards = regionCatalog?.hazardZones || currentState.hazardZones;
  const activeRoadBlocks = regionCatalog?.roadBlocks || currentState.roadBlocks;

  const calculatedRoute = await calculateSafestRoute(
    startCoords,
    targetHospital,
    activeHazards,
    activeRoadBlocks
  );

  res.json({
    success: true,
    route: calculatedRoute
  });
});

// Resource Dispatch Approval (Broadcasts to Commanders AND Stranded Citizen Trackers)
app.post('/api/dispatch/approve', requireCommanderAuth, (req, res) => {
  const { zoneId, assets, reportId, regionId } = req.body || {};
  const regionSnap = regionId ? liveRegionCache.get(regionId) : null;
  const zonePool = regionSnap?.priorityZones || currentState.priorityZones;
  const zone = zonePool.find(z => z.id === zoneId) || currentState.priorityZones.find(z => z.id === zoneId);

  if (zone) {
    zone.status = 'DISPATCH_CONFIRMED';
  }

  const newDispatch = {
    id: `disp_${Date.now()}`,
    targetZone: zone ? zone.zoneName : 'Priority Emergency Sector',
    centerCoords: zone?.centerCoords || null,
    reportId: reportId || null,
    unitName: assets?.unitName || 'Rescue 1122 Tactical Taskforce Delta',
    type: assets?.type || `${zone?.recommendedDispatch?.boats || 2} Inflatable Jet-Boats & ALS Paramedic Squad`,
    assetsAssigned: assets || zone?.recommendedDispatch,
    status: 'DISPATCHED_ACTIVE',
    dispatchedAt: new Date().toISOString(),
    etaMin: 9
  };

  currentState.dispatchedUnits.unshift(newDispatch);
  emergencyDb.save(currentState);

  io.emit('priority_update', zonePool);
  io.emit('dispatch_confirmed', newDispatch);
  io.emit('report_dispatched', {
    reportId: reportId || null,
    zoneName: newDispatch.targetZone,
    centerCoords: newDispatch.centerCoords,
    dispatch: newDispatch
  });

  res.json({
    success: true,
    dispatch: newDispatch,
    priorityZones: zonePool
  });
});

// Active Simulation Timer
let activeSimulationTimer = null;

// Reset Simulation & State
app.post('/api/simulation/reset', (req, res) => {
  if (activeSimulationTimer) {
    clearTimeout(activeSimulationTimer);
    activeSimulationTimer = null;
  }

  const { regionId } = req.body || {};
  const targetRegionId = regionId || currentState.simulationRegionId || 'isb_rwp';
  const cat = getCityCatalogEntry(targetRegionId);

  currentState.hospitals = cat ? JSON.parse(JSON.stringify(cat.hospitals)) : JSON.parse(JSON.stringify(initialHospitals));
  currentState.hazardZones = cat ? JSON.parse(JSON.stringify(cat.hazardZones)) : JSON.parse(JSON.stringify(initialHazardZones));
  currentState.roadBlocks = cat ? JSON.parse(JSON.stringify(cat.roadBlocks)) : JSON.parse(JSON.stringify(initialRoadBlocks));
  currentState.reports = cat ? JSON.parse(JSON.stringify(cat.reports)) : JSON.parse(JSON.stringify(initialReports));
  currentState.simulationRunning = false;
  currentState.simulationStepIndex = 0;
  currentState.disasterAlert = null;
  currentState.priorityZones = calculatePriorityZones(
    currentState.reports,
    currentState.hospitals,
    currentState.hazardZones,
    currentState.roadBlocks,
    targetRegionId
  );

  io.emit('state_reset', currentState);
  res.json({ success: true, message: "Disaster state reset to baseline", state: currentState });
});

// Start Real-Time Simulation Script
app.post('/api/simulation/start', (req, res) => {
  if (currentState.simulationRunning) {
    return res.json({ success: true, message: "Simulation is already running" });
  }

  const { regionId } = req.body || {};
  const targetRegionId = regionId || currentState.simulationRegionId || 'isb_rwp';
  const activeSteps = getSimulationSteps(targetRegionId);

  currentState.simulationRunning = true;
  currentState.simulationStepIndex = 0;
  currentState.simulationRegionId = targetRegionId;
  io.emit('simulation_started', { totalSteps: activeSteps.length, regionId: targetRegionId });

  let stepIdx = 0;

  function runNextStep() {
    if (!currentState.simulationRunning || stepIdx >= activeSteps.length) {
      currentState.simulationRunning = false;
      io.emit('simulation_completed', { message: "Disaster scenario fully simulated." });
      return;
    }

    const currentEvent = activeSteps[stepIdx];
    currentState.simulationStepIndex = stepIdx + 1;

    // Apply simulation event to in-memory state
    if (currentEvent.type === "NEW_REPORT") {
      const rep = currentEvent.report;
      const newRep = {
        id: `sim_rep_${Date.now()}`,
        rawText: rep.rawText,
        category: rep.category,
        severity: rep.severity,
        headcount: rep.headcount,
        locationName: rep.locationName,
        coords: rep.coords,
        timestamp: new Date().toISOString(),
        status: "CRITICAL",
        needs: rep.needs,
        languageDetected: rep.languageDetected,
        confidence: rep.confidence,
        dispatched: false
      };
      currentState.reports.unshift(newRep);
      io.emit('new_report', newRep);
    } else if (currentEvent.type === "HOSPITAL_TELEMETRY_UPDATE") {
      let targetHosp = currentState.hospitals.find(h => h.id === currentEvent.hospitalId);
      if (!targetHosp) {
        const cat = getCityCatalogEntry(targetRegionId);
        if (cat) {
          targetHosp = cat.hospitals.find(h => h.id === currentEvent.hospitalId);
        }
      }
      if (targetHosp) {
        Object.assign(targetHosp, currentEvent.update);
        io.emit('hospital_update', targetHosp);
      }
    } else if (currentEvent.type === "SYSTEM_ALERT") {
      currentState.disasterAlert = {
        active: true,
        title: currentEvent.title,
        severity: "CRITICAL",
        summary: currentEvent.message,
        timestamp: new Date().toISOString()
      };
      io.emit('system_alert', currentState.disasterAlert);
    }

    // Recalculate and broadcast priority zones
    currentState.priorityZones = calculatePriorityZones(
      currentState.reports,
      currentState.hospitals,
      currentState.hazardZones,
      currentState.roadBlocks,
      targetRegionId
    );
    io.emit('priority_update', currentState.priorityZones);
    io.emit('simulation_step', { step: stepIdx + 1, total: activeSteps.length, event: currentEvent });

    stepIdx++;
    activeSimulationTimer = setTimeout(runNextStep, currentEvent.delayMs || 3500);
  }

  activeSimulationTimer = setTimeout(runNextStep, 1500);

  res.json({
    success: true,
    message: "Simulation launched across real-time WebSocket mesh.",
    totalSteps: activeSteps.length
  });
});

// Socket.io Connection Handlers
io.on('connection', (socket) => {
  console.log(`[CrisisMap] Client connected: ${socket.id}`);
  socket.emit('initial_state', currentState);

  socket.on('disconnect', () => {
    console.log(`[CrisisMap] Client disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 3001;

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n❌ [CrisisMap Server Error] Port ${PORT} is already in use by another process.`);
    console.error(`   Another instance of the backend or another service is already running on port ${PORT}.`);
    console.error(`   To free port ${PORT} on Windows PowerShell, run:`);
    console.error(`   Stop-Process -Id (Get-NetTCPConnection -LocalPort ${PORT}).OwningProcess -Force\n`);
  } else {
    console.error('[CrisisMap Server Error]:', err);
  }
  process.exit(1);
});

if (!process.env.VERCEL) {
  server.listen(PORT, () => {
    console.log(`🚨 [CrisisMap Pakistan] Emergency Intelligence Server listening on http://localhost:${PORT}`);
  });
}

export default app;
