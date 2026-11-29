// src/types.ts
// Strict TypeScript data models for CrisisMap Pakistan (no wildcard [key: string]: any loopholes).

export type ReportCategory =
  | 'RESCUE_NEEDED'
  | 'ROAD_BLOCKED'
  | 'HOSPITAL_CAPACITY'
  | 'WATER_SHORTAGE'
  | 'POWER_OUTAGE'
  | 'GENERAL_ALERT'
  | 'OTHER';

export interface EmergencyReport {
  id: string;
  category: ReportCategory;
  severity: number;
  rawText: string;
  locationName: string;
  coords: [number, number];
  type?: string;
  title?: string;
  description?: string;
  location?: string;
  source?: string;
  lat?: number;
  lon?: number;
  headcount: number;
  needs?: string[];
  languageDetected?: string;
  timestamp?: string;
  status?: string;
  confidence?: number;
  dispatched?: boolean;
  dispatchedUnitName?: string;
  dispatchedEtaMin?: number;
  callerPhone?: string;
  citizenName?: string;
  isLiveGps?: boolean;
  accuracyMeters?: number;
  imageAttached?: boolean;
  visionAssessment?: unknown;
  aiEngine?: string;
  syncStatus?: 'SYNCED' | 'QUEUED_OFFLINE';
  sourceUrl?: string;
}

export interface Hospital {
  id: string;
  name: string;
  location: string;
  address?: string;
  coords: [number, number];
  totalBeds: number;
  occupiedBeds: number;
  capacity: number;
  icuAvailable: number;
  bloodBankUnits?: number;
  powerBackup: string;
  status: 'NORMAL' | 'OVERLOADED' | 'WARNING';
  acceptingEmergencies: boolean;
  phone: string;
  source?: string;
}

export interface HazardZone {
  id: string;
  type: string;
  name: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  waterDepthMeters?: number;
  status: string;
  polygon: [number, number][];
  description?: string;
  source?: string;
}

export interface RoadBlock {
  id: string;
  roadName: string;
  coords: [number, number];
  status: string;
  reason: string;
  clearingEta?: string;
  detourRecommended: string;
  description?: string;
  source?: string;
}

export interface ReliefHub {
  id: string;
  name: string;
  coords: [number, number];
  waterAvailable?: boolean;
  type?: string;
  status?: string;
  managedBy?: string;
  drinkingWaterLiters?: number;
  foodPackets?: number;
  rescueBoats?: number;
  source?: string;
}

export interface DispatchRecommendation {
  boats?: number;
  helicopters?: number;
  waterBowsersLiters?: number;
  medicalTeams?: number;
  emergencyRations?: number;
  unitName?: string;
  type?: string;
}

export interface PriorityZone {
  id: string;
  name?: string;
  affectedPeople?: number;
  hospitalsOverloaded?: number;
  waterReported?: boolean;
  roadAccessibility: string;
  rank: number;
  zoneName: string;
  subDistricts?: string[];
  centerCoords: [number, number];
  affectedPeopleCount: number;
  overloadedHospitalsCount: number;
  waterShortageReported: boolean;
  powerOutageReported?: boolean;
  accessibilityScore?: number;
  urgencyScore: number;
  riskLevel?: string;
  recommendedDispatch?: DispatchRecommendation;
  status: string;
  keySummary?: string;
  actionPlan?: string[];
}

export interface RouteLocation {
  name: string;
  coords: [number, number];
  capacity?: number;
  status?: string;
  icuAvailable?: number;
}

export interface RouteStep {
  instruction: string;
  distanceKm: string;
  status: string;
  safetyStatus?: string;
}

export interface DetectedHazard {
  type: string;
  name: string;
  coords: [number, number];
  hazardLevel?: string;
  risk?: string;
  detourRecommended?: string;
}

export interface SafestRoute {
  id?: string;
  origin: RouteLocation;
  destination: RouteLocation;
  directPath: [number, number][];
  safePath: [number, number][];
  waypoints?: [number, number][];
  distanceMeters?: number;
  durationSeconds?: number;
  directDistanceKm: number;
  safeDistanceKm: number;
  estimatedTimeMin: number;
  riskReductionPercent: number;
  directHazardHits?: number;
  safeHazardHits?: number;
  recommendedBypassName?: string;
  steps: RouteStep[];
  detectedHazards: DetectedHazard[];
  routeClearedTimestamp?: string;
}

export interface DispatchedUnit {
  id: string;
  targetZone: string;
  centerCoords?: [number, number] | null;
  reportId?: string | null;
  unitName: string;
  type: string;
  assetsAssigned?: DispatchRecommendation;
  status: string;
  dispatchedAt: string;
  etaMin: number;
}

export interface SystemAlert {
  active: boolean;
  title: string;
  severity: string;
  summary: string;
  timestamp: string;
}

export interface Region {
  id: string;
  name: string;
  center: [number, number];
  zoom: number;
  status: string;
  description?: string;
  riverBasin?: string;
  sensorName?: string;
  dangerLimitFeet?: number;
}

export interface LayerState {
  floods: boolean;
  hospitals: boolean;
  roadBlocks: boolean;
  reliefHubs: boolean;
  sosPins: boolean;
  safeRouteOverlay: boolean;
  radarOverlay: boolean;
}

export interface WeatherData {
  temperature: number;
  humidity: number;
  precipitation: number;
  weatherCode: number;
  condition?: string;
  isDay?: boolean;
  windSpeed: number;
  windGusts: number;
  time: string;
  isHeavyRain?: boolean;
  isHighWind?: boolean;
  flightFeasibility?: 'CLEAR' | 'CAUTION' | 'RESTRICTED';
  floodRiskLevel?: 'LOW' | 'MODERATE' | 'HIGH';
  riverDischargeM3s?: number;
}

export interface RadarData {
  tileUrl: string;
  frameTimestamp: number;
  fetchedAt: string;
}

export type AppRole = 'citizen' | 'commander';

export interface CommanderSession {
  isAuthenticated: boolean;
  officerName?: string;
  rank?: string;
  token?: string;
}
