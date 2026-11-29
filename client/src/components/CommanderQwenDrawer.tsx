import React, { useState, useRef, useEffect } from 'react';
import {
  Bot,
  X,
  Send,
  ArrowRight,
  Navigation,
  AlertTriangle,
  Sparkles,
  Building2,
  AlertCircle,
  MapPin
} from 'lucide-react';
import { useCrisis, API_BASE } from '../context/CrisisContext';

interface CommanderQwenDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSafeRouteModal: () => void;
  onOpenPriorityModal: () => void;
  onOpenCitizenModal: () => void;
  onOpenSitrepModal?: () => void;
}

interface Message {
  id: string;
  sender: 'user' | 'qwen';
  text: string;
  timestamp: string;
  isError?: boolean;
  action?: {
    label: string;
    type: 'route' | 'priority' | 'sos' | 'sitrep';
  };
}

const SUGGESTED_PROMPTS = [
  {
    title: 'Available hospital beds',
    prompt: 'Which hospitals have ICU and general beds available right now in this city?'
  },
  {
    title: 'Rescue boat priorities',
    prompt: 'Where should our rescue boats be deployed first based on current distress reports?'
  },
  {
    title: 'Blocked roads & safest route',
    prompt: 'Which roads are blocked right now and what is the safest detour to the nearest hospital?'
  },
  {
    title: 'City situation summary',
    prompt: 'Give me a clear situation summary of incidents, weather, and relief supplies for this city.'
  }
];

function renderFormattedText(rawText: string) {
  const lines = rawText.split('\n');
  return lines.map((line, lineIdx) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return <div key={lineIdx} className="h-2" />;
    }

    const isBullet = /^([-•*]|\d+\.)\s+/.test(trimmed);
    const cleanLine = isBullet ? trimmed.replace(/^([-•*])\s+/, '') : trimmed;

    // Render **bold** segments cleanly without showing raw asterisks
    const segments = cleanLine.split(/(\*\*[^*]+\*\*)/g);
    const content = segments.map((seg, segIdx) => {
      if (seg.startsWith('**') && seg.endsWith('**')) {
        return (
          <strong key={segIdx} className="font-semibold text-white">
            {seg.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={segIdx}>{seg}</React.Fragment>;
    });

    if (isBullet && !/^\d+\.\s+/.test(trimmed)) {
      return (
        <div key={lineIdx} className="flex items-start gap-2.5 pl-1 py-0.5">
          <span className="w-1.5 h-1.5 rounded-full bg-sky-400 mt-2 shrink-0" />
          <span className="flex-1">{content}</span>
        </div>
      );
    }

    return (
      <p key={lineIdx} className="py-0.5">
        {content}
      </p>
    );
  });
}

export const CommanderQwenDrawer: React.FC<CommanderQwenDrawerProps> = ({
  isOpen,
  onClose,
  onOpenSafeRouteModal,
  onOpenPriorityModal,
  onOpenCitizenModal,
  onOpenSitrepModal
}) => {
  const {
    activeRegion,
    reports,
    hospitals,
    weather,
    calculateSafeRoute,
    hazardZones,
    roadBlocks,
    reliefHubs,
    dispatchedUnits,
    priorityZones
  } = useCrisis();

  const totalBeds = hospitals.reduce((acc, h) => acc + (h.totalBeds || 0), 0);
  const totalOccupied = hospitals.reduce((acc, h) => acc + (h.occupiedBeds || 0), 0);
  const totalFreeBeds = Math.max(0, totalBeds - totalOccupied);
  const totalIcuFree = hospitals.reduce((acc, h) => acc + (h.icuAvailable || 0), 0);
  const regionName = activeRegion?.name || 'Islamabad / Rawalpindi';

  const [inputQuery, setInputQuery] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  const createWelcomeMessage = (): Message => ({
    id: `welcome-${activeRegion?.id || 'default'}`,
    sender: 'qwen',
    text:
      `Assalam-o-Alaikum! I am **Commander Gemini**, assisting operations for **${regionName}**.\n\n` +
      `Currently tracking **${reports.length} active incidents** and **${totalFreeBeds} available hospital beds** (**${totalIcuFree} ICU**) across ${hospitals.length} facilities.\n\n` +
      `Ask me anything about hospitals, trapped citizens, road closures, weather, or relief supplies in English, Urdu, or Roman Urdu.`,
    timestamp: 'Ready'
  });

  const [messages, setMessages] = useState<Message[]>([createWelcomeMessage()]);

  useEffect(() => {
    setMessages([createWelcomeMessage()]);
  }, [activeRegion?.id]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = 'unset';
      };
    }
  }, [isOpen]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating]);

  const handleSend = async (textToSend?: string) => {
    const q = (textToSend || inputQuery).trim();
    if (!q || isGenerating) return;

    const userMsg: Message = {
      id: `u_${Date.now()}`,
      sender: 'user',
      text: q,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    const historySnapshot = [...messages, userMsg];
    setMessages(historySnapshot);
    setInputQuery('');
    setIsGenerating(true);

    try {
      const res = await fetch(`${API_BASE}/api/qwen-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          history: historySnapshot
            .filter(m => !m.isError && m.timestamp !== 'Ready')
            .slice(-6)
            .map(m => ({ sender: m.sender, text: m.text })),
          telemetry: {
            region: activeRegion,
            hospitals,
            reports,
            roadBlocks,
            reliefHubs,
            hazardZones,
            dispatchedUnits,
            priorityZones,
            weather
          }
        })
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        const errMessage = data?.error || `Request failed (${res.status}).`;
        setMessages(prev => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            sender: 'qwen',
            isError: true,
            text: errMessage,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        ]);
        return;
      }

      setMessages(prev => [
        ...prev,
        {
          id: `q_${Date.now()}`,
          sender: 'qwen',
          text: data.text,
          action: data.action || undefined,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } catch (err: unknown) {
      setMessages(prev => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          sender: 'qwen',
          isError: true,
          text: `Unable to reach backend server. (${(err as Error).message})`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleActionClick = (action: { type: 'route' | 'priority' | 'sos' | 'sitrep' }) => {
    if (action.type === 'route') {
      const targetHospital = hospitals.find(h => h.capacity < 85) || hospitals[0];
      const targetRep = reports.find(r => r.coords && r.coords.length === 2 && !isNaN(r.coords[0]));
      calculateSafeRoute(targetRep?.coords, targetHospital?.id);
      onOpenSafeRouteModal();
      onClose();
    } else if (action.type === 'priority') {
      onOpenPriorityModal();
      onClose();
    } else if (action.type === 'sos') {
      onOpenCitizenModal();
      onClose();
    } else if (action.type === 'sitrep') {
      onOpenSitrepModal?.();
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-sm animate-in fade-in">
      <div className="w-full max-w-2xl h-[84vh] max-h-[760px] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col font-['Plus_Jakarta_Sans',sans-serif] text-slate-100 overflow-hidden">
        
        {/* Clean Header */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-900 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg text-white tracking-tight">
                Commander Gemini
              </h3>
              <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>{regionName}</span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
            aria-label="Close Commander Gemini"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Readable City Summary Strip */}
        <div className="px-5 py-2.5 bg-slate-950/60 border-b border-slate-800/80 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-[13px] text-slate-300">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="font-medium text-slate-200">{regionName.split('/')[0].trim()}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              <strong className="font-semibold text-white">{totalFreeBeds}</strong> beds free (
              <strong className="font-semibold text-emerald-300">{totalIcuFree} ICU</strong>)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              <strong className="font-semibold text-white">{reports.length}</strong> active reports
            </span>
          </div>
        </div>

        {/* Conversation Area */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {messages.map(msg => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              {msg.sender === 'user' ? (
                <div className="bg-sky-600 text-white rounded-2xl rounded-br-sm px-4 py-3 text-sm sm:text-[15px] leading-relaxed max-w-[85%] shadow-sm select-text">
                  {msg.text}
                </div>
              ) : (
                <div className="max-w-[92%] w-fit">
                  <div
                    className={`rounded-2xl rounded-bl-sm px-4 py-3.5 text-sm sm:text-[15px] leading-relaxed shadow-sm select-text border ${
                      msg.isError
                        ? 'bg-rose-950/70 border-rose-500/50 text-rose-100'
                        : 'bg-slate-800/85 border-slate-700/80 text-slate-100'
                    }`}
                  >
                    {msg.isError && (
                      <div className="flex items-center gap-2 text-rose-300 font-semibold text-sm mb-1.5">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>Connection issue</span>
                      </div>
                    )}

                    <div className="space-y-0.5">{renderFormattedText(msg.text)}</div>

                    {msg.action && (
                      <button
                        onClick={() => handleActionClick(msg.action!)}
                        className="mt-3.5 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 font-semibold text-xs sm:text-sm transition-colors"
                      >
                        <Navigation className="w-4 h-4 text-sky-400" />
                        <span>{msg.action.label}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              <span className="text-[11px] text-slate-500 mt-1.5 px-1">
                {msg.timestamp}
              </span>
            </div>
          ))}

          {/* Full-readable suggested prompts right below welcome message */}
          {messages.length === 1 && !isGenerating && (
            <div className="pt-1">
              <p className="text-xs font-medium text-slate-400 mb-2.5">
                Suggested questions
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SUGGESTED_PROMPTS.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => void handleSend(item.prompt)}
                    className="text-left p-3.5 rounded-xl bg-slate-800/50 hover:bg-slate-800 border border-slate-700/70 hover:border-sky-500/50 transition-all group"
                  >
                    <div className="font-semibold text-sm text-slate-100 group-hover:text-sky-300 mb-1">
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-400 leading-relaxed">
                      {item.prompt}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {isGenerating && (
            <div className="flex items-start">
              <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl rounded-bl-sm px-4 py-3 text-sm text-slate-300 flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 animate-spin text-sky-400 shrink-0" />
                <span>Thinking...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Compact Quick Chips after conversation starts */}
        {messages.length > 1 && (
          <div className="px-5 py-2 border-t border-slate-800/80 bg-slate-900/90 flex items-center gap-2 overflow-x-auto">
            {SUGGESTED_PROMPTS.map((item, idx) => (
              <button
                key={idx}
                type="button"
                disabled={isGenerating}
                onClick={() => void handleSend(item.prompt)}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition-colors disabled:opacity-50"
              >
                {item.title}
              </button>
            ))}
          </div>
        )}

        {/* Clean Input Area */}
        <div className="p-4 border-t border-slate-800 bg-slate-900">
          <div className="flex items-center gap-2.5">
            <input
              type="text"
              value={inputQuery}
              onChange={e => setInputQuery(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              placeholder={`Ask about hospitals, roads, incidents, or supplies in ${regionName.split('/')[0].trim()}...`}
              className="flex-1 bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-xl px-4 py-3 text-sm sm:text-[15px] text-white placeholder:text-slate-400 focus:outline-none transition-colors"
            />
            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={!inputQuery.trim() || isGenerating}
              className="px-4 py-3 rounded-xl bg-sky-600 hover:bg-sky-500 active:bg-sky-700 text-white font-semibold text-sm flex items-center gap-2 transition-all disabled:opacity-40 shrink-0 shadow-sm"
            >
              <span>Send</span>
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
