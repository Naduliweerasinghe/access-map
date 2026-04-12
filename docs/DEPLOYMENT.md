# AccessMap — Deployment Report

> Classification: **Public-SLIIT**

This document covers the deployment infrastructure for both the backend API and the frontend application, including platform setup, environment configuration, and live deployment evidence.

---

## Table of Contents

- [Live URLs](#live-urls)
- [Backend Deployment (Render)](#backend-deployment-render)
- [Frontend Deployment (Vercel)](#frontend-deployment-vercel)
- [Environment Variables](#environment-variables)
- [Deployment Evidence](#deployment-evidence)

---

## Live URLs

| Resource | Platform | URL |
|---|---|---|
| **Backend API** | Render | [https://access-map-8cwx.onrender.com](https://access-map-8cwx.onrender.com) |
| **API Documentation** | Render | [https://access-map-8cwx.onrender.com/docs](https://access-map-8cwx.onrender.com/docs) |
| **Health Check** | Render | [https://access-map-8cwx.onrender.com/api/v1/health](https://access-map-8cwx.onrender.com/api/v1/health) |
| **Frontend App** | Vercel | [https://access-map-af.vercel.app](https://access-map-af.vercel.app) |

---

## Backend Deployment (Render)

### Platform

The backend REST API is deployed on **[Render](https://render.com)** as a **Web Service** running Node.js.

### Setup Steps

1. **Create a Render Account** — Sign up at [render.com](https://render.com) and connect your GitHub repository.

2. **Create a New Web Service**:
   - **Repository**: Select the `access-map` repository.
   - **Root Directory**: Set to `api`.
   - **Runtime**: Node.
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`

3. **Configure Environment Variables** — Add all required environment variables under the **Environment** tab in Render dashboard (see [Environment Variables](#environment-variables) section below).

4. **Deploy** — Push to the `main` branch. Render auto-deploys on every commit to the configured branch.

5. **Verify Deployment**:
   - Check the **Events** tab in Render dashboard for "Live" status.
   - Visit the Health Check endpoint: `https://access-map-8cwx.onrender.com/api/v1/health`
   - Visit the Swagger docs: `https://access-map-8cwx.onrender.com/docs`

### Key Configuration

| Setting | Value |
|---|---|
| **Service Type** | Web Service |
| **Region** | Oregon (US West) |
| **Branch** | `main` |
| **Build Command** | `npm install` |
| **Start Command** | `npm start` |
| **Node Version** | 20.x |
| **Plan** | Free |

> **Note**: Free Render instances spin down after inactivity. The first request after idling may take ~50 seconds while the service spins back up.

---

## Frontend Deployment (Vercel)

### Platform

The React (Vite) frontend is deployed on **[Vercel](https://vercel.com)** for optimal static/SPA hosting with edge delivery.

### Setup Steps

1. **Create a Vercel Account** — Sign up at [vercel.com](https://vercel.com) and connect your GitHub repository.

2. **Import Project**:
   - **Repository**: Select the `access-map` repository.
   - **Root Directory**: Set to `web`.
   - **Framework Preset**: Vite.

3. **Configure Environment Variables** — Add the `VITE_API_URL` and `VITE_WS_URL` variables under **Settings → Environment Variables** in the Vercel dashboard.

4. **Deploy** — Vercel automatically builds and deploys on every push to the `main` branch.

5. **Custom Domain** (Optional) — Configure a custom domain under **Settings → Domains**.

### Key Configuration

| Setting | Value |
|---|---|
| **Framework** | Vite |
| **Root Directory** | `web` |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |
| **Branch** | `main` |
| **Custom Domain** | `access-map-af.vercel.app` |

---

## Environment Variables

### Backend (`api/.env`)

| Variable | Description | Example |
|---|---|---|
| `PORT` | Server port | `5002` |
| `MONGO_URI` | MongoDB Atlas connection string | `mongodb+srv://<user>:<pass>@cluster.mongodb.net/access-map` |
| `JWT_ACCESS_SECRET` | Secret for access token signing | `<random-string>` |
| `JWT_REFRESH_SECRET` | Secret for refresh token signing | `<random-string>` |
| `JWT_ACCESS_EXPIRES_IN` | Access token TTL | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token TTL | `7d` |
| `SMTP_USER` | Email service username | `your-email@gmail.com` |
| `SMTP_PASS` | Email service app password | `<app-password>` |
| `GOOGLE_MAPS_API_KEY` | Google Maps API key | `AIza...` |
| `OAUTH_GOOGLE_CLIENT_ID` | Google OAuth 2.0 Client ID | `<client-id>.apps.googleusercontent.com` |
| `GEMINI_API_KEY` | Google Gemini API key for content moderation | `AIza...` |
| `GEMINI_API_URL` | Gemini API endpoint | `https://generativelanguage.googleapis.com/...` |
| `CLIENT_URL` | Frontend origin (for CORS) | `https://access-map-af.vercel.app` |
| `API_URL` | Public API base URL | `https://access-map-8cwx.onrender.com/api/v1` |

### Frontend (`web/.env`)

| Variable | Description | Example |
|---|---|---|
| `VITE_API_URL` | Backend API base URL | `https://access-map-8cwx.onrender.com/api/v1` |
| `VITE_WS_URL` | WebSocket server URL | `https://access-map-8cwx.onrender.com` |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth client ID | `<client-id>.apps.googleusercontent.com` |
| `VITE_GITHUB_CLIENT_ID` | GitHub OAuth client ID | `<client-id>` |

> [!CAUTION]
> **Never expose real secrets in documentation or source code.** Use Render/Vercel environment variable dashboards to configure production secrets securely.

---

## Deployment Evidence

### Backend — Render Dashboard (Live ✅)

The screenshot below shows the Render dashboard confirming the backend is deployed and live, with MongoDB connected successfully and the server running on port 5002.

![Render Backend Deployment — Live Status](screenshots/render-backend-deployment.png)

### Frontend — Vercel Dashboard (Ready ✅)

The screenshot below shows the Vercel deployment dashboard confirming the frontend is deployed and ready, connected to the `main` branch with production deployment active.

![Vercel Frontend Deployment — Ready Status](screenshots/vercel-frontend-deployment.png)

---

## CI/CD Pipeline

Both platforms support **automatic continuous deployment**:

- **Backend (Render)**: Auto-deploys on push to `main`. Build logs are visible in the **Events** tab.
- **Frontend (Vercel)**: Auto-deploys on push to `main`. Preview deployments are created for pull requests.
- **GitHub Actions**: The CI pipeline (`.github/workflows/ci.yml`) runs unit tests, integration tests, and Artillery performance tests on every push/PR.

---

[← Back to Main README](../README.md)
