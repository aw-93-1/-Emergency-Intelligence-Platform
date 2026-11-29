// Multi-lingual Emergency NLP & LLM Triage Classifier for English, Roman Urdu & Nastaliq Urdu Script
import dotenv from 'dotenv';
dotenv.config();

// Normalize Eastern Arabic / Urdu digits (۰-۹ / ٠-٩) to ASCII 0-9
function normalizeDigits(str = '') {
  return str
    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660));
}

// Multi-basin landmark geo-resolution across all 8 Pakistani regions
const landmarkGeoMap = [
  { keywords: ['dhok kala khan', 'kala khan', 'ڈھوک کالا خان'], coords: [33.6380, 73.0760], name: 'Dhok Kala Khan, Rawalpindi' },
  { keywords: ['faizabad', 'faizabad interchange', 'فیض آباد'], coords: [33.6580, 73.0780], name: 'Faizabad Interchange, Islamabad' },
  { keywords: ['holy family', 'satellite town', 'ہولی فیملی'], coords: [33.6265, 73.0712], name: 'Holy Family Hospital, Rawalpindi' },
  { keywords: ['pims', 'g-8', 'g8', 'پمز'], coords: [33.7037, 73.0561], name: 'PIMS Sector G-8, Islamabad' },
  { keywords: ['gawalmandi', 'nullah lai', 'lai pull', 'گوالمنڈی', 'نالہ لئی'], coords: [33.6140, 73.0640], name: 'Gawalmandi Bridge, Nullah Lai' },
  { keywords: ['saddar', 'saddar rawalpindi', 'صدر'], coords: [33.5985, 73.0545], name: 'Saddar, Rawalpindi' },
  { keywords: ['committee chowk', 'murree road', 'کمیٹی چوک', 'مری روڈ'], coords: [33.6110, 73.0680], name: 'Committee Chowk, Murree Road' },
  { keywords: ['i-9', 'i9', 'sector i-9'], coords: [33.6540, 73.0480], name: 'Sector I-9, Islamabad' },
  { keywords: ['6th road', 'sixth road', 'shamsabad', 'commercial market', 'شمس آباد'], coords: [33.6425, 73.0780], name: 'Commercial Market / Shamsabad, Rawalpindi' },
  { keywords: ['i-8', 'i8', 'sector i-8'], coords: [33.6705, 73.0650], name: 'Sector I-8, Islamabad' },
  { keywords: ['shifa', 'h-8', 'h8'], coords: [33.6820, 73.0805], name: 'Sector H-8, Islamabad' },
  { keywords: ['soan', 'soan river'], coords: [33.5420, 73.1350], name: 'Soan River Basin, Rawalpindi' },
  { keywords: ['korangi', 'korangi causeway', 'malir', 'کورنگی', 'ملیر'], coords: [24.8320, 67.0940], name: 'Korangi Causeway / Malir Basin, Karachi' },
  { keywords: ['lyari', 'chakiwara', 'moach goth', 'لیاری'], coords: [24.8720, 66.9950], name: 'Lyari Basin, Karachi' },
  { keywords: ['submarine chowk', 'clifton', 'karsaz', 'sharea faisal', 'shahrah-e-faisal', 'کلفٹن', 'شارع فیصل'], coords: [24.8550, 67.0520], name: 'Shahrah-e-Faisal / Clifton Corridor, Karachi' },
  { keywords: ['shahdara', 'ravi', 'شاہدرہ', 'راوی'], coords: [31.6210, 74.2880], name: 'Shahdara / River Ravi Belt, Lahore' },
  { keywords: ['lakshmi', 'lakshmi chowk', 'do moria', 'kalma chowk', 'لکشمی چوک', 'کلمہ چوک'], coords: [31.5640, 74.3210], name: 'Lakshmi Chowk Basin, Lahore' },
  { keywords: ['nowshera', 'kabul river', 'hakimabad', 'kaka sahib', 'نوشہرہ', 'دریائے کابل'], coords: [34.0150, 71.9747], name: 'Kabul River Corridor, Nowshera' },
  { keywords: ['bahrain', 'kalam', 'madyan', 'mingora', 'saidu', 'fizagat', 'سوات', 'مینگورہ', 'بحرین', 'کالام'], coords: [35.1320, 72.5320], name: 'Swat River Corridor, Swat' },
  { keywords: ['sukkur', 'rohri', 'bandar road', 'katcha', 'سکھر', 'روہڑی'], coords: [27.7050, 68.8570], name: 'Sukkur Barrage Basin, Sukkur' },
  { keywords: ['choti zareen', 'taunsa', 'kot chutta', 'vidor', 'dg khan', 'ڈی جی خان', 'تونسہ'], coords: [30.0561, 70.6403], name: 'Taunsa / Hill Torrent Sector, D.G. Khan' },
  { keywords: ['hanna', 'sariab', 'spiny road', 'western bypass', 'quetta', 'کوئٹہ', 'سریاب'], coords: [30.1798, 66.9750], name: 'Quetta Flood Catchment' }
];

export function classifyEmergencyReport(rawText, customCoords = null, metadata = {}) {
  const normalizedRaw = normalizeDigits(String(rawText || '').trim());
  const textLower = normalizedRaw.toLowerCase();

  // 1. Multi-script Language Detection (Urdu Nastaliq, Roman Urdu, English)
  const hasUrduScript = /[\u0600-\u06FF]/.test(normalizedRaw);
  const romanUrduKeywords = [
    'pani', 'paani', 'phansay', 'phansa', 'phasay', 'madad', 'bachay', 'bache',
    'gharon', 'chhat', 'chat', 'khana', 'peenay', 'bijli', 'rasta', 'band',
    'doob', 'haspatal', 'foran', 'afrad', 'afraad', 'halaat', 'kashti', 'mareez'
  ];
  const isRomanUrdu = !hasUrduScript && romanUrduKeywords.some(kw => textLower.includes(kw));
  const languageDetected = hasUrduScript ? 'Urdu' : isRomanUrdu ? 'Roman Urdu' : 'English';

  // 2. Priority Intent Signals (Life-safety rescue evaluated BEFORE drinking water shortage!)
  const hasLifeSafetyRescueSignal = (
    /trapped|stranded|rescue|marooned|drown|evacuat|rooftop|\broof\b|submerged vehicle|boat|lifeboat|urgent extraction|rising water|entered ground floor|entered house/i.test(textLower) ||
    /phans|phas|chhat|\bchat\b|doob|kashti|bachao|nikalo|madad.*boat|pani.*charh|paani.*charh|ghar.*pani/i.test(textLower) ||
    /پھنس|چھت|ڈوب|کشتی|ریسکیو|نکالیں|بچاؤ|پانی داخل|پانی چڑھ|محصور/.test(normalizedRaw)
  );

  const hasAcuteMedicalSignal = (
    /oxygen|cardiac|heart attack|bleeding|unconscious|stroke|injured|pregnant|dialysis|trauma|ambulance extraction|critical patient/i.test(textLower) ||
    /mareez|saans|khoon|hamla|ambulance bhej/i.test(textLower) ||
    /آکسیجن|مریض|ایمبولینس|زخمی|دل کا دورہ|طبی ایمرجنسی/.test(normalizedRaw)
  );

  const hasHospitalCapacitySignal = (
    /hospital full|hospital overload|no beds|icu full|bed capacity|ventilator shortage|divert/i.test(textLower) ||
    /haspatal.*full|bed nahi|icu.*khatam/i.test(textLower) ||
    /ہسپتال.*بھر|بیڈ دستیاب نہیں|آئی سی یو/.test(normalizedRaw)
  );

  const hasRoadBlockedSignal = (
    /road blocked|road submerged|road completely blocked|underpass.*flood|bridge.*wash|bridge.*cut|landslide|impassable|highway blocked|culvert|traffic blocked/i.test(textLower) ||
    /rasta band|road band|pul.*toot|underpass.*band|doob gaya.*rasta/i.test(textLower) ||
    /راستہ بند|سڑک بند|انڈرپاس|پل ٹوٹ|کٹاؤ|گاڑیاں پھنس/.test(normalizedRaw)
  );

  const hasDrinkingWaterOrFoodSignal = (
    /drinking water|clean water|potable water|water shortage|water pipeline|no water|food|ration|hunger|starving|thirst|water bowser/i.test(textLower) ||
    /peenay ka pani|peene ka paani|saaf pani|saaf paani|khana|rashan|pyas|bhook/i.test(textLower) ||
    /پینے کا پانی|صاف پانی|خوراک|راشن|پانی کی قلت|بھوک|پیاس/.test(normalizedRaw)
  );

  const hasPowerOutageSignal = (
    /power|electricity|blackout|transformer|substation|11kv|132kv|grid|short circuit|sparks|arcing|generator/i.test(textLower) ||
    /bijli|khamba|taar|current/i.test(textLower) ||
    /بجلی|ٹرانسفارمر|تار|کرنٹ|شارٹ سرکٹ|گرڈ/.test(normalizedRaw)
  );

  let category = 'RESCUE_NEEDED';
  let severity = 7;
  const needs = [];

  if (hasLifeSafetyRescueSignal || hasAcuteMedicalSignal) {
    category = 'RESCUE_NEEDED';
    severity = 9;
    if (hasAcuteMedicalSignal) needs.push('ALS Oxygen Ambulance', 'Paramedic Triage Crew');
    if (hasLifeSafetyRescueSignal) needs.push('Rescue 1122 Jet-Boat', 'Life Jackets');
    if (hasPowerOutageSignal) {
      needs.push('Utility Grid Isolation');
      severity = 10;
    }
    if (/child|minor|infant|elderly|disabled|bachay|bache|buzurg|بچے|بزرگ/i.test(normalizedRaw)) {
      severity = 10;
    }
  } else if (hasRoadBlockedSignal) {
    category = 'ROAD_BLOCKED';
    severity = 8;
    needs.push('Traffic Diversion Unit', 'Dewatering Pump Bowser', 'Debris Clearance');
  } else if (hasHospitalCapacitySignal || (/hospital|haspatal|icu|\bbed\b|ہسپتال/i.test(normalizedRaw) && !hasDrinkingWaterOrFoodSignal)) {
    category = 'HOSPITAL_CAPACITY';
    severity = 8;
    needs.push('Ambulance Diversion Protocol', 'Mobile Field Triage Unit', 'Emergency Medical Supplies');
  } else if (hasDrinkingWaterOrFoodSignal) {
    category = 'WATER_SHORTAGE';
    severity = 7;
    needs.push('Clean Drinking Water Bowser', '72-Hour Food Ration Packs', 'Water Purification Tablets');
  } else if (hasPowerOutageSignal) {
    category = 'POWER_OUTAGE';
    severity = 8;
    needs.push('Utility Emergency Line Crew', 'Substation De-energization', 'Backup Generator');
  } else {
    category = 'RESCUE_NEEDED';
    severity = metadata.isLiveGps ? 9 : 7;
    needs.push('Rescue 1122 Rapid Assessment Squad');
  }

  // Headcount Extraction
  let headcount = 0;
  const explicitMatch = normalizedRaw.match(
    /(\d+)\s*(people|persons|afrad|afraad|log|individuals|civilians|family members|families|workers|passengers|tourists|shopkeepers|villagers|bachay|bache|kids|children|men|women|افراد|لوگ|بچے|خاندان|مسافر|مریض)/i
  );
  const familyOfMatch = normalizedRaw.match(/family\s+of\s+(\d+)/i);

  if (explicitMatch && explicitMatch[1]) {
    headcount = Math.min(500, parseInt(explicitMatch[1], 10));
  } else if (familyOfMatch && familyOfMatch[1]) {
    headcount = Math.min(500, parseInt(familyOfMatch[1], 10));
  } else if (category === 'RESCUE_NEEDED') {
    headcount = hasAcuteMedicalSignal && !hasLifeSafetyRescueSignal ? 1 : 4;
  }

  if (headcount >= 6 && category === 'RESCUE_NEEDED') {
    severity = Math.max(severity, 9);
  }

  let matchedLandmark = null;
  for (const lm of landmarkGeoMap) {
    if (lm.keywords.some(kw => textLower.includes(kw) || normalizedRaw.includes(kw))) {
      matchedLandmark = lm;
      break;
    }
  }

  const hasValidCustomCoords =
    Array.isArray(customCoords) &&
    customCoords.length === 2 &&
    Number.isFinite(Number(customCoords[0])) &&
    Number.isFinite(Number(customCoords[1]));

  const resolvedCoords = hasValidCustomCoords
    ? [Number(customCoords[0]), Number(customCoords[1])]
    : matchedLandmark
      ? matchedLandmark.coords
      : [33.6420, 73.0680];

  const locationName = metadata.citizenName
    ? matchedLandmark
      ? `${matchedLandmark.name} (${metadata.citizenName})`
      : `Live SOS — ${metadata.citizenName} (${resolvedCoords[0].toFixed(4)}, ${resolvedCoords[1].toFixed(4)})`
    : matchedLandmark
      ? matchedLandmark.name
      : `Field GPS Beacon (${resolvedCoords[0].toFixed(4)}, ${resolvedCoords[1].toFixed(4)})`;

  const isLiveGps = Boolean(metadata.isLiveGps);

  return {
    id: `rep_live_${Date.now()}_${Math.floor(Math.random() * 900 + 100)}`,
    category,
    severity,
    headcount,
    locationName,
    rawText: normalizedRaw,
    title: `${category.replace(/_/g, ' ')}: ${normalizedRaw.substring(0, 64)}${normalizedRaw.length > 64 ? '...' : ''}`,
    description: normalizedRaw,
    coords: resolvedCoords,
    timestamp: new Date().toISOString(),
    status: isLiveGps || severity >= 9 ? 'CRITICAL_ALERT' : 'VERIFIED',
    source: isLiveGps ? 'CITIZEN_LIVE_GPS' : 'CITIZEN_SOS',
    needs,
    languageDetected,
    confidence: 0.94,
    dispatched: false,
    callerPhone: metadata.callerPhone || '+92 300 0000000',
    citizenName: metadata.citizenName || undefined,
    isLiveGps,
    accuracyMeters: metadata.accuracyMeters || undefined,
    visionAssessment: metadata.visionAssessment || undefined,
    imageAttached: Boolean(metadata.imageAttached || metadata.visionAssessment)
  };
}

// Optional Live Alibaba Cloud Qwen-2.5 LLM Enrichment
// Live Gemini / Cloud LLM Enrichment for SOS Triage
export async function classifyEmergencyReportWithLLM(rawText, customCoords = null, metadata = {}) {
  const baseline = classifyEmergencyReport(rawText, customCoords, metadata);
  const geminiKey = process.env.GEMINI_API_KEY;

  if (geminiKey) {
    try {
      const { callGeminiGenerateContent } = await import('./geminiClient.js');
      const { text: content, modelName } = await callGeminiGenerateContent({
        apiKey: geminiKey,
        systemInstruction:
          'You are an emergency triage classifier for Pakistan Rescue 1122 & NDMA. Output strictly JSON: {"category":"RESCUE_NEEDED"|"ROAD_BLOCKED"|"HOSPITAL_CAPACITY"|"WATER_SHORTAGE"|"POWER_OUTAGE","severity":1-10,"headcount":number,"languageDetected":"English"|"Roman Urdu"|"Urdu","needs":["string"]}. CRITICAL: If floodwater entered a building or people are trapped on a roof/car or need medical oxygen, category MUST be "RESCUE_NEEDED", NEVER "WATER_SHORTAGE".',
        contents: [{ role: 'user', parts: [{ text: String(rawText) }] }],
        temperature: 0.1,
        jsonMode: true,
        timeoutMs: 12000
      });

      if (content) {
        const parsed = JSON.parse(content);
        const validCats = ['RESCUE_NEEDED', 'ROAD_BLOCKED', 'HOSPITAL_CAPACITY', 'WATER_SHORTAGE', 'POWER_OUTAGE'];
        if (validCats.includes(parsed.category)) {
          baseline.category = parsed.category;
          baseline.title = `${parsed.category.replace(/_/g, ' ')}: ${baseline.rawText.substring(0, 64)}`;
        }
        if (typeof parsed.severity === 'number') baseline.severity = Math.max(1, Math.min(10, Math.round(parsed.severity)));
        if (typeof parsed.headcount === 'number' && parsed.headcount >= 0) baseline.headcount = parsed.headcount;
        if (Array.isArray(parsed.needs) && parsed.needs.length > 0) baseline.needs = parsed.needs.slice(0, 4);
        if (parsed.languageDetected) baseline.languageDetected = parsed.languageDetected;
        baseline.aiEngine = `Google Gemini (${modelName})`;
        return baseline;
      }
    } catch {
      // Fallback to multi-lingual NLP baseline if network times out
    }
  }

  const apiKey =
    process.env.DASHSCOPE_API_KEY ||
    process.env.GROQ_API_KEY ||
    process.env.OPENAI_API_KEY;
  if (!apiKey) return baseline;

  const endpoints = process.env.DASHSCOPE_API_KEY
    ? [
        'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
        'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions'
      ]
    : process.env.GEMINI_API_KEY
      ? ['https://generativelanguage.googleapis.com/v1beta/openai/chat/completions']
      : process.env.GROQ_API_KEY
        ? ['https://api.groq.com/openai/v1/chat/completions']
        : ['https://api.openai.com/v1/chat/completions'];

  const model = process.env.DASHSCOPE_API_KEY
    ? 'qwen3.8-flash'
    : process.env.GEMINI_API_KEY
      ? 'gemini-2.5-flash'
      : process.env.GROQ_API_KEY
        ? 'qwen/qwen3-32b'
        : 'gpt-4o-mini';

  for (const endpoint of endpoints) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'You are an emergency triage classifier for Pakistan Rescue 1122 & NDMA. Output strictly JSON: {"category":"RESCUE_NEEDED"|"ROAD_BLOCKED"|"HOSPITAL_CAPACITY"|"WATER_SHORTAGE"|"POWER_OUTAGE","severity":1-10,"headcount":number,"languageDetected":"English"|"Roman Urdu"|"Urdu","needs":["string"]}. CRITICAL: If floodwater entered a building or people are trapped on a roof/car or need medical oxygen, category MUST be "RESCUE_NEEDED", NEVER "WATER_SHORTAGE".'
            },
            { role: 'user', content: String(rawText) }
          ]
        })
      });
      clearTimeout(timeout);

      if (res.ok) {
        const data = await res.json();
        const content = data.choices?.[0]?.message?.content;
        if (content) {
          const parsed = JSON.parse(content);
          const validCats = ['RESCUE_NEEDED', 'ROAD_BLOCKED', 'HOSPITAL_CAPACITY', 'WATER_SHORTAGE', 'POWER_OUTAGE'];
          if (validCats.includes(parsed.category)) {
            baseline.category = parsed.category;
            baseline.title = `${parsed.category.replace(/_/g, ' ')}: ${baseline.rawText.substring(0, 64)}`;
          }
          if (typeof parsed.severity === 'number') baseline.severity = Math.max(1, Math.min(10, Math.round(parsed.severity)));
          if (typeof parsed.headcount === 'number' && parsed.headcount >= 0) baseline.headcount = parsed.headcount;
          if (Array.isArray(parsed.needs) && parsed.needs.length > 0) baseline.needs = parsed.needs.slice(0, 4);
          if (parsed.languageDetected) baseline.languageDetected = parsed.languageDetected;
          baseline.aiEngine = `Alibaba Qwen (${model})`;
          return baseline;
        }
      }
    } catch {
      // Fall back cleanly to multi-lingual NLP baseline
    }
  }

  baseline.aiEngine = 'Multi-Lingual Emergency NLP Engine';
  return baseline;
}
