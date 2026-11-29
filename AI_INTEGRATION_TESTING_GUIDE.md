# How to Check Gemini Integration in CrisisMap Pakistan

## Quick Localhost Links

1. **Web Application:** http://localhost:5173
2. **Commander Gemini Status:** http://localhost:3001/api/qwen-chat/status
3. **Gemini Vision Status:** http://localhost:3001/api/vision/status
4. **Backend Health Gateway:** http://localhost:3001

---

## 1. Check Status URL

Open http://localhost:3001/api/qwen-chat/status in your browser:
- `"liveApiConfigured": true`
- `"provider": "Google Gemini (gemini-2.5-flash)"`

---

## 2. Test Commander Gemini (Chat Copilot)

1. Open http://localhost:5173
2. Click **"Authenticate & Enter EOC"** → **"⚡ 1-CLICK DEMO COMMANDER ACCESS"**.
3. Click **"COMMANDER GEMINI"** at the bottom-right corner.
4. Ask any open-ended question about active incidents, hospital capacities, or rescue priorities.

---

## 3. Test Gemini Vision (Flood Photo Scanner)

1. Click **"GEMINI VISION"** at the bottom-right corner (or in Citizen Mode → **Attach Flood Photo**).
2. Click **"Upload Custom Photo"** and select any image to test water depth and hazard detection.

---

## 4. Test Citizen SOS Triage (English / Roman Urdu / اردو)

1. Open http://localhost:5173/#citizen
2. Select a quick chip or type an emergency description and click **"BROADCAST EMERGENCY SOS"**.
3. Verify the assigned triage category and severity on the confirmation card and EOC dashboard.
