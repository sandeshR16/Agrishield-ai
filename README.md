# AgriShield / CropGuard AI

Early Detection and Management of Crop Diseases and Pest Infestations — combining a FastAPI + MobileNetV2 + OpenCV HSV backend with a React + Vite + Tailwind CSS + Supabase frontend featuring the ThreeUI `<LaserCollection />` (*Matrix Junction*) WebGL backdrop.

## Live Local URLs
- **Frontend:** http://localhost:5173
- **Backend API:** http://127.0.0.1:8000
- **Interactive Swagger Docs:** http://127.0.0.1:8000/docs

## Quick Start (One Click)
Double-click [`start_all.bat`](start_all.bat) at the project root. It launches:
1. **Backend (WSL2 Ubuntu `:8000`)** — runs inside `~/.venvs/cropguard` (Python 3.12, `torch 2.16.0+cpu`, `transformers 5.27.1`, `opencv-python-headless`) so Windows Smart App Control never blocks PyTorch DLLs (`WinError 4551`).
2. **Frontend (Vite `:5173`)** — serves the React + Tailwind + Supabase app with hot reload.

## Project Structure
```text
SOCIETAL PROJECT/
├── start_all.bat                 # Launches WSL2 backend + Vite frontend together
├── backend/
│   ├── main.py                   # FastAPI routes, SQLite history, CORS, feedback & retrain API
│   ├── model_service.py          # MobileNetV2 loader, local fine-tuned priority, 4-view Leaf-ROI TTA, reload_model()
│   ├── cv_service.py             # Multi-signal non-leaf/screenshot validator + HSV lesion & severity analyzer
│   ├── management.py             # All 38 PlantVillage classes + pathogen-aware environmental risk engine
│   ├── train_model.py            # Two-stage class-weighted transfer-learning fine-tuning trainer
│   ├── requirements.txt          # Python dependency list
│   └── start.bat                 # Optional Windows-only backend launcher (if torch DLLs are allowed)
└── frontend/
    ├── .env.local                # VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, VITE_API_BASE_URL
    ├── supabase_schema.sql       # RLS-protected schema for public.profiles & public.scans
    ├── vite.config.ts            # ThreeUI ?raw stub plugin + vendor code-splitting
    └── src/
        ├── shaders/              # Exact registered ThreeUI Matrix Junction source files (unchanged)
        ├── lib/
        │   ├── supabaseClient.js # Supabase Auth & DB client
        │   └── weatherService.js # Keyless Open-Meteo live weather & soil moisture auto-fill
        ├── context/AuthContext.jsx
        ├── components/           # MatrixScene, Navbar, Left Sidebar, DualImageInput, ScanReport,
        │                         # TeachAIPanel, AnalyticsCharts, MoistureEnvironmentPanel, ErrorBoundary
        └── pages/
            ├── LoginPage.jsx     # Email/Password + 2-Step Sign-Up + Google OAuth + Verified screen
            ├── DashboardPage.jsx # Left-sidebar 5-step workspace
            └── ProfilePage.jsx   # Grower identity, land details, soil/irrigation & crop registry
```

## Key Backend Endpoints
| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Status, active model name, fine-tuned flag, TTA settings |
| `POST` | `/api/predict` | Multipart `file` + optional `temperature`, `humidity`, `soil_moisture` → leaf validation, 4-view TTA, HSV lesion mask Base64 PNG, management plan, risk score |
| `GET` | `/api/history` | Latest 20 SQLite scans |
| `DELETE` | `/api/history/{scan_id}` | Delete a SQLite scan |
| `POST` | `/api/feedback` | Save real-field correction image into `backend/training_data/<label>/` |
| `GET` | `/api/dataset/stats` | Class & image counts in `backend/training_data/` |
| `GET` | `/api/labels` | Merged list of model classes + custom dataset labels |
| `POST` | `/api/retrain` | Fine-tune on `backend/training_data/` in background & auto-reload weights |
| `GET` | `/api/retrain/status` | Poll live epoch progress, accuracy, and active model info |

## One-Time Supabase Setup
1. Run `frontend/supabase_schema.sql` in **Supabase Dashboard → SQL Editor** (already applied on project `AgriShield`).
2. **Authentication → URL Configuration:**
   - **Site URL:** `http://localhost:5173`
   - **Redirect URLs:** add `http://localhost:5173/**` and `http://127.0.0.1:5173/**`
3. **Optional — Google OAuth:** Under **Authentication → Providers → Google**, paste your Google Cloud OAuth Web Client ID & Secret with authorized redirect URI `https://<your-project-ref>.supabase.co/auth/v1/callback`.

## Fine-Tuning on Your Local Crops
Use **Local Crop Training Lab** inside the app (**Step 03 · Results** or **Step 04 · Graphs & History**) to upload single or batch photos and click **Retrain Model**, or run from CLI in WSL2:
```bash
cd "/mnt/c/Users/sande/OneDrive/Desktop/SOCIETAL PROJECT/backend"
~/.venvs/cropguard/bin/python train_model.py --epochs 8 --batch-size 8 --lr 3e-4
```
The server automatically loads `backend/model/fine_tuned/` on startup and hot-reloads after background retraining completes.
