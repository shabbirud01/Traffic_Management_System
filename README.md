# Smart Traffic Enforcement and Management Platform

An intelligent traffic monitoring system that uses computer vision to detect vehicles, track violations, extract number plates, and display real-time analytics on a web dashboard.

## Architecture

```
Traffic Video (Kaggle 4-road intersection)
    |
    v
ML Service (Python)
    ├── YOLOv8 Vehicle Detection (car, bike, bus, truck)
    ├── Centroid-based Vehicle Tracking
    ├── Decision Tree Density Classification
    ├── Violation Detection (wrong lane, illegal turn, overspeeding)
    ├── EasyOCR Number Plate Recognition
    ├── MJPEG Video Stream → Dashboard
    └── REST API → Backend
          |
          v
Backend (Node.js/Express + Socket.IO)
    ├── Supabase PostgreSQL Database
    ├── JWT Authentication
    └── Real-time WebSocket Broadcasts
          |
          v
Frontend Dashboard (Next.js + Tailwind)
    ├── Live Camera Feed (MJPEG)
    ├── Real-time Violation Alerts
    ├── Traffic Analytics Charts
    └── Violation Evidence Gallery
```

## Features

- **Vehicle Detection**: YOLOv8-based detection of cars, bikes, buses, trucks in real-time
- **Vehicle Tracking**: Centroid-based tracking across video frames with speed estimation
- **Density Classification**: Decision Tree classifier categorizing traffic as Low/Medium/High
- **Adaptive Signal Timing**: Automated green time suggestions (20s/40s/60s) based on density
- **Violation Detection**:
  - **Wrong Lane** - Vehicles moving against expected direction in a lane
  - **Illegal Turn** - Sharp trajectory changes (>70 degrees) outside the intersection zone
  - **Overspeeding** - Vehicles exceeding the configured speed limit
- **Number Plate Recognition**: EasyOCR-based license plate extraction from violating vehicles
- **Evidence Capture**: Cropped vehicle images + full scene snapshots for each violation
- **Live Dashboard**: Real-time video feed with overlay annotations
- **Analytics**: Traffic trends, vehicle distribution, density charts
- **JWT Authentication**: Secure admin access to dashboard

## Project Structure

```
Traffic_Management/
├── backend/              # Node.js Express REST API + Socket.IO
│   ├── src/
│   │   ├── server.js     # Main server with WebSocket
│   │   ├── config/       # Supabase client
│   │   ├── middleware/    # Auth (JWT) + Validation
│   │   └── routes/       # auth, traffic, violations, analytics, junctions
│   └── package.json
├── frontend/             # Next.js 14 TypeScript Dashboard
│   ├── src/
│   │   ├── app/          # Pages: dashboard, live, violations, analytics, login
│   │   ├── components/   # Sidebar, LiveFeed, LiveViolations, StatCard, etc.
│   │   └── lib/          # API client, auth helpers, Socket.IO client
│   └── package.json
├── ml-service/           # Python ML Processing Service
│   ├── main.py           # Main processing loop
│   ├── detector.py       # YOLOv8 vehicle detection
│   ├── tracker.py        # Centroid-based vehicle tracking
│   ├── density_classifier.py  # Decision Tree density classifier
│   ├── violation_detector.py  # Lane/turn/speed violation detection
│   ├── plate_detector.py      # EasyOCR number plate reader
│   ├── stream_server.py       # MJPEG streaming + evidence image server
│   ├── download_dataset.py    # Helper to set up video dataset
│   └── requirements.txt
├── database/
│   └── schema.sql        # PostgreSQL schema for Supabase
└── README.md
```

## Setup

### Prerequisites

- **Node.js** >= 18
- **Python** >= 3.9
- **Supabase** account (free tier works)

### 1. Database (Supabase)

1. Create a project at [supabase.com](https://supabase.com)
2. Go to **SQL Editor** and run the contents of `database/schema.sql`
3. Note your **Project URL** and **anon key** from Settings > API

### 2. Backend

```bash
cd backend
cp .env.example .env
# Edit .env with your Supabase URL, key, and a JWT secret
npm install
npm run dev                  # Starts on http://localhost:5000
```

Environment variables:
```
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-supabase-anon-key
JWT_SECRET=your-jwt-secret-key
PORT=5000
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev                  # Starts on http://localhost:3000
```

Environment variables:
```
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_SOCKET_URL=http://localhost:5000
NEXT_PUBLIC_ML_STREAM_URL=http://localhost:5002/stream
```

### 4. ML Service

```bash
cd ml-service
pip install -r requirements.txt
cp .env.example .env
```

#### Get a Traffic Video Dataset

Run the dataset helper for instructions:
```bash
python download_dataset.py
```

**Recommended Kaggle datasets** (4-road cross junctions):
- Search Kaggle for "traffic intersection video", "4 way junction traffic"
- Look for overhead/surveillance angle videos with cars, bikes, buses, trucks
- Avoid datasets focused on traffic signal detection

Download a video and place it in the `ml-service/` directory, then update `.env`:

```
VIDEO_SOURCE=your_traffic_video.mp4
```

#### Configure and Run

```bash
# Edit .env with your junction ID (from Supabase junctions table)
# Set VIDEO_SOURCE to your video filename
python main.py
```

Environment variables:
```
BACKEND_URL=http://localhost:5000/api
JUNCTION_ID=<uuid-from-supabase-junctions-table>
VIDEO_SOURCE=sample_traffic.mp4
SEND_INTERVAL=10
CONFIDENCE_THRESHOLD=0.5
SPEED_LIMIT=60
PIXELS_PER_METER=15
STREAM_PORT=5002
ENABLE_DISPLAY=true
```

### 5. Getting a Junction ID

After starting the backend, either:
- Check the Supabase dashboard under the `junctions` table (3 seed junctions are created by schema.sql)
- Or use the API: `curl http://localhost:5000/api/junctions -H "Authorization: Bearer <token>"`

### 6. Access the Dashboard

1. Open http://localhost:3000
2. Register an admin account
3. Navigate to **Dashboard** for live monitoring
4. **Live Feed** page shows full camera view + real-time stats
5. **Violations** page shows detected violations with evidence images
6. **Analytics** page shows traffic trends and distribution charts

## How It Works

### Detection Pipeline (per frame)

1. **Detect**: YOLOv8 identifies vehicles (car, bike, bus, truck) with bounding boxes
2. **Track**: Centroid tracker matches detections across frames, maintains position history
3. **Classify**: Decision Tree classifies traffic density based on vehicle counts
4. **Violations**: For each tracked vehicle:
   - Speed calculated from position history vs FPS
   - Direction compared against expected lane direction
   - Trajectory analyzed for sudden illegal turns
5. **Evidence**: On violation, the system captures:
   - Cropped vehicle image (with padding)
   - Full scene snapshot
   - Number plate OCR (EasyOCR on lower 40% of vehicle bbox)
6. **Stream**: Annotated frame streamed via MJPEG to dashboard
7. **Report**: Traffic data sent every N seconds; violations sent immediately

### Intersection Zone Layout

The system divides the video frame into a 4-road intersection:
```
         North-Inbound
              |
              v
West  ----[INTERSECTION]----> East
              |
              v
         South-Inbound
```

Zones are proportionally sized (15% of frame dimensions) to work with any video resolution.

## API Endpoints

| Method | Endpoint                           | Auth | Description                    |
|--------|------------------------------------|------|--------------------------------|
| POST   | /api/auth/register                 | No   | Register admin user            |
| POST   | /api/auth/login                    | No   | Login and get JWT token        |
| POST   | /api/traffic                       | No   | Submit traffic data (from ML)  |
| GET    | /api/traffic                       | Yes  | Get all traffic logs           |
| GET    | /api/traffic/:junctionId           | Yes  | Get logs by junction           |
| POST   | /api/violations                    | No   | Submit violation (from ML)     |
| GET    | /api/violations                    | Yes  | Get all violations             |
| GET    | /api/violations/:junctionId        | Yes  | Get violations by junction     |
| GET    | /api/analytics/summary             | Yes  | Dashboard summary stats        |
| GET    | /api/analytics/trends              | Yes  | Traffic trend data             |
| GET    | /api/analytics/vehicle-distribution| Yes  | Vehicle type distribution      |
| GET    | /api/analytics/junctions           | Yes  | Per-junction statistics        |
| GET    | /api/junctions                     | Yes  | List all junctions             |
| POST   | /api/junctions                     | Yes  | Create a junction              |
| GET    | /api/evidence/:filename            | No   | Proxy violation evidence image |

### ML Stream Server

| Endpoint              | Description                      |
|-----------------------|----------------------------------|
| GET /stream           | MJPEG live video feed            |
| GET /snapshot         | Current frame as JPEG            |
| GET /evidence/:file   | Saved violation evidence images  |
| GET /evidence         | List all evidence image files    |
| GET /health           | Server health check              |

## Real-time Events (Socket.IO)

| Event            | Direction       | Data                           |
|------------------|-----------------|--------------------------------|
| traffic_update   | Server → Client | Traffic log with vehicle counts|
| new_violation    | Server → Client | Violation record with evidence |

## Tech Stack

| Layer      | Technology                                        |
|------------|--------------------------------------------------|
| ML/CV      | Python, YOLOv8, OpenCV, EasyOCR, Scikit-learn    |
| Backend    | Node.js, Express.js, Socket.IO, JWT, bcrypt       |
| Frontend   | Next.js 14, React 18, TypeScript, Tailwind, Recharts |
| Database   | Supabase (PostgreSQL)                             |
| Real-time  | Socket.IO (WebSocket)                             |
| Streaming  | MJPEG over HTTP (Flask)                           |

## Calibration Notes

For accurate speed detection, adjust these values in `.env` based on your video:

- **PIXELS_PER_METER**: How many pixels represent 1 meter in the video. Measure a known distance (e.g., lane width ~3.5m) and count pixels.
- **SPEED_LIMIT**: Speed threshold in km/h for overspeeding violations.
- **CONFIDENCE_THRESHOLD**: YOLO detection confidence (0.0-1.0). Lower = more detections but more false positives.
