import React, { useState, useEffect, useRef } from 'react';
import {
  Eye,
  Camera,
  Scan,
  Zap,
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Users,
  UploadCloud,
  Sparkles,
  RefreshCw,
  X,
  Crosshair,
  ShieldAlert,
  ArrowRight,
  Info
} from 'lucide-react';
import { useCrisis } from '../context/CrisisContext';

export interface QwenVlAnalysis {
  id: string;
  title: string;
  location: string;
  coords: [number, number];
  inundationDepthMeters: number;
  inundationGrade: string;
  strandedCount: number;
  strandedDetails: string;
  structuralIntegrity: string;
  electricalHazard: string;
  hazards: Array<{ name: string; severity: string; confidence: number }>;
  triageCode: string;
  triageLabel: string;
  confidenceScore: number;
  suggestedUrduSOS: string;
  boundingBoxes: Array<{
    label: string;
    confidence: number;
    ymin: number;
    xmin: number;
    ymax: number;
    xmax: number;
    color: string;
  }>;
  inferenceEngine?: string;
  mode?: 'CALIBRATED_PRESET' | 'LOCAL_HEURISTIC' | 'LIVE_API';
  isLiveApi?: boolean;
  apiConfigured?: boolean;
  note?: string;
  latencyMs?: number;
  processedAt?: string;
}

interface QwenVisionInspectorProps {
  onApplyToReport?: (data: {
    suggestedText: string;
    severity: number;
    category: string;
    headcount: number;
    waterDepth: number;
    hazards: string[];
    triageCode: string;
    damageAssessment: QwenVlAnalysis;
  }) => void;
  onClose?: () => void;
  standalone?: boolean;
}

const REGIONAL_VISION_PRESETS: Record<string, Array<{ id: string; label: string; tag: string; icon: string; desc: string }>> = {
  isb_rwp: [
    {
      id: 'preset_dhok_kala_khan',
      label: 'Dhok Kala Khan Rooftop',
      tag: 'Calibrated Scenario',
      icon: '🌊',
      desc: '4 citizens marooned on terrace, 1.85m water, 11kV electrical feeder submerged'
    },
    {
      id: 'preset_faizabad',
      label: 'Faizabad Underpass',
      tag: 'Calibrated Scenario',
      icon: '🚗',
      desc: '2 trapped on submerged vehicle, 2.40m deep water, culvert drainage vortex'
    },
    {
      id: 'preset_transformer',
      label: 'Commercial Market Grid',
      tag: 'Calibrated Scenario',
      icon: '⚡',
      desc: '6 workers trapped on balcony, 1.35m flood, arcing transformer sparks'
    }
  ],
  karachi: [
    {
      id: 'preset_khi_causeway',
      label: 'Korangi Causeway Artery',
      tag: 'Calibrated Scenario',
      icon: '🌊',
      desc: '3 passengers stranded on van, 2.20m raging flood current, Malir River backflow'
    },
    {
      id: 'preset_khi_lyari',
      label: 'Lyari Moach Goth Rooftops',
      tag: 'Calibrated Scenario',
      icon: '🏠',
      desc: '5 residents marooned on single-story roof, 1.95m water, breached riverbank'
    },
    {
      id: 'preset_khi_underpass',
      label: 'Submarine Chowk Underpass',
      tag: 'Calibrated Scenario',
      icon: '🚗',
      desc: '2.50m deep flood inundation, submerged transit corridor, pump station power loss'
    }
  ],
  lahore: [
    {
      id: 'preset_lhr_underpass',
      label: 'Do Moria Pul Underpass',
      tag: 'Calibrated Scenario',
      icon: '🚗',
      desc: '2 trapped in waterlogged rickshaw, 2.40m depth, active sewer backflow'
    },
    {
      id: 'preset_lhr_lakshmi',
      label: 'Lakshmi Chowk Basin',
      tag: 'Calibrated Scenario',
      icon: '⚡',
      desc: '7 shopkeepers marooned on retail awning, 1.70m water, submerged LESCO panel'
    },
    {
      id: 'preset_lhr_ravi',
      label: 'Ravi Siphon Spillway',
      tag: 'Calibrated Scenario',
      icon: '🌊',
      desc: 'Ravi Riverbank breach, 2.10m flood surge, cattle and pastoral family stranded'
    }
  ],
  nowshera: [
    {
      id: 'preset_now_bridge',
      label: 'Kabul River GT Road Bridge',
      tag: 'Calibrated Scenario',
      icon: '🌊',
      desc: '3 cargo drivers stranded on elevated cab, 2.80m rapid river surge'
    },
    {
      id: 'preset_now_cantt',
      label: 'Nowshera Cantt Subway',
      tag: 'Calibrated Scenario',
      icon: '🚗',
      desc: '2.10m flash flood inundation, severed railway connectivity'
    },
    {
      id: 'preset_now_kaka',
      label: 'Ziarat Kaka Sahib Nullah',
      tag: 'Calibrated Scenario',
      icon: '🏠',
      desc: 'Flash torrent mudflow, 1.80m water, breached village perimeter'
    }
  ],
  swat: [
    {
      id: 'preset_swt_bypass',
      label: 'Bahrain Bypass Torrent',
      tag: 'Calibrated Scenario',
      icon: '🌊',
      desc: 'Swat River mountain flash flood, 2.60m depth with boulder silt, 3 tourists marooned'
    },
    {
      id: 'preset_swt_hotel',
      label: 'Madyan Riverside Hotel',
      tag: 'Calibrated Scenario',
      icon: '🏨',
      desc: 'River surge into lower levels, 2.10m water, 5 guests stranded on upper terrace'
    },
    {
      id: 'preset_swt_mingora',
      label: 'Saidu Sharif Footbridge',
      tag: 'Calibrated Scenario',
      icon: '⚡',
      desc: 'Compromised cable anchor, 1.90m raging mountain stream, pedestrian cut-off'
    }
  ],
  sukkur: [
    {
      id: 'preset_suk_katcha',
      label: 'Sukkur Barrage Katcha Island',
      tag: 'Calibrated Scenario',
      icon: '🌊',
      desc: 'Indus River super-flood, 2.45m inundation, 8 villagers awaiting motor launch'
    },
    {
      id: 'preset_suk_rohri',
      label: 'Rohri Bypass Underpass',
      tag: 'Calibrated Scenario',
      icon: '🚗',
      desc: '1.90m deep standing flood, trapped fuel truck, National Highway bypass cut'
    },
    {
      id: 'preset_suk_bandar',
      label: 'Bandar Road Riverbank',
      tag: 'Calibrated Scenario',
      icon: '⚡',
      desc: '1.65m water level, protective bund erosion, urban commercial threat'
    }
  ],
  dgkhan: [
    {
      id: 'preset_dgk_choti',
      label: 'Choti Zareen Rod-Kohi Torrent',
      tag: 'Calibrated Scenario',
      icon: '🌊',
      desc: 'Hill torrent flash flood, 2.35m depth, severed Indus Highway'
    },
    {
      id: 'preset_dgk_kotchutta',
      label: 'Kot Chutta Embankment Breach',
      tag: 'Calibrated Scenario',
      icon: '🏠',
      desc: 'Canal branch rupture, 1.75m water, 6 farmers marooned on grain silo'
    },
    {
      id: 'preset_dgk_taunsa',
      label: 'Taunsa Barrage Downstream',
      tag: 'Calibrated Scenario',
      icon: '⚡',
      desc: '2.50m river surge, submerged tube-well pump houses, canal inlet breach'
    }
  ],
  quetta: [
    {
      id: 'preset_qta_western',
      label: 'Western Bypass Chiltan Torrent',
      tag: 'Calibrated Scenario',
      icon: '🌊',
      desc: 'Mountain runoff flash flood, 1.85m mudflow, blocked highway'
    },
    {
      id: 'preset_qta_spiny',
      label: 'Spiny Road Urban Washout',
      tag: 'Calibrated Scenario',
      icon: '🏠',
      desc: '1.55m urban flash flood, flooded basement shops, 4 trapped'
    },
    {
      id: 'preset_qta_hanna',
      label: 'Hanna Valley Spillway',
      tag: 'Calibrated Scenario',
      icon: '⚡',
      desc: 'Dam spillway mountain wash, 2.05m torrential surge, bridge cutoff'
    }
  ]
};

interface ImageSpectralStats {
  waterMudRatio: number;
  lowerHalfWaterRatio: number;
  brightness: number;
}

// Client-side Canvas Image Resizer, Compressor & Spectral Water/Silt Analyzer
const resizeAndCompressImage = (file: File): Promise<{ base64: string; stats: ImageSpectralStats }> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();

    reader.onload = (e) => {
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;

    img.onload = () => {
      const MAX_DIM = 1200;
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > MAX_DIM) {
          height = Math.round((height * MAX_DIM) / width);
          width = MAX_DIM;
        }
      } else {
        if (height > MAX_DIM) {
          width = Math.round((width * MAX_DIM) / height);
          height = MAX_DIM;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ base64: img.src, stats: { waterMudRatio: 0, lowerHalfWaterRatio: 0, brightness: 128 } });
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);

      // Sample pixel spectrum for honest offline flood/water vs indoor/object detection
      let totalSamples = 0;
      let lowerSamples = 0;
      let waterMudHits = 0;
      let lowerWaterHits = 0;
      let lumSum = 0;

      try {
        const imgData = ctx.getImageData(0, 0, width, height).data;
        const step = Math.max(4, Math.floor((width * height) / 4000)) * 4;
        const halfPixels = Math.floor((width * height) / 2) * 4;

        for (let i = 0; i < imgData.length; i += step) {
          const r = imgData[i];
          const g = imgData[i + 1];
          const b = imgData[i + 2];
          totalSamples++;
          lumSum += (r + g + b) / 3;

          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

          // Muddy silt brown/grey-green or murky flood cyan/slate water tones (low-to-mid saturation, outdoor water/silt)
          const isMurkyWater = b >= r - 12 && g >= r - 10 && sat < 0.48 && maxC > 35 && maxC < 215;
          const isSiltyMud = r > b + 12 && g > b + 6 && Math.abs(r - g) < 32 && sat > 0.12 && sat < 0.52 && maxC > 45 && maxC < 190;

          if (isMurkyWater || isSiltyMud) {
            waterMudHits++;
            if (i >= halfPixels) lowerWaterHits++;
          }
          if (i >= halfPixels) lowerSamples++;
        }
      } catch {
        // Ignore cross-origin canvas taint if any
      }

      const stats: ImageSpectralStats = {
        waterMudRatio: totalSamples > 0 ? Number((waterMudHits / totalSamples).toFixed(3)) : 0,
        lowerHalfWaterRatio: lowerSamples > 0 ? Number((lowerWaterHits / lowerSamples).toFixed(3)) : 0,
        brightness: totalSamples > 0 ? Math.round(lumSum / totalSamples) : 128
      };

      const compressedBase64 = canvas.toDataURL('image/jpeg', 0.85);
      resolve({ base64: compressedBase64, stats });
    };

    img.onerror = reject;
    reader.readAsDataURL(file);
  });
};

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:3001'
    : 'https://emergency-intelligence-platform.onrender.com');

export const QwenVisionInspector: React.FC<QwenVisionInspectorProps> = ({
  onApplyToReport,
  onClose,
  standalone = false
}) => {
  const { activeRegion } = useCrisis();
  const currentPresets = REGIONAL_VISION_PRESETS[activeRegion?.id] || REGIONAL_VISION_PRESETS.isb_rwp;
  const [selectedPreset, setSelectedPreset] = useState<string>(currentPresets[0]?.id || 'preset_dhok_kala_khan');
  const [customImage, setCustomImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysis, setAnalysis] = useState<QwenVlAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeBoxHover, setActiveBoxHover] = useState<number | null>(null);
  const [liveApiConnected, setLiveApiConnected] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync selectedPreset when activeRegion changes
  useEffect(() => {
    const list = REGIONAL_VISION_PRESETS[activeRegion?.id] || REGIONAL_VISION_PRESETS.isb_rwp;
    if (list[0]) {
      setSelectedPreset(list[0].id);
      setCustomImage(null);
    }
  }, [activeRegion?.id]);

  // Check backend vision API status on mount
  useEffect(() => {
    fetch(`${API_BASE}/api/vision/status`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data?.liveApiConfigured) {
          setLiveApiConnected(true);
        }
      })
      .catch(() => {
        // Local offline mode
      });
  }, []);

  // Fetch or trigger analysis
  const runAnalysis = async (presetId?: string, imageBase64?: string, imageStats?: ImageSpectralStats) => {
    setIsAnalyzing(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = { regionId: activeRegion?.id };
      if (presetId) {
        payload.presetId = presetId;
      } else if (imageBase64) {
        payload.imageBase64 = imageBase64;
        payload.imageStats = imageStats;
      }

      const res = await fetch(`${API_BASE}/api/vision/analyze-damage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        throw new Error(`Vision API error: Server responded with status ${res.status}`);
      }

      const data = await res.json();
      if (data.success && data.analysis) {
        setAnalysis(data.analysis);
      } else {
        throw new Error(data.error || 'Failed to analyze disaster photo.');
      }
    } catch (err: unknown) {
      console.error('Vision analysis error:', err);
      setError((err as Error).message || 'Vision service error: unable to process image.');
      setAnalysis(null);
    } finally {
      setIsAnalyzing(false);
    }
  };

  useEffect(() => {
    if (selectedPreset) {
      runAnalysis(selectedPreset);
    }
  }, [selectedPreset]);

  // Handle custom image upload with auto-resizing & spectral check
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsAnalyzing(true);
      setError(null);
      const { base64, stats } = await resizeAndCompressImage(file);
      setCustomImage(base64);
      setSelectedPreset('');
      await runAnalysis(undefined, base64, stats);
    } catch (err: unknown) {
      console.error('Image compression error:', err);
      setError('Failed to process image file. Please try a different photo.');
      setIsAnalyzing(false);
    }
  };

  const handleApply = () => {
    if (!analysis || !onApplyToReport) return;
    onApplyToReport({
      suggestedText: analysis.suggestedUrduSOS,
      severity: analysis.triageCode === 'CODE_RED' ? 10 : 8,
      category: analysis.inundationDepthMeters > 2.0 ? 'ROAD_BLOCKED' : 'RESCUE_NEEDED',
      headcount: analysis.strandedCount,
      waterDepth: analysis.inundationDepthMeters,
      hazards: analysis.hazards.map(h => h.name),
      triageCode: analysis.triageCode,
      damageAssessment: analysis
    });
  };

  useEffect(() => {
    if (standalone) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = 'unset';
      };
    }
  }, [standalone]);

  const formatGradeLabel = (grade?: string) => {
    if (!grade) return 'Assessed';
    const map: Record<string, string> = {
      NONE_DETECTED: 'No flood water detected',
      UNVERIFIED_SCENE: 'Needs visual verification',
      GRADE_1_MINOR: 'Minor street waterlogging',
      GRADE_2_WATERLOGGING: 'Moderate waterlogging',
      GRADE_2_HAZARDOUS: 'Hazardous flood depth',
      GRADE_3_HIGH_WATER: 'High flood water',
      GRADE_3_CRITICAL: 'Critical flood depth',
      GRADE_4_IMPASSABLE: 'Severe / Impassable depth'
    };
    if (map[grade]) return map[grade];
    return grade
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, c => c.toUpperCase());
  };

  const formatTriageBadge = (code?: string) => {
    switch (code) {
      case 'CODE_RED':
        return {
          label: 'Critical Priority',
          cls: 'bg-rose-500/20 text-rose-200 border-rose-500/40'
        };
      case 'CODE_ORANGE':
        return {
          label: 'High Priority',
          cls: 'bg-amber-500/20 text-amber-200 border-amber-500/40'
        };
      case 'CODE_YELLOW':
        return {
          label: 'Moderate Priority',
          cls: 'bg-yellow-500/20 text-yellow-200 border-yellow-500/40'
        };
      case 'NO_HAZARD':
        return {
          label: 'No Flood Hazard',
          cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40'
        };
      default:
        return {
          label: 'Pending Review',
          cls: 'bg-slate-800 text-slate-300 border-slate-700'
        };
    }
  };

  const triageBadge = formatTriageBadge(analysis?.triageCode);

  return (
    <div
      className={`text-slate-100 font-['Plus_Jakarta_Sans',sans-serif] ${
        standalone
          ? 'fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-sm animate-in fade-in'
          : 'rounded-2xl bg-slate-900 border border-slate-700/80 p-4 sm:p-5 shadow-lg my-3'
      }`}
    >
      <div
        className={`w-full ${
          standalone
            ? 'max-w-4xl max-h-[90vh] overflow-y-auto bg-slate-900 border border-slate-700/80 rounded-2xl p-5 sm:p-6 shadow-2xl'
            : ''
        }`}
      >
        {/* Clean Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4 mb-5">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0">
              <Eye className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="font-bold text-base sm:text-lg text-white tracking-tight">
                  Gemini Vision
                </h3>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  {liveApiConnected ? 'Online' : 'Ready'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                Flood depth estimation, stranded people detection, and structural safety check
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 active:bg-sky-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors shadow-sm cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              <span>Upload Photo</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileUpload}
            />

            {standalone && onClose && (
              <button
                onClick={onClose}
                className="p-2 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                aria-label="Close Gemini Vision"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Sample Disaster Scenes */}
        <div className="mb-5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-medium text-slate-400">
              Sample scenes for {activeRegion?.name || 'Islamabad / Rawalpindi'} (or upload any custom photo)
            </span>
            {customImage && (
              <span className="text-xs font-medium text-sky-400">
                Showing uploaded photo
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {currentPresets.map(opt => {
              const isSelected = selectedPreset === opt.id && !customImage;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setCustomImage(null);
                    setError(null);
                    setSelectedPreset(opt.id);
                  }}
                  className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between ${
                    isSelected
                      ? 'bg-sky-950/50 border-sky-500/70 text-white shadow-sm'
                      : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-base">{opt.icon}</span>
                    <span className="text-sm font-semibold text-white truncate">
                      {opt.label}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Error Alert Display */}
        {error && (
          <div className="p-4 bg-rose-950/60 border border-rose-500/40 rounded-xl mb-5 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-rose-200">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setCustomImage(null);
                setError(null);
                setSelectedPreset(currentPresets[0]?.id || 'preset_dhok_kala_khan');
              }}
              className="px-3.5 py-1.5 bg-slate-900 border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 rounded-lg transition-colors shrink-0"
            >
              Reset to sample scene
            </button>
          </div>
        )}

        {/* Full-Width Vision Canvas */}
        <div className="relative w-full h-[250px] sm:h-[300px] rounded-xl border border-slate-800 bg-slate-950 overflow-hidden mb-5 select-none">
          {customImage ? (
            <img
              src={customImage}
              alt="Uploaded incident photo"
              className="w-full h-full object-contain bg-slate-950"
            />
          ) : (
            <div className="w-full h-full relative overflow-hidden bg-gradient-to-b from-slate-900 via-[#0e1e38] to-[#08203d]">
              {(() => {
                const pid = selectedPreset.toLowerCase();
                const isUnderpassOrVehicle = /faizabad|underpass|causeway|cantt|rohri|western|choti/.test(pid);
                const isTransformerScene = /transformer|lakshmi|spiny|bandar/.test(pid);
                const isMountainOrBridge = /bridge|bypass|mingora|hanna|katcha|ravi|taunsa/.test(pid);

                return (
                  <svg className="w-full h-full absolute inset-0 opacity-90" viewBox="0 0 800 450" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="waterGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#0891b2" stopOpacity="0.45" />
                        <stop offset="55%" stopColor="#0284c7" stopOpacity="0.75" />
                        <stop offset="100%" stopColor="#0f172a" stopOpacity="0.96" />
                      </linearGradient>
                      <pattern id="rain" width="24" height="24" patternUnits="userSpaceOnUse">
                        <line x1="2" y1="0" x2="0" y2="12" stroke="#67e8f9" strokeWidth="0.8" opacity="0.22" />
                      </pattern>
                    </defs>
                    <rect width="800" height="450" fill="url(#rain)" />

                    {isUnderpassOrVehicle ? (
                      <>
                        <polygon points="0,60 220,160 220,450 0,450" fill="#1e293b" stroke="#334155" strokeWidth="2" />
                        <polygon points="800,60 580,160 580,450 800,450" fill="#1e293b" stroke="#334155" strokeWidth="2" />
                        <rect x="180" y="30" width="440" height="36" fill="#0f172a" stroke="#475569" strokeWidth="2" />
                        <rect x="295" y="210" width="195" height="65" rx="14" fill="#334155" stroke="#94a3b8" strokeWidth="2" />
                        <rect x="325" y="185" width="135" height="32" rx="8" fill="#475569" stroke="#cbd5e1" strokeWidth="1.5" />
                        <circle cx="370" cy="172" r="9" fill="#f87171" />
                        <circle cx="415" cy="174" r="9" fill="#fb923c" />
                        <rect x="0" y="195" width="800" height="255" fill="url(#waterGrad)" />
                        <ellipse cx="670" cy="360" rx="58" ry="22" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="5,4" />
                        <line x1="0" y1="195" x2="800" y2="195" stroke="#38bdf8" strokeWidth="2" strokeDasharray="6,4" />
                      </>
                    ) : isTransformerScene ? (
                      <>
                        <rect x="50" y="60" width="350" height="340" fill="#0f172a" stroke="#334155" strokeWidth="2" />
                        <polygon points="45,155 415,155 435,185 35,185" fill="#1e293b" stroke="#64748b" strokeWidth="2" />
                        <circle cx="140" cy="135" r="8" fill="#fb923c" />
                        <circle cx="185" cy="133" r="8" fill="#f87171" />
                        <circle cx="230" cy="136" r="8" fill="#fbbf24" />
                        <circle cx="275" cy="134" r="8" fill="#f87171" />
                        <line x1="540" y1="90" x2="540" y2="410" stroke="#64748b" strokeWidth="6" />
                        <line x1="630" y1="90" x2="630" y2="410" stroke="#64748b" strokeWidth="6" />
                        <rect x="530" y="175" width="110" height="75" rx="4" fill="#334155" stroke="#ef4444" strokeWidth="2.5" />
                        <polygon points="585,155 572,182 595,182 580,210" fill="#facc15" />
                        <circle cx="585" cy="180" r="24" fill="#ef4444" opacity="0.28" />
                        <rect x="0" y="245" width="800" height="205" fill="url(#waterGrad)" />
                        <line x1="0" y1="245" x2="800" y2="245" stroke="#38bdf8" strokeWidth="2" strokeDasharray="6,4" />
                      </>
                    ) : isMountainOrBridge ? (
                      <>
                        <polygon points="0,90 210,230 0,450" fill="#1e293b" />
                        <polygon points="800,75 570,235 800,450" fill="#1e293b" />
                        <rect x="260" y="155" width="270" height="45" rx="6" fill="#334155" stroke="#94a3b8" strokeWidth="2" />
                        <circle cx="355" cy="138" r="8" fill="#ef4444" />
                        <circle cx="395" cy="136" r="8" fill="#fb923c" />
                        <circle cx="435" cy="139" r="8" fill="#fbbf24" />
                        <rect x="0" y="205" width="800" height="245" fill="url(#waterGrad)" />
                        <path d="M0 225 Q180 198, 380 225 T800 215 L800 450 L0 450 Z" fill="#0284c7" opacity="0.55" />
                        <line x1="0" y1="205" x2="800" y2="205" stroke="#38bdf8" strokeWidth="2" strokeDasharray="6,4" />
                      </>
                    ) : (
                      <>
                        <rect x="60" y="140" width="180" height="260" fill="#1e293b" stroke="#334155" strokeWidth="2" />
                        <rect x="300" y="95" width="320" height="305" fill="#0f172a" stroke="#1e293b" strokeWidth="2" />
                        <rect x="310" y="82" width="300" height="16" fill="#334155" />
                        <circle cx="395" cy="70" r="8" fill="#f87171" />
                        <circle cx="435" cy="68" r="8" fill="#f87171" />
                        <circle cx="475" cy="72" r="7" fill="#fb923c" />
                        <circle cx="510" cy="71" r="7" fill="#fbbf24" />
                        <line x1="150" y1="210" x2="150" y2="390" stroke="#64748b" strokeWidth="4" />
                        <rect x="135" y="255" width="30" height="42" fill="#334155" stroke="#f59e0b" strokeWidth="1.5" />
                        <rect x="0" y="235" width="800" height="215" fill="url(#waterGrad)" />
                        <line x1="0" y1="235" x2="800" y2="235" stroke="#38bdf8" strokeWidth="2" strokeDasharray="6,4" />
                      </>
                    )}
                  </svg>
                );
              })()}
            </div>
          )}

          {/* Clean Loading Overlay */}
          {isAnalyzing && (
            <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px] z-20 flex items-center justify-center">
              <div className="bg-slate-900 border border-slate-700 px-4 py-2.5 rounded-xl text-slate-100 text-sm font-medium flex items-center gap-2.5 shadow-lg">
                <Sparkles className="w-4 h-4 animate-spin text-sky-400" />
                <span>Analyzing image...</span>
              </div>
            </div>
          )}

          {/* Bounding Box Overlays (Only when Custom Image is NOT object-contain or using calibrated scene) */}
          {analysis && !isAnalyzing && analysis.boundingBoxes?.map((b, idx) => {
            const isHovered = activeBoxHover === idx;
            return (
              <div
                key={idx}
                onMouseEnter={() => setActiveBoxHover(idx)}
                onMouseLeave={() => setActiveBoxHover(null)}
                style={{
                  top: `${b.ymin}%`,
                  left: `${b.xmin}%`,
                  width: `${b.xmax - b.xmin}%`,
                  height: `${b.ymax - b.ymin}%`,
                  borderColor: b.color || '#38bdf8'
                }}
                className={`absolute border-2 transition-all cursor-pointer pointer-events-auto z-10 rounded-md ${
                  isHovered ? 'bg-sky-500/15' : 'bg-black/10'
                }`}
              >
                <span
                  style={{ backgroundColor: b.color || '#0284c7' }}
                  className="absolute -top-6 left-0 text-[11px] font-semibold text-white px-2 py-0.5 rounded-md shadow whitespace-nowrap"
                >
                  {b.label} ({Math.round(b.confidence * 100)}%)
                </span>
              </div>
            );
          })}

          {/* Clean Top Corner Pills */}
          <div className="absolute top-3 left-3 z-10 bg-slate-900/90 backdrop-blur-sm border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-200 flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${analysis?.isLiveApi ? 'bg-emerald-400' : 'bg-sky-400'}`} />
            <span>
              {analysis?.mode === 'LIVE_API'
                ? 'Gemini Vision'
                : analysis?.mode === 'CALIBRATED_PRESET'
                  ? 'Sample Scene'
                  : 'Local Scan'}
            </span>
          </div>

          {analysis && (
            <div className={`absolute top-3 right-3 z-10 backdrop-blur-sm border rounded-lg px-2.5 py-1 text-xs font-semibold ${triageBadge.cls}`}>
              {triageBadge.label}
            </div>
          )}
        </div>

        {/* Clean, Readable 4-Card Assessment Summary */}
        {analysis && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Water Depth */}
              <div className="bg-slate-950/70 border border-slate-800 p-3.5 rounded-xl">
                <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5 mb-1.5">
                  <Droplets className="w-3.5 h-3.5 text-sky-400" />
                  <span>Water depth</span>
                </div>
                <div className="font-bold text-lg text-white">
                  {analysis.inundationDepthMeters} m
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {formatGradeLabel(analysis.inundationGrade)}
                </div>
              </div>

              {/* Stranded People */}
              <div className="bg-slate-950/70 border border-slate-800 p-3.5 rounded-xl">
                <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5 mb-1.5">
                  <Users className="w-3.5 h-3.5 text-rose-400" />
                  <span>Stranded people</span>
                </div>
                <div className="font-bold text-lg text-white">
                  {analysis.strandedCount === 0
                    ? 'None detected'
                    : `${analysis.strandedCount} ${analysis.strandedCount === 1 ? 'person' : 'people'}`}
                </div>
                <div className="text-xs text-slate-400 mt-0.5 line-clamp-2">
                  {analysis.strandedDetails || `Confidence ${Math.round(analysis.confidenceScore * 100)}%`}
                </div>
              </div>

              {/* Structural Condition */}
              <div className="bg-slate-950/70 border border-slate-800 p-3.5 rounded-xl">
                <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5 mb-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                  <span>Structural condition</span>
                </div>
                <div className="font-semibold text-sm text-slate-100 leading-snug line-clamp-3">
                  {analysis.structuralIntegrity || 'Intact'}
                </div>
              </div>

              {/* Electrical & Utility Risk */}
              <div className="bg-slate-950/70 border border-slate-800 p-3.5 rounded-xl">
                <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5 mb-1.5">
                  <Zap className="w-3.5 h-3.5 text-orange-400" />
                  <span>Power & utility safety</span>
                </div>
                <div className="font-semibold text-sm text-slate-100 leading-snug line-clamp-3">
                  {analysis.electricalHazard || 'No visible electrical hazard'}
                </div>
              </div>
            </div>

            {/* Clean Incident Summary & Recommended Action */}
            <div className="bg-slate-950/70 border border-slate-800 p-4 rounded-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-slate-300">
                  Emergency summary
                </span>
                {analysis.triageLabel && (
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-slate-800 text-sky-300 border border-slate-700">
                    {analysis.triageLabel}
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-200 leading-relaxed">
                {analysis.suggestedUrduSOS}
              </p>
            </div>

            {/* Apply to Citizen SOS Form Button (When Opened from SOS Form) */}
            {onApplyToReport && (
              <button
                type="button"
                onClick={handleApply}
                className="w-full py-3 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 active:bg-sky-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
              >
                <span>Attach Photo Assessment to SOS Report</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
