# Production Hosting Guide

This guide outlines how to host the **BudgetBee** personal finance super-app in a live production environment.

---

## 🏗️ Deployment Architecture

BudgetBee consists of three main components:
1.  **Frontend Client**: Angular 19 SPA (can be deployed as static files or SSR node servers).
2.  **Backend API Service**: FastAPI Python app.
3.  **Database**: PostgreSQL server.

---

## 1. 🗄️ Database Hosting (Supabase)

Since BudgetBee uses PostgreSQL (with pgvector for advanced search support), **Supabase** is the recommended hosting partner.

1.  Sign up at [Supabase.com](https://supabase.com) and create a new project.
2.  Navigate to **Settings -> Database -> Connection string**.
3.  Copy the **URI connection string** (specifically choose the **Transaction Mode** on port `6543`).
4.  Replace the protocol prefix with `postgresql+asyncpg://`. Your final URI will look like:
    ```env
    DATABASE_URL="postgresql+asyncpg://postgres.<tenant_id>:<password>@aws-0-us-east-1.pooler.supabase.com:6543/postgres"
    ```

---

## 2. ⚙️ Backend API Hosting (Render / Fly.io)

You can host the FastAPI Python backend on platforms like **Render** or **Fly.io** using the provided `backend/Dockerfile` or native Python runtimes.

### Option A: Hosting on Render (Web Service)
1.  Sign up at [Render.com](https://render.com) and click **New -> Web Service**.
2.  Connect your GitHub repository.
3.  Set the following configuration:
    *   **Root Directory**: `backend`
    *   **Runtime**: `Python 3.10+` (or select `Docker` to compile using `backend/Dockerfile`)
    *   **Build Command**: `pip install -r requirements.txt`
    *   **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4.  Configure **Environment Variables**:
    *   `DATABASE_URL`: Your Supabase connection string.
    *   `GEMINI_API_KEY`: Your Gemini API access key from Google AI Studio.
    *   `JWT_SECRET_KEY`: A cryptographically secure secret key string.
    *   `ENVIRONMENT`: `production`
    *   `FRONTEND_URL`: The URL of your deployed Angular frontend (e.g. `https://your-app.vercel.app`).

---

## 3. 🖥️ Frontend Hosting (Vercel / Netlify)

The Angular frontend can be compiled into high-performance static assets and deployed for free on **Vercel** or **Netlify**.

### Option A: Hosting on Vercel
1.  Install the Vercel CLI globally or use the Vercel GitHub integration:
    ```bash
    npm install -g vercel
    ```
2.  Navigate to the `frontend/` directory and run:
    ```bash
    vercel
    ```
3.  Vercel will auto-detect the Angular project. Configure the settings:
    *   **Build Command**: `npm run build`
    *   **Output Directory**: `dist/app/browser` (or `dist/app` depending on version)
4.  Add the **Environment Variable** to map frontend routing to your live backend:
    *   Go to **Vercel Dashboard -> Settings -> Environment Variables**.
    *   Add `BACKEND_URL` pointing to your deployed Render/Fly.io backend API (e.g. `https://budgetbee-api.onrender.com`).
5.  Deploy to production:
    ```bash
    vercel --prod
    ```

---

## 4. 🔗 CORS & Networking Configuration

Once both backend and frontend domains are live:
*   Ensure that your FastAPI backend has the frontend domain listed in its CORS configuration. Update your backend `FRONTEND_URL` environment variable to match the exact Vercel URL.
