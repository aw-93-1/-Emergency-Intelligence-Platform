import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_FILE = process.env.VERCEL
  ? '/tmp/emergency_db.json'
  : path.join(__dirname, '..', 'data', 'emergency_db.json');

export class EmergencyDatabase {
  constructor() {
    this.dbPath = DB_FILE;
    this.isInitialized = false;
    this._writeQueue = Promise.resolve();
    this.lastWriteAt = null;
  }

  exists() {
    return fs.existsSync(this.dbPath);
  }

  init(defaultState) {
    try {
      if (this.exists()) {
        const raw = fs.readFileSync(this.dbPath, 'utf8');
        const parsed = JSON.parse(raw);
        this.isInitialized = true;
        return {
          ...defaultState,
          ...parsed,
          reports: Array.isArray(parsed.reports) ? parsed.reports : defaultState.reports,
          hospitals: Array.isArray(parsed.hospitals) ? parsed.hospitals : defaultState.hospitals,
          dispatchedUnits: Array.isArray(parsed.dispatchedUnits) ? parsed.dispatchedUnits : defaultState.dispatchedUnits
        };
      } else {
        this.save(defaultState);
        this.isInitialized = true;
        return defaultState;
      }
    } catch (err) {
      console.warn('[CrisisMap Database] Fallback to default state due to read error:', err.message);
      return defaultState;
    }
  }

  save(state) {
    const snapshot = {
      version: '2.0.0',
      lastUpdated: new Date().toISOString(),
      activeRegion: state.activeRegion,
      hospitals: state.hospitals,
      hazardZones: state.hazardZones,
      roadBlocks: state.roadBlocks,
      reliefHubs: state.reliefHubs,
      reports: state.reports,
      priorityZones: state.priorityZones,
      dispatchedUnits: state.dispatchedUnits || [],
      disasterAlert: state.disasterAlert
    };

    const serialized = JSON.stringify(snapshot, null, 2);
    const dir = path.dirname(this.dbPath);
    const tempPath = `${this.dbPath}.${process.pid}.tmp`;

    this._writeQueue = this._writeQueue
      .then(async () => {
        await fsp.mkdir(dir, { recursive: true });
        await fsp.writeFile(tempPath, serialized, 'utf8');
        try {
          await fsp.rename(tempPath, this.dbPath);
        } catch {
          await fsp.writeFile(this.dbPath, serialized, 'utf8');
          await fsp.unlink(tempPath).catch(() => {});
        }
        this.lastWriteAt = snapshot.lastUpdated;
      })
      .catch(err => {
        console.error('[CrisisMap Database] Async write error:', err.message);
      });

    return true;
  }

  insertReport(state, newReport) {
    if (!Array.isArray(state.reports)) state.reports = [];
    state.reports.unshift(newReport);
    this.save(state);
  }

  updateHospital(state, hospitalId, updates) {
    if (!Array.isArray(state.hospitals)) return null;
    const idx = state.hospitals.findIndex(h => h.id === hospitalId);
    if (idx !== -1) {
      state.hospitals[idx] = { ...state.hospitals[idx], ...updates };
      this.save(state);
      return state.hospitals[idx];
    }
    return null;
  }

  getStatus(state) {
    return {
      persistent: true,
      engine: 'Serialized Async Atomic JSON Store (Non-Blocking)',
      dbLocation: this.dbPath,
      existsOnDisk: this.exists(),
      reportsCount: state.reports?.length || 0,
      hospitalsCount: state.hospitals?.length || 0,
      priorityZonesCount: state.priorityZones?.length || 0,
      dispatchedUnitsCount: state.dispatchedUnits?.length || 0,
      lastUpdated: this.lastWriteAt || new Date().toISOString()
    };
  }
}

export const emergencyDb = new EmergencyDatabase();
