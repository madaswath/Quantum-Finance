# Razorpay Standard Checkout — PocketFi v3

PocketFi uses **Razorpay Standard Web Checkout** with server-side order creation and HMAC signature verification. Credentials live only in `pocketfi_v3/.env` — **never commit secrets to git**.

## Environment setup

Copy and edit `.env` (already in `.gitignore`):

```bash
cp .env.example .env
```

```bash
# Backend (required)
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_MODE=test

# Optional frontend fallback (checkout receives key_id from API)
VITE_RAZORPAY_KEY_ID=rzp_test_...
```

Verify keys load:

```bash
chmod +x scripts/verify-razorpay.sh
./scripts/verify-razorpay.sh
```

**SDK:** Python `razorpay>=1.4.2` in `backend/requirements.txt` (already installed).

After changing `.env`:

```bash
# Local
cd backend && python main.py
cd frontend && npm run dev

# Docker / production
docker compose up -d --build backend frontend
```

---

## API endpoints (FastAPI)

| Step | Endpoint | Body | Response |
|------|----------|------|----------|
| Config check | `GET /api/v1/payments/status` | — | `{ payments_enabled, mode, key_id_prefix }` |
| Create order | `POST /api/v1/payments/create-order` | `{ amount, currency, receipt? }` | `{ order_id, amount, currency, key_id }` |
| Verify | `POST /api/v1/payments/verify-payment` | `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }` | `{ success, verified }` |
| Subscription checkout | `POST /api/v1/billing/checkout` | `{ plan_id }` | `{ razorpay, txnid }` |
| Subscription verify | `POST /api/v1/billing/verify` | same as verify-payment | activates Premium/Pro |

Minimum order amount: **100 paise (₹1)**.

Signature: `HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET)` — mismatch returns **400**, payment is **not** marked paid.

---

## Frontend flow

1. Dynamic script: `https://checkout.razorpay.com/v1/checkout.js` (`frontend/src/utils/razorpayCheckout.ts`)
2. **Settings → Plans → Test ₹1 checkout** — generic create-order + verify (no subscription)
3. **Settings / Upgrade modal → Upgrade plan** — billing checkout + verify + `/app/billing/success`

Code:

- `frontend/src/utils/razorpayCheckout.ts` — modal, dismiss/failed handling
- `frontend/src/components/billing/RazorpayTestCheckoutPanel.tsx` — ₹1 test button
- `backend/app/services/razorpay_service.py` — orders + signature
- `backend/app/api/v1/payments.py` — REST endpoints

---

## Test mode (dummy card & UPI)

Use **Razorpay Dashboard → Test mode** with **`rzp_test_…`** keys.

| Method | Test value |
|--------|------------|
| Card (Visa) | `4111 1111 1111 1111` |
| CVV | any 3 digits (e.g. `123`) |
| Expiry | any future date (e.g. `12/26`) |
| UPI success | `success@razorpay` |
| UPI failure | `failure@razorpay` |

**Invalid:** `4100 2800 0000 1007`, `test@razorpay`

### Local test steps

1. Add keys to `pocketfi_v3/.env`
2. `cd backend && python main.py` (port 8000)
3. **Stop plain HTTP dev first**, then start HTTPS (only one server can use port 3000):
   ```bash
   # Ctrl+C any running `npm run dev`
   cd frontend && npm run dev:https
   ```
   Open **https://localhost:3000** (not `http://`). Accept the browser’s self-signed certificate warning once.

   If you see `Port 3000 is already in use`, another `npm run dev` is still running — stop it and retry.

   **Do not** open `https://localhost:3000` while `npm run dev` (HTTP) is active — that URL only works with `npm run dev:https`.
4. Sign in → **Settings → Wealth → Plans**
5. Click **Test ₹1 checkout** OR upgrade a plan
6. Pay with test card/UPI above
7. Confirm backend logs:
   ```
   POST /api/v1/payments/create-order   → 200
   POST /api/v1/payments/verify-payment → 200
   ```
8. Confirm transaction in **Razorpay Dashboard → Transactions**

#### “Automatic payment methods filling is disabled… not using a secure connection”

This is a **browser security warning** on `http://localhost:3000`. Chrome/Safari disable saved-card autofill on non-HTTPS pages. You can still **type** test card `4111 1111 1111 1111` manually on HTTP, but for a smooth checkout use **`npm run dev:https`** or **https://pocketfi.in**.

Add to Clerk allowed redirect URLs when using HTTPS locally:
```
https://localhost:3000/app/sso/callback
https://localhost:3000/app/login
```

### Production real-money test

1. Switch Dashboard to **Live mode**
2. Replace keys with `rzp_live_…` in VM `.env`
3. Set `RAZORPAY_MODE=live`
4. Redeploy: `./scripts/deploy-gcp.sh`
5. Use a **real card/UPI** for a small amount (e.g. ₹1 plan test)

---

## Security

- `RAZORPAY_KEY_SECRET` stays on backend only
- Webhook (optional): `POST /api/v1/billing/webhook/razorpay` + `RAZORPAY_WEBHOOK_SECRET`

Docs: https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/
