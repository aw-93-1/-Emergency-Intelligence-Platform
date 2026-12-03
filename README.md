# 🚨 CrisisMap Pakistan — Emergency Intelligence & Tactical Decision Platform

<div align="center">

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React_18-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite_5-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Node.js](https://img.shields.io/badge/Node.js_22-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js_4-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![Socket.io](https://img.shields.io/badge/Socket.io-010101?style=for-the-badge&logo=socketdotio&logoColor=white)](https://socket.io/)
[![Leaflet GIS](https://img.shields.io/badge/Leaflet_GIS-199900?style=for-the-badge&logo=leaflet&logoColor=white)](https://leafletjs.com/)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white)](https://aistudio.google.com/)
[![Copernicus GloFAS](https://img.shields.io/badge/ESA_Copernicus_GloFAS-003399?style=for-the-badge&logo=european-space-agency&logoColor=white)](https://www.globalfloods.eu/)
[![Vercel Deployment](https://img.shields.io/badge/Deployed_on_Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://emergency-intelligence-platform.vercel.app/)
[![API Gateway](https://img.shields.io/badge/API_Gateway-Vercel_Cloud-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://crisismap-pakistan-api.vercel.app/)

</div>

> **CrisisMap Pakistan** is a mission-critical disaster response and tactical coordination platform engineered for the **National Disaster Management Authority (NDMA)**, **Provincial Disaster Management Authorities (PDMAs)**, **Rescue 1122**, and regional Emergency Operations Centers (EOCs).
>
> Built with resilient engineering, it connects real-time citizen distress beacons with emergency dispatch operations—featuring **live GPS citizen survival mode with offline PWA queueing & 2G SMS fallback**, **multi-region adaptation across 8 disaster-prone Pakistani basins**, **live Copernicus GloFAS river streamflow telemetry**, **Google Gemini Vision flood photo assessment**, **Commander Gemini EOC Copilot**, **polygon hazard-avoiding OSRM road routing**, and **atomic ACID state persistence**.

---

## 🌐 Live Deployments

| Component | Platform | Status | URL |
| :--- | :--- | :--- | :--- |
| **Frontend Web Application** | **Vercel** | [![Vercel](https://img.shields.io/badge/Vercel-Operational-black?logo=vercel)](https://emergency-intelligence-platform.vercel.app/) | [emergency-intelligence-platform.vercel.app](https://emergency-intelligence-platform.vercel.app/) |
| **Backend REST & Gemini API** | **Vercel Cloud** | [![Vercel](https://img.shields.io/badge/Vercel_API-Live-black?logo=vercel)](https://crisismap-pakistan-api.vercel.app/) | [crisismap-pakistan-api.vercel.app](https://crisismap-pakistan-api.vercel.app/) |

---

## 📌 Table of Contents
1. [From Chaos to Real-World Impact](#-from-chaos-to-real-world-impact)
2. [Dual-Role System Architecture](#-dual-role-system-architecture)
3. [Interactive Tech Stack](#-interactive-tech-stack)
4. [Key System Capabilities](#-key-system-capabilities)
5. [Commander Gemini EOC Copilot](#-commander-gemini-eoc-copilot)
6. [Live Environmental & Space API Ingestion](#-live-environmental--space-api-ingestion)
7. [Multi-Region Geospatial Coverage](#-multi-region-geospatial-coverage)
8. [Operational Workflows](#-operational-workflows)
9. [Deployment Guide (Vercel Full-Stack)](#-deployment-guide-vercel-full-stack)
10. [Local Quickstart & Installation](#-local-quickstart--installation)
11. [API Endpoints Reference](#-api-endpoints-reference)
12. [Live Stage Demo Sequence (3 Minutes)](#-live-stage-demo-sequence-3-minutes)
13. [License & Acknowledgments](#-license--acknowledgments)

---

## ⚠️ From Chaos to Real-World Impact

During severe monsoon inundations, glacial lake outburst floods (GLOFs), and urban flash flooding:
* **The Reality of Disaster Rooms:** Dispatchers receive urgent distress messages in English, Urdu (`اردو`), and phonetic Roman Urdu, often during degraded cellular connectivity.
* **Information Asymmetry:** First responders deploy without knowing about submerged 11kV transformers, blocked underpasses, or which trauma hospitals have reached full ICU saturation.

### 💡 How CrisisMap Solves This:
* **Live GPS Citizen Survival + Offline Resilience:** Connects directly to device hardware (`navigator.geolocation.watchPosition`) to establish exact coordinates, computes the nearest safe shelter via Haversine geodesic distance, queues SOS reports offline via Service Worker + `localStorage`, and provides a 1-tap **2G SMS (`sms:1122`)** fallback.
* **Google Gemini Triage & Reasoning:** Uses Google Gemini (`gemini-3-flash-preview`) across **Commander Gemini** (grounded in live telemetry), **Gemini Vision** (flood photo depth & hazard detection), and **Multi-Language SOS Triage** (English, Roman Urdu, and اردو).
* **Polygon Hazard-Avoiding Routing:** Queries real road geometry via OSRM and dynamically computes multi-waypoint detours around active flood hazard polygons to reach hospitals with open ICU beds.
* **Zero-Loss ACID Persistence:** Atomic file transactions guarantee state survival across local restarts and serverless invocations.

---

## 👥 Dual-Role System Architecture

CrisisMap delivers specialized interfaces tailored to both sides of disaster operations:

```
                                  [ DISASTER INCIDENT ENVIRONMENT ]
                                                 │
                   ┌─────────────────────────────┴─────────────────────────────┐
                   ▼                                                           ▼
       [ 📱 CITIZEN SURVIVAL MODE ]                                [ 🛰️ COMMANDER EOC MODE ]
       • Real-time Device GPS Watch                                • Interactive 60 FPS Leaflet GIS
       • Dynamic Nearest Shelter Finder                            • RainViewer Doppler Radar Overlay
       • Urdu / Roman Urdu / English Voice SOS                     • Multi-Criteria Priority Dispatch Solver
       • Offline SOS Queue + 2G SMS Fallback                       • Polygon Hazard-Avoiding Road Detours
       • Gemini Vision Flood Photo Scanner                         • Commander Gemini EOC Copilot
                   │                                                           │
                   └──────────────────► [ LIVE TELEMETRY SYNC ] ◄──────────────┘
                                                 │
                                                 ▼
                               [ NODE.JS + EXPRESS API GATEWAY ]
                               • Google Gemini (Chat, Vision & Triage)
                               • Open-Meteo & Copernicus GloFAS
                               • USGS Global Earthquake Feed
                               • OpenStreetMap + OSRM Routing
```

---

## 💻 Interactive Tech Stack

<div align="center">

### 🎨 Frontend & Client-Side GIS

| Technology | Badge & Logo | Role in Architecture |
| :--- | :--- | :--- |
| **React 18** | [![React](https://img.shields.io/badge/React_18-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/) | Component state management, reactive context providers & clean UI updates |
| **TypeScript** | [![TypeScript](https://img.shields.io/badge/TypeScript_5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/) | Strict type safety for GIS geo-coordinates, disaster reports, and telemetry payloads |
| **Vite 5** | [![Vite](https://img.shields.io/badge/Vite_5-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/) | Fast HMR, vendor code-splitting (`manualChunks`), and PWA asset bundling |
| **Tailwind CSS** | [![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_3-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/) | High-contrast dark mode styling & responsive layouts |
| **Leaflet GIS** | [![Leaflet](https://img.shields.io/badge/Leaflet_GIS-199900?style=for-the-badge&logo=leaflet&logoColor=white)](https://leafletjs.com/) | 60 FPS interactive maps, flood hazard polygons, and animated unit markers |
| **Socket.io Client** | [![Socket.io](https://img.shields.io/badge/Socket.io_Client-010101?style=for-the-badge&logo=socketdotio&logoColor=white)](https://socket.io/) | Real-time event streaming for citizen SOS alerts and unit dispatch updates |
| **HTML5 Canvas** | [![HTML5 Canvas](https://img.shields.io/badge/HTML5_Canvas-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API) | Client-side 40ms image downscaling (12MB $\to$ 250KB) before upload |

<br/>

### ⚙️ Backend & Decision Systems

| Technology | Badge & Logo | Role in Architecture |
| :--- | :--- | :--- |
| **Node.js** | [![Node.js](https://img.shields.io/badge/Node.js_22-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/) | High-throughput asynchronous runtime (ES Modules, IPv4-resilient HTTPS transport) |
| **Express.js** | [![Express.js](https://img.shields.io/badge/Express.js_4-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/) | RESTful API routing, multi-region telemetry controllers, and HMAC auth tokens |
| **Socket.io Server** | [![Socket.io](https://img.shields.io/badge/Socket.io_Server-010101?style=for-the-badge&logo=socketdotio&logoColor=white)](https://socket.io/) | Live EOC broadcast engine distributing emergency alerts across connected clients |
| **ACID JSON Store** | [![JSON Database](https://img.shields.io/badge/ACID_JSON_Store-4B5563?style=for-the-badge&logo=json&logoColor=white)](https://www.json.org/) | Atomic transaction persistence engine (`server/data/emergency_db.json`) |

<br/>

### 🤖 Google Gemini & Planetary APIs

| Technology | Badge & Logo | Role in Architecture |
| :--- | :--- | :--- |
| **Google Gemini** | [![Google Gemini](https://img.shields.io/badge/Google_Gemini-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white)](https://aistudio.google.com/) | Powers **Commander Gemini** (telemetry-grounded copilot), **Gemini Vision** (flood photo analysis), and **SOS Triage** |
| **Copernicus GloFAS** | [![Copernicus](https://img.shields.io/badge/ESA_Copernicus_GloFAS-003399?style=for-the-badge&logo=european-space-agency&logoColor=white)](https://www.globalfloods.eu/) | Real-time European Space Agency / ECMWF river streamflow discharge telemetry (m³/s) |
| **Open-Meteo API** | [![Open-Meteo](https://img.shields.io/badge/Open--Meteo_Weather-F39C12?style=for-the-badge&logo=open-meteo&logoColor=white)](https://open-meteo.com/) | High-resolution live temperature, humidity, precipitation, and wind gust telemetry |
| **RainViewer Radar** | [![RainViewer](https://img.shields.io/badge/RainViewer_Radar-3498DB?style=for-the-badge&logo=radar&logoColor=white)](https://www.rainviewer.com/api.html) | Global real-time Doppler rain radar tile overlays for tracking active storm cells |
| **OpenStreetMap & OSRM** | [![OpenStreetMap](https://img.shields.io/badge/OpenStreetMap-7EBC6F?style=for-the-badge&logo=openstreetmap&logoColor=white)](https://www.openstreetmap.org/) | Hospital infrastructure coordinates and polygon-avoiding road routing |
| **USGS & GDACS** | [![USGS](https://img.shields.io/badge/USGS_&_GDACS-E03C31?style=for-the-badge)](https://earthquake.usgs.gov/) | Live regional seismic events and humanitarian disaster alerts |

</div>

---

## 🌟 Key System Capabilities

### 1. 📱 Citizen Survival Mode (Live GPS + Offline Ready)
* **Hardware GPS Positioning:** Tracks accurate coordinates via HTML5 Geolocation API (`navigator.geolocation.watchPosition`).
* **Live Geodesic Shelter Calculation:** Sorts provincial shelters and calculates exact distance and transit time from the citizen's live coordinates.
* **Voice & Photo Distress Reporting:** Supports voice input (Urdu / Roman Urdu / English) and client-side photo compression.
* **Offline Queue & 2G SMS Backup:** Queues reports automatically if mobile internet drops and syncs upon reconnection, alongside a 1-tap `sms:1122` GPS fallback.

### 2. 👁️ Gemini Vision Damage Assessment
* **Flood Depth Estimation:** Estimates water depth in meters and assigns clear priority levels from uploaded field photos.
* **Stranded Person Detection:** Identifies marooned individuals on rooftops, balconies, and vehicles with localized bounding boxes.
* **Structural & Electrical Safety Checks:** Flags submerged transformers, utility lines, and compromised masonry walls.
* **Regional Sample Scenes:** Includes calibrated landmark scenarios across Pakistani floodplains (Faizabad Underpass, Korangi Causeway, Nowshera Bridge, Swat Mingora Bypass, Sukkur Barrage).

### 3. 🤖 Commander Gemini EOC Copilot
* **Real-Time Telemetry Grounding (Structured RAG):** Injects the active city's live hospitals, ICU bed counts, up to 50 citizen SOS reports, blocked roads, weather, river levels, deployed units, and relief stocks into Google Gemini on every query.
* **Multi-Language Support:** Responds naturally in English, Urdu (`اردو`), and Roman Urdu.
* **1-Click Tactical Actions:** Surfaces direct action buttons (`Plot Safe Evacuation Route`, `Open Resource Dispatch Matrix`, `Generate Official SITREP`).

### 4. 🌊 Live Copernicus GloFAS & Basin Hydrology
* **Copernicus Global Flood Awareness System (GloFAS):** Ingests European Space Agency / ECMWF hydrological streamflow discharge (`m³/s`) across the Indus, Kabul, Ravi, Swat, and Nullah Lai basins.

### 5. 🚑 Polygon Hazard-Avoiding OSRM Routing
* **Obstacle-Avoiding Road Detours:** Checks road segments against flooded hazard polygons and computes multi-waypoint OSRM detours to trauma hospitals with available ICU capacity.

### 6. 📄 One-Click Official NDMA Situation Report (SITREP)
* **Standardized Executive Briefing:** Compiles active alert posture, trapped civilian headcounts, hospital bed occupancy, river discharge, and deployed units into a print-ready PDF or radio briefing.

---

## 🤖 Commander Gemini EOC Copilot

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│  Commander Gemini  •  Islamabad / Rawalpindi                                     │
│  📍 Islamabad   🏥 31 Beds Free (12 ICU)   🚨 6 Active Reports                   │
├──────────────────────────────────────────────────────────────────────────────────┤
│  User: "Which hospitals have ICU beds available right now, and how do we         │
│         route around flooded roads?"                                             │
│                                                                                  │
│  Commander Gemini:                                                               │
│  • PIMS Islamabad currently has 12 ICU beds free (31 total beds open) and        │
│    should receive critical casualties first.                                     │
│  • Holy Family Rawalpindi is near capacity — divert new trauma dispatches        │
│    via the elevated 9th Avenue corridor to bypass Faizabad inundation.           │
│                                                                                  │
│  [ 🧭 Plot Safe Evacuation Route → ]                                             │
└──────────────────────────────────────────────────────────────────────────────────┘
```

| Operational Domain | Example Question | Grounded Telemetry Used |
| :--- | :--- | :--- |
| **Hospitals & ICU Beds** | *"Which hospitals have free ICU beds right now?"* | Live occupied/total beds, free ICU count, capacity %, backup power |
| **Roads & Safe Detours** | *"Which roads are blocked and what is the safest route?"* | Active road closures, flood water depths, recommended detours |
| **Search & Rescue** | *"Where should our 2 rescue boats be deployed first?"* | Active SOS reports ranked by trapped headcount & severity |
| **Relief & Water Stocks** | *"How much drinking water and ration stock is available?"* | Potable water liters, food packs, and staged boats per depot |
| **Situation Briefings** | *"Summarize the situation for NDMA in Roman Urdu."* | Weather, river discharge, active incidents, and deployed fleet |

---

## 🌐 Live Environmental & Space API Ingestion

| Service / API | Provider | Ingested Telemetry |
| :--- | :--- | :--- |
| **Google Gemini API** | Google AI Studio (`gemini-3-flash-preview`) | Conversational EOC copilot, flood photo damage analysis, and multi-lingual SOS triage |
| **Copernicus GloFAS API** | European Space Agency (ESA) / ECMWF | Real-time river streamflow discharge (`m³/s`) and flood forecasting |
| **High-Resolution Weather API** | Open-Meteo | Live temperature, humidity, precipitation, wind speed, gusts, barometric pressure |
| **Doppler Radar API** | RainViewer | Real-time global Doppler radar rain imagery (`maxNativeZoom=7` over-zoom) |
| **Global Seismological Feed** | USGS Earthquake API | Live regional seismic tremors, epicenters, and magnitudes |
| **Humanitarian Disaster Alerts** | UN GDACS & ReliefWeb | Multi-hazard disaster alerts and regional bulletins |
| **Geospatial & Routing** | OpenStreetMap Overpass + OSRM | Real-world hospital locations and hazard-avoiding road geometry |

---

## 🇵🇰 Multi-Region Geospatial Coverage

| Region | Primary River / Drainage Basin | Coordinates | Notable Hazard Profile |
| :--- | :--- | :--- | :--- |
| **Islamabad / Rawalpindi** | Nullah Lai Basin (Kattarian & Gawalmandi) | `33.6844° N, 73.0479° E` | Flash urban flooding, underpass inundation (Faizabad) |
| **Karachi** | Lyari & Malir River Outfalls | `24.8607° N, 67.0011° E` | Urban nullah overflow, coastal surge, causeway submergence |
| **Lahore** | Ravi River Basin (Shahdara) | `31.5204° N, 74.3587° E` | Transboundary river surges, low-lying urban inundation |
| **Nowshera** | Kabul & Indus River Confluence | `34.0153° N, 71.9747° E` | Severe riverine high floods, arterial bridge washouts |
| **Swat** | Swat River Mountain Torrent | `35.2227° N, 72.4258° E` | Glacial lake outburst floods (GLOF), flash mountain torrents |
| **Sukkur** | Indus River (Sukkur Barrage) | `27.7052° N, 68.8574° E` | High-volume riverine flooding, barrage stress |
| **D.G. Khan** | Koh-e-Suleman Hill Torrents | `30.0489° N, 70.6455° E` | Flash hill torrents, breaches in protective bunds |
| **Quetta** | Chiltan Drainage Basin | `30.1798° N, 66.9750° E` | Arid flash floods, structural mud-masonry damage |

---

## 🔄 Operational Workflows

1. **Multi-City Geospatial Switch:** Select any of the 8 Pakistani cities from the top bar; the map flies to that basin, refreshes live Copernicus GloFAS discharge & Open-Meteo weather, updates regional hospitals, and synchronizes Commander Gemini's context.
2. **Citizen Voice & Vision SOS:** A citizen opens **Citizen Survival Mode**, locks hardware GPS, dictates or types a report in English, Urdu, or Roman Urdu, optionally attaches a flood photo analyzed by **Gemini Vision**, and broadcasts an SOS beacon to the EOC map.
3. **Priority Dispatch & Safe Routing:** Commanders review prioritized sectors, dispatch rescue boats/ambulances, reserve hospital ICU beds (synced across all clients), and plot polygon-avoiding evacuation routes.
4. **Executive NDMA SITREP:** Click **NDMA SITREP** to generate a print-ready government briefing with live metrics.

---

## 🚀 Deployment Guide (Vercel Full-Stack)

Both the Vite React frontend and the Express Gemini API gateway run on Vercel:

1. **Backend API Project (`server` root directory):**
   * Includes `server/vercel.json` routing requests to the Express app (`server/index.js`).
   * Add **`GEMINI_API_KEY`** as an encrypted Environment Variable in Vercel Project Settings (`server/.env` is excluded via `.gitignore` so secrets are never pushed to GitHub).
2. **Frontend Web Project (`client` root directory):**
   * Framework Preset: `Vite`, Build Command: `npm run build`, Output Directory: `dist`.
   * Set **`VITE_API_URL`** = `https://crisismap-pakistan-api.vercel.app`.

---

## 💻 Local Quickstart & Installation

### 1. Clone the Repository
```bash
git clone https://github.com/aw-93-1/-Emergency-Intelligence-Platform.git
cd -Emergency-Intelligence-Platform
```

### 2. Configure Backend Environment (`server/.env`)
```bash
cp server/.env.example server/.env
```
Add your Google AI Studio API key inside `server/.env`:
```env
PORT=3001
NODE_ENV=development
GEMINI_API_KEY=your_google_gemini_api_key_here
```

### 3. Start Local Servers
* **Windows (1-Click):** Run `start.bat`
* **Manual Terminal Launch:**
  ```bash
  # Terminal 1 — Backend (http://localhost:3001)
  cd server && npm install && npm run dev

  # Terminal 2 — Frontend (http://localhost:5173)
  cd client && npm install && npm run dev
  ```

Open **`http://localhost:5173`** in your browser.

---

## 📡 API Endpoints Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/qwen-chat` | Sends commander query + live city telemetry snapshot to Google Gemini. |
| `GET` | `/api/qwen-chat/status` | Reports active Google Gemini configuration status. |
| `POST` | `/api/vision/analyze-damage` | Runs Google Gemini Vision flood depth & hazard analysis on an uploaded photo. |
| `GET` | `/api/vision/status` | Reports Gemini Vision connectivity status. |
| `GET` | `/api/vision/presets?regionId={id}` | Returns region-specific sample flood scenarios. |
| `POST` | `/api/reports` | Classifies (English / Roman Urdu / اردو) and stores a citizen SOS report. |
| `GET` | `/api/weather?regionId={id}` | Fetches live Open-Meteo weather & Copernicus GloFAS river discharge (`m³/s`). |
| `GET` | `/api/live-data?regionId={id}` | Returns consolidated hospitals, river gauges, weather, and active reports. |
| `POST` | `/api/route/calculate` | Computes polygon hazard-avoiding OSRM road route to an open hospital. |
| `POST` | `/api/hospitals/:id/reserve` | Reserves a hospital bed and broadcasts updated occupancy. |
| `POST` | `/api/dispatch/approve` | Deploys rescue units to a priority sector. |

---

## ⏱️ Live Stage Demo Sequence (3 Minutes)

| Time | Action | What Viewers See |
| :--- | :--- | :--- |
| **0:00 - 0:45** | **Citizen Mode & Live GPS** | Open **Citizen Survival Mode**, lock live GPS, view nearest shelter distance, and submit an Urdu / Roman Urdu SOS report. |
| **0:45 - 1:30** | **EOC Map & Gemini Vision** | Switch to **Commander Mode**, view the incoming SOS alert on the map, and open **Gemini Vision** to analyze an uploaded photo. |
| **1:30 - 2:15** | **Commander Gemini Copilot** | Open **Commander Gemini** and ask an open-ended question about ICU bed availability and rescue boat priorities. |
| **2:15 - 2:45** | **Hazard-Avoiding Route** | Plot the **Safest Evacuation Route** bypassing flooded hazard polygons to the recommended hospital. |
| **2:45 - 3:00** | **Official NDMA SITREP** | Open **NDMA SITREP** and export/print the formatted operational briefing. |

---

## 📄 License & Acknowledgments
* **License:** Distributed under the MIT License.
* **Emergency SOPs:** Modeled around Pakistan National Disaster Management Authority (NDMA) & Rescue 1122 flood response workflows.
* **Hydrological & Weather Data:** Powered by ESA Copernicus GloFAS, Open-Meteo, and RainViewer.
* **AI Capabilities:** Powered by Google Gemini (`Commander Gemini` & `Gemini Vision`).
