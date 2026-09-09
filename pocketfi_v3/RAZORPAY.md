# Razorpay Standard Checkout — PocketFi v3

PocketFi uses **Razorpay Standard Web Checkout** with server-side order creation and signature verification. Credentials live only in backend `.env` — never in frontend source.

## Environment (`.env` on VM / local)

```bash
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...   # optional until webhooks enabled
RAZORPAY_MODE=test
```

Optional frontend build var (key_id only — checkout normally receives `key_id` from API):

```bash
VITE_RAZORPAY_KEY_ID=rzp_test_...
```

After changing `.env`, rebuild backend (and frontend if `VITE_*` changed):

```bash
docker compose up -d --build backend frontend
```

## API endpoints

| Step | Endpoint | Purpose |
|------|----------|---------|
| Create order | `POST /api/v1/payments/create-order` | `{ amount: paise, currency, receipt? }` → `{ order_id, amount, currency, key_id }` |
| Verify | `POST /api/v1/payments/verify-payment` | `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }` |
| Subscription checkout | `POST /api/v1/billing/checkout` | Plan-aware order + Razorpay payload for Settings upgrade |
| Subscription verify | `POST /api/v1/billing/verify` | Verify + activate Premium/Pro |

Minimum order amount: **100 paise** (₹1).

## Frontend flow

1. Load `https://checkout.razorpay.com/v1/checkout.js` (dynamic in `razorpayCheckout.ts`)
2. **Settings → Upgrade** calls `POST /billing/checkout`, opens modal via `launchRazorpayCheckout`
3. On success, `POST /billing/verify` with payment id + signature
4. Redirect to `/app/billing/success?txnid=...`

## Test (Razorpay test mode)

1. Set `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` in `pocketfi_v3/.env`
2. Start stack: `docker compose up -d --build`
3. Sign in at `https://pocketfi.in/app/login`
4. **Settings → PocketFi Wealth → Upgrade** (Premium or Pro)
5. Complete payment with Razorpay test card: `4111 1111 1111 1111`, any future expiry, any CVV

## Security

- `RAZORPAY_KEY_SECRET` stays on backend only
- Signature: `HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET)`
- Mismatch → HTTP 400, subscription **not** activated

Docs: https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/
