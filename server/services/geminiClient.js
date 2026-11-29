import https from 'https';
import dns from 'dns';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  // Ignore on older runtimes
}

export function getActiveGeminiKey(overrideKey) {
  const candidate = (
    overrideKey ||
    process.env.GEMINI_API_KEY ||
    ''
  ).trim();
  if (candidate) return candidate;

  const fallback = (process.env.DASHSCOPE_API_KEY || '').trim();
  if (fallback.startsWith('AIza') || fallback.startsWith('AQ.')) {
    return fallback;
  }
  return '';
}

export function postHttpsJsonIPv4(urlString, payloadObj, headers = {}, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlString);
    const body = JSON.stringify(payloadObj);

    const req = https.request(
      {
        hostname: url.hostname,
        port: url.port || 443,
        path: url.pathname + url.search,
        method: 'POST',
        family: 4,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          ...headers
        },
        timeout: timeoutMs
      },
      res => {
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = JSON.parse(raw);
          } catch {
            json = null;
          }
          resolve({
            ok: res.statusCode >= 200 && res.statusCode < 300,
            status: res.statusCode,
            json,
            raw
          });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Request timed out after ${timeoutMs}ms`));
    });
    req.on('error', err => reject(err));
    req.write(body);
    req.end();
  });
}

export async function callGeminiGenerateContent({
  apiKey,
  systemInstruction,
  contents,
  temperature = 0.25,
  jsonMode = true,
  timeoutMs = 30000
}) {
  const models = [
    process.env.GEMINI_MODEL,
    'gemini-3-flash-preview',
    'gemini-3.8-flash'
  ].filter(Boolean);

  let lastError = null;

  for (const modelName of models) {
    try {
      const generationConfig = {
        temperature
      };
      if (jsonMode) {
        generationConfig.responseMimeType = 'application/json';
      }
      if (modelName.includes('gemini-3.8')) {
        generationConfig.thinkingConfig = { thinkingLevel: 'MINIMAL' };
      }

      const payload = {
        contents,
        generationConfig
      };
      if (systemInstruction) {
        payload.systemInstruction = {
          parts: [{ text: systemInstruction }]
        };
      }

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        modelName
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await postHttpsJsonIPv4(endpoint, payload, {}, timeoutMs);

      if (!res.ok) {
        const msg =
          res.json?.error?.message ||
          `Gemini API HTTP ${res.status}`;
        lastError = new Error(msg);
        if (res.status === 400 && msg.includes('thinkingLevel')) {
          // Retry once without thinkingConfig if model rejects thinkingLevel
          delete payload.generationConfig.thinkingConfig;
          const retry = await postHttpsJsonIPv4(endpoint, payload, {}, timeoutMs);
          if (retry.ok) {
            const retryParts = retry.json?.candidates?.[0]?.content?.parts || [];
            const retryText = retryParts
              .filter(p => !p.thought)
              .map(p => p.text || '')
              .join('')
              .trim();
            if (retryText) return { text: retryText, modelName };
          }
        }
        continue;
      }

      const parts = res.json?.candidates?.[0]?.content?.parts || [];
      const text = parts
        .filter(p => !p.thought)
        .map(p => p.text || '')
        .join('')
        .trim();

      if (text) {
        return { text, modelName };
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('Gemini API request failed.');
}
