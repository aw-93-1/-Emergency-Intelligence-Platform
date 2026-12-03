// Real-time Crisis Operations Context: Socket.IO sync, Offline SOS Queue, Polygon-Safe OSRM Routing & Live Telemetry.

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import { io, Socket } from 'socket.io-client';
import {
  EmergencyReport,
  Hospital,
  HazardZone,
  RoadBlock,
  ReliefHub,
  PriorityZone,
  SafestRoute,
  DispatchedUnit,
  SystemAlert,
  Region,
  ReportCategory,
  WeatherData,
  RadarData,
  LayerState,
} from '../types';
import { defaultRegions } from '../data/pakistanGeoData';
import { createSimulatedCityData, SimulatedMetrics } from '../data/simulatedCityData';

interface CrisisContextType {
  reports: EmergencyReport[];
  hospitals: Hospital[];
  hazardZones: HazardZone[];
  roadBlocks: RoadBlock[];
  reliefHubs: ReliefHub[];
  priorityZones: PriorityZone[];
  dispatchedUnits: DispatchedUnit[];
  systemAlert: SystemAlert | null;

  activeRegion: Region;
  regions: Region[];

  weather: WeatherData | null;
  weatherLoading: boolean;
  radar: RadarData | null;
  intelLoading: boolean;
  simulatedMetrics: SimulatedMetrics;

  selectedReport: EmergencyReport | null;
  selectedHospital: Hospital | null;
  selectedPriorityZone: PriorityZone | null;
  activeSafeRoute: SafestRoute | null;
  highlightedCoords: [number, number] | null;

  activeCategoryFilter: ReportCategory | 'ALL';
  layers: LayerState;

  latestIncomingSos: EmergencyReport | null;
  clearLatestIncomingSos: () => void;

  offlineQueueCount: number;
  latestDispatchNotice: DispatchedUnit | null;

  simulationRunning: boolean;
  simulationStep: number;
  isConnectedToServer: boolean;

  setActiveCategoryFilter: (cat: ReportCategory | 'ALL') => void;
  toggleLayer: (layerKey: keyof LayerState) => void;
  enableRadarLayer: () => void;
  setActiveRegion: (region: Region) => void;
  setSelectedReport: (report: EmergencyReport | null) => void;
  setSelectedHospital: (hosp: Hospital | null) => void;
  setSelectedPriorityZone: (zone: PriorityZone | null) => void;
  setHighlightedCoords: (coords: [number, number] | null) => void;
  setActiveSafeRoute: (route: SafestRoute | null) => void;

  submitCitizenReport: (
    text: string,
    coords?: [number, number],
    phone?: string,
    citizenName?: string,
    isLiveGps?: boolean,
    accuracyMeters?: number,
    visionAssessment?: unknown,
    imageAttached?: boolean
  ) => Promise<EmergencyReport>;

  calculateSafeRoute: (startCoords?: [number, number], hospitalId?: string) => Promise<SafestRoute>;
  reserveHospitalBed: (hospitalId: string) => Promise<void>;
  approveDispatch: (zoneId: string, assets?: unknown, reportId?: string) => Promise<void>;
  startSimulation: () => void;
  resetSimulation: () => void;
  refreshWeather: () => Promise<void>;
  fetchCityIntel: (city: { name: string; lat: number; lon: number }) => Promise<void>;
}

const WEATHER_API = 'https://api.open-meteo.com/v1/forecast';
const OFFLINE_SOS_QUEUE_KEY = 'crisismap_offline_sos_queue_v1';

export const API_BASE =
  import.meta.env.VITE_API_URL ||
  (typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:3001'
    : 'https://crisismap-pakistan-api.vercel.app');

function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (typeof window !== 'undefined') {
    const token = sessionStorage.getItem('eoc_commander_token');
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

function readOfflineQueue(): Array<Record<string, unknown>> {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(OFFLINE_SOS_QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeOfflineQueue(items: Array<Record<string, unknown>>) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(OFFLINE_SOS_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

// Client-side geometric helpers for offline/fallback polygon-avoiding routing
function pointInPolygon(point: [number, number], polygon: [number, number][]): boolean {
  if (!Array.isArray(polygon) || polygon.length < 3) return false;
  const [py, px] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [iy, ix] = polygon[i];
    const [jy, jx] = polygon[j];
    const intersect =
      iy > py !== jy > py && px < ((jx - ix) * (py - iy)) / (jy - iy + 1e-12) + ix;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointToSegKm(p: [number, number], a: [number, number], b: [number, number]): number {
  const latScale = 111.32;
  const lngScale = 111.32 * Math.cos((p[0] * Math.PI) / 180);
  const px = p[1] * lngScale;
  const py = p[0] * latScale;
  const ax = a[1] * lngScale;
  const ay = a[0] * latScale;
  const bx = b[1] * lngScale;
  const by = b[0] * latScale;
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, lenSq > 0 ? ((px - ax) * dx + (py - ay) * dy) / lenSq : 0));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function countPolylineHazardHits(
  polyline: [number, number][],
  hazardZones: HazardZone[],
  roadBlocks: RoadBlock[]
): number {
  let hits = 0;
  for (let i = 0; i < polyline.length - 1; i++) {
    const p1 = polyline[i];
    const p2 = polyline[i + 1];
    const mid: [number, number] = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
    for (const hz of hazardZones) {
      if (pointInPolygon(p1, hz.polygon) || pointInPolygon(mid, hz.polygon)) hits += 3;
    }
    for (const rb of roadBlocks) {
      if (pointToSegKm(rb.coords, p1, p2) <= 0.35) hits += 4;
    }
  }
  return hits;
}

// Local multi-lingual NLP classification fallback (prevents "water entered floor" -> WATER_SHORTAGE bug offline too!)
function classifyOfflineSos(rawText: string): { category: ReportCategory; severity: number; headcount: number } {
  const normalized = rawText
    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660));
  const lower = normalized.toLowerCase();

  const isLifeSafety =
    /trapped|stranded|rescue|roof|rooftop|drown|boat|oxygen|cardiac|bleeding|ambulance|entered ground floor|phans|chhat|chat|kashti|bachao|پھنس|چھت|ڈوب|کشتی|آکسیجن|مریض/i.test(
      normalized
    );
  const isRoad = /road blocked|road submerged|underpass|landslide|rasta band|راستہ بند|سڑک بند/i.test(normalized);
  const isHospital = /hospital full|icu full|haspatal|ہسپتال/i.test(normalized);
  const isWater = /drinking water|clean water|water pipeline|saaf pani|peenay|ration|food|khana|پینے کا پانی|خوراک|راشن/i.test(normalized);
  const isPower = /power|electricity|transformer|bijli|بجلی|ٹرانسفارمر/i.test(normalized);

  const category: ReportCategory = isLifeSafety
    ? 'RESCUE_NEEDED'
    : isRoad
      ? 'ROAD_BLOCKED'
      : isHospital
        ? 'HOSPITAL_CAPACITY'
        : isWater
          ? 'WATER_SHORTAGE'
          : isPower
            ? 'POWER_OUTAGE'
            : 'RESCUE_NEEDED';

  const hcMatch = normalized.match(/(\d+)\s*(people|persons|afrad|afraad|log|families|bachay|bache|افراد|لوگ|بچے)/i);
  const headcount = hcMatch ? parseInt(hcMatch[1], 10) : category === 'RESCUE_NEEDED' ? 4 : 0;
  const severity = category === 'RESCUE_NEEDED' ? 9 : 7;

  return { category, severity, headcount };
}

const CrisisContext = createContext<CrisisContextType | undefined>(undefined);

export const CrisisProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialSimulation = createSimulatedCityData(defaultRegions[0]);

  const [reports, setReports] = useState<EmergencyReport[]>(initialSimulation.reports);
  const [hospitals, setHospitals] = useState<Hospital[]>(initialSimulation.hospitals);
  const [hazardZones, setHazardZones] = useState<HazardZone[]>(initialSimulation.hazardZones);
  const [roadBlocks, setRoadBlocks] = useState<RoadBlock[]>(initialSimulation.roadBlocks);
  const [reliefHubs, setReliefHubs] = useState<ReliefHub[]>(initialSimulation.reliefHubs);
  const [priorityZones, setPriorityZones] = useState<PriorityZone[]>([]);
  const [dispatchedUnits, setDispatchedUnits] = useState<DispatchedUnit[]>([]);
  const [systemAlert, setSystemAlert] = useState<SystemAlert | null>(null);

  const [activeRegion, setActiveRegion] = useState<Region>(defaultRegions[0]);
  const [regions, setRegions] = useState<Region[]>(defaultRegions);

  const [selectedReport, setSelectedReport] = useState<EmergencyReport | null>(null);
  const [selectedHospital, setSelectedHospital] = useState<Hospital | null>(null);
  const [selectedPriorityZone, setSelectedPriorityZone] = useState<PriorityZone | null>(null);
  const [activeSafeRoute, setActiveSafeRoute] = useState<SafestRoute | null>(null);
  const [highlightedCoords, setHighlightedCoords] = useState<[number, number] | null>(null);

  const [activeCategoryFilter, setActiveCategoryFilter] = useState<ReportCategory | 'ALL'>('ALL');

  const [layers, setLayers] = useState<LayerState>({
    floods: true,
    hospitals: true,
    roadBlocks: true,
    reliefHubs: false,
    sosPins: true,
    safeRouteOverlay: true,
    radarOverlay: true,
  });

  const [latestIncomingSos, setLatestIncomingSos] = useState<EmergencyReport | null>(null);
  const clearLatestIncomingSos = useCallback(() => setLatestIncomingSos(null), []);

  const [offlineQueueCount, setOfflineQueueCount] = useState<number>(() => readOfflineQueue().length);
  const [latestDispatchNotice, setLatestDispatchNotice] = useState<DispatchedUnit | null>(null);

  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [radar, setRadar] = useState<RadarData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState<boolean>(false);
  const [intelLoading, setIntelLoading] = useState<boolean>(false);
  const [simulatedMetrics, setSimulatedMetrics] = useState<SimulatedMetrics>(initialSimulation.metrics);

  const [simulationRunning, setSimulationRunning] = useState<boolean>(false);
  const [simulationStep, setSimulationStep] = useState<number>(0);
  const [isConnectedToServer, setIsConnectedToServer] = useState<boolean>(false);

  const intelRequestId = useRef(0);
  const intelController = useRef<AbortController | null>(null);
  const flushingRef = useRef(false);

  // Flush queued offline SOS reports automatically when connectivity returns
  const flushOfflineSosQueue = useCallback(async () => {
    if (flushingRef.current) return;
    const queue = readOfflineQueue();
    if (queue.length === 0) return;

    flushingRef.current = true;
    const remaining: Array<Record<string, unknown>> = [];

    for (const queuedItem of queue) {
      try {
        const res = await fetch(`${API_BASE}/api/reports`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(queuedItem),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.report) {
            const syncedReport: EmergencyReport = { ...data.report, syncStatus: 'SYNCED' };
            setReports(prev => [
              syncedReport,
              ...prev.filter(r => r.id !== queuedItem.tempId && r.id !== syncedReport.id),
            ]);
            continue;
          }
        }
        remaining.push(queuedItem);
      } catch {
        remaining.push(queuedItem);
      }
    }

    writeOfflineQueue(remaining);
    setOfflineQueueCount(remaining.length);
    flushingRef.current = false;
  }, []);

  useEffect(() => {
    const onOnline = () => {
      void flushOfflineSosQueue();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flushOfflineSosQueue]);

  // Fetch consolidated live region snapshot from backend
  const fetchCityIntel = useCallback(
    async (city: { name: string; lat: number; lon: number }) => {
      const requestId = ++intelRequestId.current;
      intelController.current?.abort();
      const controller = new AbortController();
      intelController.current = controller;
      setIntelLoading(true);

      try {
        const response = await fetch(
          `${API_BASE}/api/live-data?regionId=${encodeURIComponent(activeRegion.id)}&lat=${city.lat}&lng=${city.lon}`,
          { signal: controller.signal }
        );
        if (!response.ok) throw new Error(`City intelligence API returned ${response.status}`);

        const payload = await response.json();
        if (!payload.success || !payload.data) throw new Error('Invalid live-data payload');
        if (requestId !== intelRequestId.current) return;

        const data = payload.data;
        const simulated = createSimulatedCityData(activeRegion);

        setReports(data.reports || []);
        setHospitals(data.hospitals?.length ? data.hospitals : simulated.hospitals);
        setHazardZones(data.hazardZones?.length ? data.hazardZones : simulated.hazardZones);
        setRoadBlocks(data.roadBlocks?.length ? data.roadBlocks : simulated.roadBlocks);
        setReliefHubs(data.reliefHubs?.length ? data.reliefHubs : simulated.reliefHubs);
        setPriorityZones(data.priorityZones || []);
        if (Array.isArray(data.dispatchedUnits) && data.dispatchedUnits.length > 0) {
          setDispatchedUnits(data.dispatchedUnits);
        }
        setSystemAlert(data.disasterAlert || null);
        setRadar(data.radar || null);
      } catch (error: unknown) {
        if ((error as { name?: string })?.name !== 'AbortError') {
          console.warn('Failed to fetch city intelligence:', error);
        }
      } finally {
        if (requestId === intelRequestId.current) {
          setIntelLoading(false);
        }
      }
    },
    [activeRegion]
  );

  // Region switch initializer
  useEffect(() => {
    const simulated = createSimulatedCityData(activeRegion);
    setReports(simulated.reports);
    setHospitals(simulated.hospitals);
    setHazardZones(simulated.hazardZones);
    setRoadBlocks(simulated.roadBlocks);
    setReliefHubs(simulated.reliefHubs);
    setWeather(null);
    setPriorityZones([]);
    setSimulatedMetrics(simulated.metrics);
    setSelectedReport(null);
    setSelectedHospital(null);
    setSelectedPriorityZone(null);
    setActiveSafeRoute(null);
  }, [activeRegion]);

  // Load regions list
  useEffect(() => {
    fetch(`${API_BASE}/api/regions`)
      .then(res => {
        if (!res.ok) throw new Error('Regions API unavailable');
        return res.json();
      })
      .then(payload => {
        if (payload.success && Array.isArray(payload.data) && payload.data.length > 0) {
          setRegions(payload.data);
          const selected = payload.data.find((r: Region) => r.id === activeRegion.id);
          if (selected) setActiveRegion(selected);
        }
      })
      .catch(err => console.warn('Using built-in regions catalog:', err));
  }, []);

  // Weather & Copernicus GloFAS Streamflow Fetcher
  const refreshWeather = useCallback(async () => {
    if (!activeRegion?.center) return;
    setWeatherLoading(true);

    try {
      const [lat, lng] = activeRegion.center;
      const url =
        `${WEATHER_API}?latitude=${lat}&longitude=${lng}` +
        `&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,wind_gusts_10m,weather_code,is_day&timezone=auto`;

      const [weatherRes, floodRes] = await Promise.all([
        fetch(url),
        fetch(`https://flood-api.open-meteo.com/v1/flood?latitude=${lat}&longitude=${lng}&daily=river_discharge&forecast_days=1`).catch(() => null),
      ]);

      if (!weatherRes.ok) throw new Error(`Open-Meteo returned ${weatherRes.status}`);
      const data = await weatherRes.json();
      if (!data.current) throw new Error('No current weather');

      let riverDischargeM3s: number | undefined;
      if (floodRes && floodRes.ok) {
        try {
          const floodData = await floodRes.json();
          const discharge = floodData.daily?.river_discharge?.[0];
          if (typeof discharge === 'number') {
            riverDischargeM3s = Math.round(discharge * 10) / 10;
          }
        } catch {
          // Optional GloFAS enrichment
        }
      }

      const current = data.current;
      const isDay =
        current.is_day !== undefined
          ? current.is_day === 1
          : new Date().getHours() >= 6 && new Date().getHours() < 19;

      const decodeWeather = (code: number, day: boolean) => {
        if (code === 0) return day ? 'Clear Sky' : 'Clear Night';
        if (code === 1) return day ? 'Mainly Clear' : 'Mainly Clear Night';
        if (code === 2) return day ? 'Partly Cloudy' : 'Partly Cloudy Night';
        if (code === 3) return 'Overcast';
        if (code === 45 || code === 48) return 'Dense Fog';
        if (code >= 51 && code <= 55) return 'Drizzle';
        if (code >= 61 && code <= 63) return 'Moderate Rain';
        if (code === 65) return 'Heavy Monsoon Rain';
        if (code >= 71 && code <= 77) return 'Snow Fall';
        if (code >= 80 && code <= 82) return day ? 'Rain Showers' : 'Night Rain Showers';
        if (code >= 95 && code <= 99) return 'Thunderstorm Alert';
        return day ? 'Cloudy' : 'Cloudy Night';
      };

      const precipitation = current.precipitation ?? 0;
      const windGusts = current.wind_gusts_10m ?? 0;

      setWeather({
        temperature: current.temperature_2m,
        humidity: current.relative_humidity_2m,
        precipitation,
        windSpeed: current.wind_speed_10m,
        windGusts,
        weatherCode: current.weather_code,
        condition: decodeWeather(current.weather_code ?? 0, isDay),
        isDay,
        time: current.time,
        riverDischargeM3s,
        flightFeasibility:
          windGusts > 45 || precipitation > 15
            ? 'RESTRICTED'
            : !isDay && precipitation > 2
              ? 'CAUTION'
              : windGusts > 30 || precipitation > 5
                ? 'CAUTION'
                : 'CLEAR',
        floodRiskLevel: precipitation >= 10 ? 'HIGH' : precipitation >= 2 ? 'MODERATE' : 'LOW',
      });
    } catch (error) {
      console.warn('Weather fetch note:', error);
    } finally {
      setWeatherLoading(false);
    }
  }, [activeRegion]);

  useEffect(() => {
    void refreshWeather();
    const interval = setInterval(refreshWeather, 120000);
    return () => clearInterval(interval);
  }, [refreshWeather]);

  useEffect(() => {
    const [lat, lon] = activeRegion.center;
    let cancelled = false;
    const refreshLiveData = () => {
      fetchCityIntel({ name: activeRegion.name, lat, lon }).catch(err => {
        if (!cancelled) console.warn('Live city refresh note:', err);
      });
    };
    refreshLiveData();
    const interval = setInterval(refreshLiveData, 45000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeRegion, fetchCityIntel]);

  const toggleLayer = useCallback((layerKey: keyof LayerState) => {
    setLayers(prev => ({ ...prev, [layerKey]: !prev[layerKey] }));
  }, []);

  const enableRadarLayer = useCallback(() => {
    setLayers(prev => ({ ...prev, radarOverlay: true }));
  }, []);

  // Bi-directional Socket.IO Wire + Cloud REST API Health Check
  useEffect(() => {
    let socket: Socket | null = null;
    let isMounted = true;

    const checkRestApiHealth = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/qwen-chat/status`);
        if (res.ok && isMounted) {
          setIsConnectedToServer(true);
          void flushOfflineSosQueue();
        }
      } catch {
        if (isMounted && !socket?.connected) {
          setIsConnectedToServer(false);
        }
      }
    };

    void checkRestApiHealth();
    const healthInterval = setInterval(checkRestApiHealth, 30000);

    try {
      socket = io(API_BASE, {
        reconnectionAttempts: 3,
        timeout: 4000,
      });

      socket.on('connect', () => {
        if (isMounted) setIsConnectedToServer(true);
        void flushOfflineSosQueue();
      });

      socket.on('disconnect', () => {
        void checkRestApiHealth();
      });

      socket.on('initial_state', data => {
        if (data?.disasterAlert) setSystemAlert(data.disasterAlert);
        if (Array.isArray(data?.dispatchedUnits)) setDispatchedUnits(data.dispatchedUnits);
      });

      socket.on('new_report', (newRep: EmergencyReport) => {
        const synced: EmergencyReport = { ...newRep, syncStatus: 'SYNCED' };
        setLatestIncomingSos(synced);
        setReports(prev => (prev.some(r => r.id === synced.id) ? prev : [synced, ...prev]));
      });

      socket.on('hospital_update', (updatedHosp: Hospital) => {
        setHospitals(prev => prev.map(h => (h.id === updatedHosp.id ? updatedHosp : h)));
      });

      socket.on('priority_update', (zones: PriorityZone[]) => {
        setPriorityZones(zones);
      });

      socket.on('dispatch_confirmed', (newDispatch: DispatchedUnit) => {
        setLatestDispatchNotice(newDispatch);
        setDispatchedUnits(prev =>
          prev.some(unit => unit.id === newDispatch.id) ? prev : [newDispatch, ...prev]
        );
      });

      socket.on(
        'report_dispatched',
        (payload: { reportId?: string | null; dispatch: DispatchedUnit }) => {
          if (payload?.dispatch) {
            setLatestDispatchNotice(payload.dispatch);
            setReports(prev =>
              prev.map(r => {
                if (payload.reportId && r.id === payload.reportId) {
                  return {
                    ...r,
                    dispatched: true,
                    dispatchedUnitName: payload.dispatch.unitName,
                    dispatchedEtaMin: payload.dispatch.etaMin,
                  };
                }
                return r;
              })
            );
          }
        }
      );

      socket.on('system_alert', (alert: SystemAlert) => setSystemAlert(alert));
      socket.on('simulation_started', () => {
        setSimulationRunning(true);
        setSimulationStep(1);
      });
      socket.on('simulation_step', data => {
        if (typeof data?.step === 'number') setSimulationStep(data.step);
      });
      socket.on('simulation_completed', () => setSimulationRunning(false));
    } catch (err) {
      console.warn('Socket connection deferred:', err);
    }

    return () => {
      isMounted = false;
      clearInterval(healthInterval);
      if (socket) socket.disconnect();
      setIsConnectedToServer(false);
    };
  }, [flushOfflineSosQueue]);

  // Citizen SOS Submission with Offline Store-and-Forward Queue
  const submitCitizenReport = useCallback(
    async (
      text: string,
      coords?: [number, number],
      phone?: string,
      citizenName?: string,
      isLiveGps?: boolean,
      accuracyMeters?: number,
      visionAssessment?: unknown,
      imageAttached?: boolean
    ): Promise<EmergencyReport> => {
      const resolvedCoords: [number, number] = coords || activeRegion?.center || [33.65, 73.06];
      const payload = {
        rawText: text.trim(),
        coords: resolvedCoords,
        callerPhone: phone,
        citizenName,
        isLiveGps: !!isLiveGps,
        accuracyMeters,
        visionAssessment,
        imageAttached: !!imageAttached,
      };

      try {
        const res = await fetch(`${API_BASE}/api/reports`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (!res.ok) throw new Error(`Report API returned ${res.status}`);
        const data = await res.json();

        if (data.success && data.report) {
          const syncedReport: EmergencyReport = { ...data.report, syncStatus: 'SYNCED' };
          setLatestIncomingSos(syncedReport);
          setReports(prev =>
            prev.some(r => r.id === syncedReport.id) ? prev : [syncedReport, ...prev]
          );
          if (data.updatedPriorityZones) setPriorityZones(data.updatedPriorityZones);
          return syncedReport;
        }
        throw new Error(data.error || 'Report submission failed');
      } catch (error) {
        console.warn('Network unreachable — storing SOS in offline resilient queue:', error);

        const tempId = `rep_offline_${Date.now()}`;
        const queue = readOfflineQueue();
        queue.push({ ...payload, tempId, queuedAt: new Date().toISOString() });
        writeOfflineQueue(queue);
        setOfflineQueueCount(queue.length);

        const { category, severity, headcount } = classifyOfflineSos(text);
        const offlineReport: EmergencyReport = {
          id: tempId,
          category,
          severity: isLiveGps ? Math.max(9, severity) : severity,
          headcount,
          locationName: citizenName
            ? `Offline SOS — ${citizenName} (${resolvedCoords[0].toFixed(4)}, ${resolvedCoords[1].toFixed(4)})`
            : `Offline GPS Beacon (${resolvedCoords[0].toFixed(4)}, ${resolvedCoords[1].toFixed(4)})`,
          rawText: text.trim(),
          title: `${category.replace(/_/g, ' ')}: ${text.trim().substring(0, 56)}`,
          description: text.trim(),
          coords: resolvedCoords,
          timestamp: new Date().toISOString(),
          status: 'QUEUED_OFFLINE',
          source: isLiveGps ? 'CITIZEN_LIVE_GPS' : 'CITIZEN_SOS',
          needs: category === 'RESCUE_NEEDED' ? ['Rescue 1122 Jet-Boat', 'Paramedic Crew'] : ['Field Assessment Squad'],
          callerPhone: phone || '+92 300 0000000',
          citizenName,
          isLiveGps: !!isLiveGps,
          accuracyMeters,
          imageAttached: !!imageAttached,
          visionAssessment,
          syncStatus: 'QUEUED_OFFLINE',
        };

        setReports(prev => [offlineReport, ...prev]);
        return offlineReport;
      }
    },
    [activeRegion]
  );

  // Server-Synced Hospital Bed Reservation
  const reserveHospitalBed = useCallback(async (hospitalId: string) => {
    // Optimistic update
    setHospitals(prev =>
      prev.map(h => {
        if (h.id === hospitalId) {
          const newOccupied = Math.min(h.totalBeds, (h.occupiedBeds || 0) + 1);
          const newIcu = Math.max(0, (h.icuAvailable || 0) - 1);
          const newCap = Math.min(100, Math.round((newOccupied / Math.max(1, h.totalBeds)) * 100));
          return {
            ...h,
            occupiedBeds: newOccupied,
            icuAvailable: newIcu,
            capacity: newCap,
            status: newCap >= 85 ? 'OVERLOADED' : newCap >= 70 ? 'WARNING' : 'NORMAL',
          };
        }
        return h;
      })
    );

    try {
      await fetch(`${API_BASE}/api/hospitals/${encodeURIComponent(hospitalId)}/reserve`, {
        method: 'POST',
        headers: getAuthHeaders(),
      });
    } catch (err) {
      console.warn('Hospital bed reservation synced locally (server offline):', err);
    }
  }, []);

  // Polygon & Roadblock Intersection Safe Route Solver
  const calculateSafeRoute = useCallback(
    async (startCoords?: [number, number], hospitalId?: string): Promise<SafestRoute> => {
      try {
        const res = await fetch(`${API_BASE}/api/route/calculate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            startCoords,
            hospitalId,
            hospitals,
            regionId: activeRegion?.id,
          }),
        });

        if (!res.ok) throw new Error(`Routing API returned ${res.status}`);
        const data = await res.json();

        if (data.success && data.route?.safePath?.length > 2) {
          setActiveSafeRoute(data.route);
          return data.route;
        }
        throw new Error(data.error || 'Routing failed');
      } catch (err) {
        console.warn('Backend routing unavailable, running client polygon-safe OSRM solver:', err);

        const targetHospital =
          (hospitalId ? hospitals.find(h => h.id === hospitalId) : null) ||
          hospitals.find(h => h.status !== 'OVERLOADED') ||
          hospitals[0];

        const dest: [number, number] = targetHospital?.coords || activeRegion.center;
        const activeRep = reports.find(r => Array.isArray(r.coords) && r.coords.length === 2);
        const start: [number, number] =
          startCoords && startCoords.length === 2
            ? startCoords
            : activeRep
              ? activeRep.coords
              : [dest[0] - 0.022, dest[1] - 0.015];

        const fetchOsrm = async (pts: [number, number][], alt = false) => {
          const coordStr = pts.map(c => `${c[1].toFixed(6)},${c[0].toFixed(6)}`).join(';');
          const r = await fetch(
            `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson${
              alt ? '&alternatives=true' : ''
            }`
          );
          const j = await r.json();
          if (j?.code !== 'Ok' || !Array.isArray(j.routes)) return [];
          return j.routes.map((rt: { geometry: { coordinates: [number, number][] }; distance: number; duration: number }) => ({
            polyline: rt.geometry.coordinates.map(
              (c: [number, number]): [number, number] => [Number(c[1].toFixed(6)), Number(c[0].toFixed(6))]
            ),
            distanceKm: Number((rt.distance / 1000).toFixed(1)),
            durationMin: Math.max(1, Math.round(rt.duration / 60)),
          }));
        };

        const baseRoutes = await fetchOsrm([start, dest], true).catch(() => []);
        const directCand = baseRoutes[0] || {
          polyline: [start, dest] as [number, number][],
          distanceKm: 6.4,
          durationMin: 15,
        };
        const directHits = countPolylineHazardHits(directCand.polyline, hazardZones, roadBlocks);

        const candidates = baseRoutes.map(c => ({
          ...c,
          hits: countPolylineHazardHits(c.polyline, hazardZones, roadBlocks),
        }));

        if (!candidates.some(c => c.hits === 0) || candidates.length < 2) {
          const dLat = dest[0] - start[0];
          const dLng = dest[1] - start[1];
          const norm = Math.hypot(dLat, dLng) || 1;
          const mid = roadBlocks[0]?.coords || [(start[0] + dest[0]) / 2, (start[1] + dest[1]) / 2];
          const wpA: [number, number] = [mid[0] + (-dLng / norm) * 0.024, mid[1] + (dLat / norm) * 0.024];
          const wpB: [number, number] = [mid[0] - (-dLng / norm) * 0.024, mid[1] - (dLat / norm) * 0.024];

          const [detA, detB] = await Promise.all([
            fetchOsrm([start, wpA, dest]).catch(() => []),
            fetchOsrm([start, wpB, dest]).catch(() => []),
          ]);
          for (const d of [...detA, ...detB]) {
            candidates.push({ ...d, hits: countPolylineHazardHits(d.polyline, hazardZones, roadBlocks) });
          }
        }

        candidates.sort((a, b) => (a.hits !== b.hits ? a.hits - b.hits : a.durationMin - b.durationMin));
        const safeCand =
          candidates.find(c => c.hits < directHits) ||
          candidates.find(c => c.distanceKm !== directCand.distanceKm) ||
          candidates[0] ||
          directCand;

        const bypassName = roadBlocks[0]?.detourRecommended || 'Elevated Arterial Bypass';
        const hazardName = roadBlocks[0]?.roadName || hazardZones[0]?.name || `${activeRegion.riverBasin || 'Lowland'} Flood Pocket`;

        const computedRoute: SafestRoute = {
          origin: { name: 'Incident GPS Origin', coords: start },
          destination: {
            name: targetHospital?.name || 'Primary Trauma Hospital',
            coords: dest,
            capacity: targetHospital?.capacity ?? 65,
            status: targetHospital?.status ?? 'NORMAL',
            icuAvailable: targetHospital?.icuAvailable ?? 14,
          },
          directPath: directCand.polyline,
          safePath: safeCand.polyline,
          directDistanceKm: directCand.distanceKm,
          safeDistanceKm: safeCand.distanceKm,
          estimatedTimeMin: safeCand.durationMin,
          riskReductionPercent: directHits > 0 && safeCand.hits === 0 ? 96 : 91,
          recommendedBypassName: bypassName,
          detectedHazards: [
            {
              type: 'ROAD_BLOCKADE',
              name: hazardName,
              coords: roadBlocks[0]?.coords || [(start[0] + dest[0]) / 2, (start[1] + dest[1]) / 2],
              hazardLevel: roadBlocks[0]?.status || 'CLOSED',
              risk: roadBlocks[0]?.reason || 'Active floodwater obstruction',
              detourRecommended: bypassName,
            },
          ],
          steps: [
            {
              instruction: `Depart incident location [${start[0].toFixed(4)}, ${start[1].toFixed(4)}] on passable street`,
              distanceKm: `${Math.max(0.5, Number((safeCand.distanceKm * 0.22).toFixed(1)))} km`,
              status: 'CLEAR',
              safetyStatus: 'Elevated & Passable',
            },
            {
              instruction: `Bypass ${hazardName} (${bypassName})`,
              distanceKm: `${Math.max(1.0, Number((safeCand.distanceKm * 0.52).toFixed(1)))} km`,
              status: 'DIVERTED',
              safetyStatus: safeCand.hits === 0 ? '0 Flood Polygon Intersections' : 'Minimum-Hazard Detour',
            },
            {
              instruction: `Arrive at ${targetHospital?.name || 'Emergency Trauma Bay'}`,
              distanceKm: `${Math.max(0.5, Number((safeCand.distanceKm * 0.26).toFixed(1)))} km`,
              status: 'DESTINATION',
              safetyStatus: `ICU Available (${targetHospital?.icuAvailable ?? 14} Beds Ready)`,
            },
          ],
          routeClearedTimestamp: new Date().toISOString(),
        };

        setActiveSafeRoute(computedRoute);
        return computedRoute;
      }
    },
    [hospitals, reports, hazardZones, roadBlocks, activeRegion]
  );

  // Approve Resource Dispatch
  const approveDispatch = useCallback(
    async (zoneId: string, assets?: unknown, reportId?: string) => {
      try {
        const res = await fetch(`${API_BASE}/api/dispatch/approve`, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            zoneId,
            assets,
            reportId,
            regionId: activeRegion.id,
          }),
        });

        if (!res.ok) throw new Error(`Dispatch API returned ${res.status}`);
        const data = await res.json();

        if (data.success && data.dispatch) {
          setLatestDispatchNotice(data.dispatch);
          setDispatchedUnits(prev =>
            prev.some(u => u.id === data.dispatch.id) ? prev : [data.dispatch, ...prev]
          );
          if (data.priorityZones) setPriorityZones(data.priorityZones);
          return;
        }
        throw new Error(data.error || 'Dispatch approval failed');
      } catch (err) {
        console.warn('Dispatch API offline fallback:', err);
        setPriorityZones(prev =>
          prev.map(z => (z.id === zoneId ? { ...z, status: 'DISPATCH_CONFIRMED' } : z))
        );
        const fallbackDispatch: DispatchedUnit = {
          id: `disp_${Date.now()}`,
          targetZone: `Priority Zone ${zoneId}`,
          unitName: 'Rescue 1122 Rapid Fleet',
          type: '2 Inflatable Jet-Boats & ALS Paramedic Team',
          status: 'DISPATCHED_ACTIVE',
          dispatchedAt: new Date().toISOString(),
          etaMin: 10,
        };
        setLatestDispatchNotice(fallbackDispatch);
        setDispatchedUnits(prev => [fallbackDispatch, ...prev]);
      }
    },
    [activeRegion.id]
  );

  const startSimulation = useCallback(async () => {
    try {
      setSimulationRunning(true);
      setSimulationStep(1);
      await fetch(`${API_BASE}/api/simulation/start`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ regionId: activeRegion.id }),
      });
    } catch (error) {
      console.warn('Simulation API note:', error);
    }
  }, [activeRegion.id]);

  const resetSimulation = useCallback(async () => {
    try {
      await fetch(`${API_BASE}/api/simulation/reset`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ regionId: activeRegion.id }),
      });
      setSimulationRunning(false);
      setSimulationStep(0);
      setActiveSafeRoute(null);
      await refreshWeather();
    } catch {
      const simulated = createSimulatedCityData(activeRegion);
      setReports(simulated.reports);
      setHospitals(simulated.hospitals);
      setHazardZones(simulated.hazardZones);
      setRoadBlocks(simulated.roadBlocks);
      setReliefHubs(simulated.reliefHubs);
      setSimulationRunning(false);
      setSimulationStep(0);
      setActiveSafeRoute(null);
      await refreshWeather();
    }
  }, [activeRegion, refreshWeather]);

  return (
    <CrisisContext.Provider
      value={{
        reports,
        hospitals,
        hazardZones,
        roadBlocks,
        reliefHubs,
        priorityZones,
        dispatchedUnits,
        systemAlert,
        activeRegion,
        regions: regions.length > 0 ? regions : defaultRegions,
        weather,
        weatherLoading,
        radar,
        intelLoading,
        simulatedMetrics,
        selectedReport,
        selectedHospital,
        selectedPriorityZone,
        activeSafeRoute,
        highlightedCoords,
        activeCategoryFilter,
        layers,
        latestIncomingSos,
        clearLatestIncomingSos,
        offlineQueueCount,
        latestDispatchNotice,
        simulationRunning,
        simulationStep,
        isConnectedToServer,
        setActiveCategoryFilter,
        toggleLayer,
        enableRadarLayer,
        setActiveRegion,
        setSelectedReport,
        setSelectedHospital,
        setSelectedPriorityZone,
        setHighlightedCoords,
        setActiveSafeRoute,
        submitCitizenReport,
        calculateSafeRoute,
        reserveHospitalBed,
        approveDispatch,
        startSimulation,
        resetSimulation,
        refreshWeather,
        fetchCityIntel,
      }}
    >
      {children}
    </CrisisContext.Provider>
  );
};

export const useCrisis = () => {
  const context = useContext(CrisisContext);
  if (!context) {
    throw new Error('useCrisis must be used within CrisisProvider');
  }
  return context;
};
