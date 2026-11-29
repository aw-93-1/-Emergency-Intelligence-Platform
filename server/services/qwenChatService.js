/**
 * Commander Gemini EOC Copilot Service — Powered by Google Gemini API
 */
import dotenv from 'dotenv';
import { callGeminiGenerateContent } from './geminiClient.js';
dotenv.config();

function isGeminiKeyFormat(key) {
  return key.startsWith('AIza') || key.startsWith('AQ.');
}

function resolveProviderConfig(runtimeApiKey) {
  const key = (
    runtimeApiKey ||
    process.env.GEMINI_API_KEY ||
    process.env.DASHSCOPE_API_KEY ||
    process.env.GROQ_API_KEY ||
    process.env.OPENAI_API_KEY ||
    ''
  ).trim();

  if (!key) return null;

  if (
    isGeminiKeyFormat(key) ||
    (!runtimeApiKey && process.env.GEMINI_API_KEY)
  ) {
    return {
      type: 'gemini_native',
      provider: 'Google Gemini',
      key,
      models: [process.env.GEMINI_MODEL || 'gemini-3-flash-preview', 'gemini-3.8-flash']
    };
  }

  if (key.startsWith('gsk_') || (!runtimeApiKey && process.env.GROQ_API_KEY)) {
    return {
      type: 'openai_compat',
      provider: 'Groq',
      key,
      endpoints: ['https://api.groq.com/openai/v1/chat/completions'],
      models: [process.env.GROQ_MODEL || 'qwen/qwen3-32b'],
      supportsJsonFormat: true
    };
  }

  if (key.startsWith('sk-or-v1-')) {
    return {
      type: 'openai_compat',
      provider: 'OpenRouter',
      key,
      endpoints: ['https://openrouter.ai/api/v1/chat/completions'],
      models: ['google/gemini-2.5-flash'],
      supportsJsonFormat: false
    };
  }

  if (key.startsWith('sk-proj-') || (!runtimeApiKey && process.env.OPENAI_API_KEY)) {
    return {
      type: 'openai_compat',
      provider: 'OpenAI',
      key,
      endpoints: ['https://api.openai.com/v1/chat/completions'],
      models: ['gpt-4o-mini'],
      supportsJsonFormat: true
    };
  }

  return {
    type: 'openai_compat',
    provider: 'DashScope',
    key,
    endpoints: [
      process.env.DASHSCOPE_BASE_URL,
      'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions',
      'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'
    ].filter(Boolean),
    models: ['qwen-plus', 'qwen3.8-flash'],
    supportsJsonFormat: true
  };
}

export function getQwenChatStatus() {
  const cfg = resolveProviderConfig();
  return {
    liveApiConfigured: Boolean(cfg),
    provider: cfg ? cfg.provider : 'Not Configured'
  };
}

function buildTelemetryContext(telemetry) {
  const region = telemetry?.region || {
    id: 'isb_rwp',
    name: 'Islamabad / Rawalpindi',
    riverBasin: 'Nullah Lai Basin',
    sensorName: 'Kattarian Sensor',
    dangerLimitFeet: 20.0
  };
  const hospitals = Array.isArray(telemetry?.hospitals) ? telemetry.hospitals : [];
  const reports = Array.isArray(telemetry?.reports) ? telemetry.reports : [];
  const roadBlocks = Array.isArray(telemetry?.roadBlocks) ? telemetry.roadBlocks : [];
  const reliefHubs = Array.isArray(telemetry?.reliefHubs) ? telemetry.reliefHubs : [];
  const hazardZones = Array.isArray(telemetry?.hazardZones) ? telemetry.hazardZones : [];
  const dispatchedUnits = Array.isArray(telemetry?.dispatchedUnits) ? telemetry.dispatchedUnits : [];
  const priorityZones = Array.isArray(telemetry?.priorityZones) ? telemetry.priorityZones : [];
  const weather = telemetry?.weather || null;

  const totalFreeBeds = hospitals.reduce(
    (sum, h) => sum + Math.max(0, (h.totalBeds || 0) - (h.occupiedBeds || 0)),
    0
  );
  const totalIcuFree = hospitals.reduce((sum, h) => sum + (h.icuAvailable || 0), 0);
  const totalTrapped = reports.reduce((sum, r) => sum + (r.headcount || 0), 0);
  const totalWaterLiters = reliefHubs.reduce((sum, h) => sum + (h.drinkingWaterLiters || 0), 0);
  const totalFoodPacks = reliefHubs.reduce((sum, h) => sum + (h.foodPackets || 0), 0);
  const totalBoats = reliefHubs.reduce((sum, h) => sum + (h.rescueBoats || 0), 0);

  return {
    jurisdiction: region.name,
    riverBasin: region.riverBasin,
    sensorName: region.sensorName,
    dangerLimitFeet: region.dangerLimitFeet,
    weather,
    summaryMetrics: {
      totalFreeGeneralBeds: totalFreeBeds,
      totalFreeIcuBeds: totalIcuFree,
      totalTrappedCivilians: totalTrapped,
      activeIncidentCount: reports.length,
      totalPotableWaterLiters: totalWaterLiters,
      totalFoodRationPacks: totalFoodPacks,
      totalStagedRescueBoats: totalBoats
    },
    hospitals: hospitals.map(h => ({
      name: h.name,
      location: h.location,
      occupiedBeds: h.occupiedBeds,
      totalBeds: h.totalBeds,
      freeGeneralBeds: Math.max(0, (h.totalBeds || 0) - (h.occupiedBeds || 0)),
      icuAvailable: h.icuAvailable,
      capacityPercent: h.capacity,
      status: h.status,
      powerBackup: h.powerBackup,
      phone: h.phone
    })),
    roadBlocks: roadBlocks.map(rb => ({
      roadName: rb.roadName,
      status: rb.status,
      reason: rb.reason,
      detourRecommended: rb.detourRecommended
    })),
    hazardZones: hazardZones.map(hz => ({
      name: hz.name,
      severity: hz.severity,
      waterDepthMeters: hz.waterDepthMeters,
      status: hz.status
    })),
    reliefDepots: reliefHubs.map(rh => ({
      name: rh.name,
      managedBy: rh.managedBy,
      drinkingWaterLiters: rh.drinkingWaterLiters,
      foodPackets: rh.foodPackets,
      rescueBoats: rh.rescueBoats
    })),
    dispatchedUnits: dispatchedUnits.map(u => ({
      unitName: u.unitName,
      type: u.type,
      etaMin: u.etaMin,
      status: u.status
    })),
    priorityZones: priorityZones.slice(0, 10).map(pz => ({
      zoneName: pz.zoneName || pz.name,
      priorityScore: pz.priorityScore || pz.score,
      recommendedAction: pz.recommendedAction
    })),
    activeDistressReports: reports.slice(0, 50).map(r => ({
      id: r.id,
      category: r.category,
      severity: r.severity,
      headcount: r.headcount,
      locationName: r.locationName,
      coords: r.coords,
      timestamp: r.timestamp,
      rawText: r.rawText
    }))
  };
}

function parseAssistantJson(rawContent, modelName, jurisdiction, startTime, providerLabel) {
  const cleaned = String(rawContent || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed = null;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    parsed = { thinking: '', text: cleaned };
  }

  const validTypes = ['route', 'priority', 'sitrep', 'sos'];
  return {
    thinking: parsed.thinking || undefined,
    text: parsed.text || cleaned,
    action:
      parsed.actionType && validTypes.includes(parsed.actionType)
        ? {
            type: parsed.actionType,
            label: parsed.actionLabel || 'Open Action'
          }
        : null,
    mode: 'LIVE_CLOUD_LLM',
    isLiveApi: true,
    inferenceEngine: `${providerLabel} (${modelName})`,
    latencyMs: Date.now() - startTime
  };
}

export async function processCommanderChatQuery({ query, telemetry, history = [], apiKeyOverride }) {
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) {
    throw new Error('Query text cannot be empty.');
  }

  const cfg = resolveProviderConfig(apiKeyOverride);
  if (!cfg) {
    const err = new Error('API key is missing. Add GEMINI_API_KEY in server/.env.');
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  const startTime = Date.now();
  const contextPayload = buildTelemetryContext(telemetry);

  const systemPrompt = `You are Commander Gemini, the Emergency Operations Center (EOC) assistant for Pakistan's National Disaster Management Authority (NDMA) and Rescue 1122.
Answer the user's exact question naturally, clearly, and concisely.
Use the telemetry JSON below for all hospital names, bed counts, road closures, water stocks, weather figures, and incident counts in ${contextPayload.jurisdiction}.
If the user writes in Roman Urdu or Urdu, reply in that language; otherwise reply in clear English.

CURRENT EOC TELEMETRY JSON:
${JSON.stringify(contextPayload)}

Return strictly valid JSON with these keys:
{
  "thinking": "1 short sentence summarizing the key data points checked",
  "text": "Your clear, helpful answer",
  "actionType": "route" | "priority" | "sitrep" | null,
  "actionLabel": "Short button label if actionType is set, else null"
}`;

  const priorMessages = Array.isArray(history)
    ? history
        .filter(m => m && m.text && !m.isError)
        .slice(-6)
    : [];

  // Native Google Gemini REST API over IPv4 (Supports both AQ.A... and AIza... keys natively!)
  if (cfg.type === 'gemini_native') {
    const contents = [
      ...priorMessages.map(m => ({
        role: m.sender === 'user' ? 'user' : 'model',
        parts: [{ text: String(m.text).slice(0, 1000) }]
      })),
      { role: 'user', parts: [{ text: cleanQuery }] }
    ];

    const { text: rawText, modelName } = await callGeminiGenerateContent({
      apiKey: cfg.key,
      systemInstruction: systemPrompt,
      contents,
      temperature: 0.3,
      jsonMode: true,
      timeoutMs: 30000
    });

    return parseAssistantJson(
      rawText,
      modelName,
      contextPayload.jurisdiction,
      startTime,
      cfg.provider
    );
  }

  // OpenAI-Compatible Providers (Groq / OpenAI / OpenRouter / DashScope)
  let bestError = null;
  for (const endpoint of cfg.endpoints) {
    for (const modelName of cfg.models) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);
        const reqBody = {
          model: modelName,
          temperature: 0.3,
          messages: [
            { role: 'system', content: systemPrompt },
            ...priorMessages.map(m => ({
              role: m.sender === 'user' ? 'user' : 'assistant',
              content: String(m.text).slice(0, 1000)
            })),
            { role: 'user', content: cleanQuery }
          ]
        };
        if (cfg.supportsJsonFormat) reqBody.response_format = { type: 'json_object' };

        const res = await fetch(endpoint, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.key}`
          },
          body: JSON.stringify(reqBody)
        });
        clearTimeout(timeout);

        if (!res.ok) {
          const errJson = await res.json().catch(() => null);
          bestError = new Error(errJson?.error?.message || `API HTTP ${res.status}`);
          if (res.status === 401) break;
          continue;
        }

        const data = await res.json();
        const rawContent = data.choices?.[0]?.message?.content || '';
        if (!rawContent) continue;

        return parseAssistantJson(
          rawContent,
          modelName,
          contextPayload.jurisdiction,
          startTime,
          cfg.provider
        );
      } catch (err) {
        bestError = err;
      }
    }
  }

  throw bestError || new Error('Failed to reach AI provider.');
}
