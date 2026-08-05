# AGENTS.md

## Cursor Cloud specific instructions

See branch **`feature/local-dev`**. Default working branch for PocketFi development.

### Mobile / localhost development

| Scenario | Frontend URL | Backend API |
|----------|--------------|-------------|
| **Desktop browser** | http://localhost:3000 | http://localhost:8000 |
| **Phone browser (same Wi‑Fi)** | http://`<YOUR_LAN_IP>`:3000 | http://`<YOUR_LAN_IP>`:8000 (auto via `auth.service`) |
| **Android emulator** | http://10.0.2.2:3000 | http://10.0.2.2:8000 |
| **Capacitor native app** | Bundled assets | Production `api.pocketfi.in` unless overridden |

**Important:** On a physical phone, `localhost` means the phone itself — not your laptop. Use your computer's LAN IP (e.g. `192.168.1.42`).

#### Phone browser (easiest for mobile testing)

1. Start backend with `--host 0.0.0.0` and frontend with `npm run dev` (already binds `0.0.0.0`).
2. Find your machine IP: `hostname -I | awk '{print $1}'`
3. On the phone (same Wi‑Fi), open `http://<IP>:3000`
4. API calls go to `http://<IP>:8000` automatically (`auth.service.getApiUrl` uses `window.location.hostname`).

Ensure firewall allows ports **3000** and **8000**.

#### Capacitor native app + local API

In the device WebView console or dev tools:

```javascript
localStorage.setItem('POCKETFI_DEV_API', 'http://192.168.1.42:8000');
```

Then reload the app. Or set live reload in `mobile/capacitor.config.ts`:

```typescript
server: {
  url: 'http://192.168.1.42:3000',
  cleartext: true
}
```

Rebuild with `npm run build:mobile` and `npx cap sync`.

#### Android emulator

Use `http://10.0.2.2:8000` for API and `http://10.0.2.2:3000` for frontend when using emulator browser.

### Dependency install

```bash
cd frontend && npm ci --legacy-peer-deps
cd ../backend && python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
```

Use `sudo docker compose` for Postgres (`fintech-db`). Start backend **after** Postgres is ready.

### Dev commands

```bash
# Terminal 1 — DB
sudo docker compose up -d fintech-db

# Terminal 2 — API
cd backend && source .venv/bin/activate
export FRONTEND_URL=http://localhost:3000 DATABASE_URL=postgresql+asyncpg://postgres:app_production_pass@localhost:5432/quantum_wealth
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# Terminal 3 — UI
cd frontend && npm run dev
```
