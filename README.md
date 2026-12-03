# Eggora — Chicken Egg Storefront Prototype

Eggora is a responsive single-page storefront prototype for ordering **Fresh Chicken Eggs** exclusively by the crate.

Per project requirements, this build runs **100% on the frontend** using React, TypeScript, Vite, keyed TypeScript dictionaries (`Record<string, ...>`), typed interfaces ("structs"), and browser `localStorage` temporary storage — with **no backend server language or external database required**.

## Brand & Design Language

- **Primary accent:** `#A6CE39`
- **Primary background:** `#FFFFFF`
- **Secondary background:** `#F7F8F5`
- **Primary text:** `#202020`
- **Secondary text:** `#777777`
- **Typography:** Self-hosted `Plus Jakarta Sans` (`@fontsource/plus-jakarta-sans`)

## Architecture & Temporary Storage

- **`src/types.ts`**: Defines TypeScript structs/interfaces (`EggProduct`, `OrderRecord`, `DeliveryConfig`, `AdminUser`, `AdminSession`, `DashboardSummary`, `EggoraTemporaryDB`).
- **`src/store/eggoraStore.ts`**: Dictionary-backed prototype store (`productsById`, `ordersByRef`, `orderRefsByPayRef`, `webhookEventsByKey`, `adminUsersByEmail`) persisted cleanly in `localStorage` (`eggora_prototype_db_v1`) with cross-tab synchronization:
  - **Authoritative Crate Pricing:** Checkout looks up the authoritative product price (`₦5,500` by default) from the store and snapshots `unitPrice` onto created orders.
  - **Configurable Delivery Rules:** Defaults to `UNCONFIGURED` (never invents delivery fees or implies free delivery; clearly displays an unconfigured delivery notice and labels totals as crates-only subtotal). Supports `FLAT` fee or area-based `ZONES`.
  - **Separate Status Lifecycles:** Tracks `paymentStatus` (`PENDING`, `PAID`, `FAILED`, `REFUNDED`) independently from `orderStatus` (`AWAITING_PAYMENT`, `CONFIRMED`, `PROCESSING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`).
  - **Simulated Payment Verification:** Payment outcomes (`Simulate Payment Success` / `Simulate Failed Payment` / `Keep as Pending`) are explicitly labeled as prototype simulations and never claim real bank charges occurred.
- **`src/App.tsx`**: Five-section conversational storefront (`#home`, `#shop`, `#about`, `#how-it-works`, `#contact`), cart drawer (`CartDrawer.tsx`), and multi-step checkout/verification modal (`CheckoutModal.tsx`).
- **`src/admin/AdminPage.tsx`**: Separate `/admin` route (hidden from customer navigation) with:
  - Hashed owner passcode authentication (first-time local setup or optional `.env` overrides via `VITE_ADMIN_EMAIL` and `VITE_ADMIN_PASSCODE`).
  - Overview KPI cards (`Total orders`, `Paid orders`, `Pending payments`, `Awaiting fulfilment`, and `Confirmed revenue` excluding `PENDING` and `FAILED` orders).
  - Live product price & availability editor and delivery mode (`UNCONFIGURED` / `FLAT` / `ZONES`) editor.
  - Searchable, filterable orders table with customer details and fulfilment status guardrails.

## Development & Testing Commands

Run commands from `E:\Hey-gen\eggora`:

```bash
# Install dependencies (if needed)
npm install

# Start Vite development server
npm run dev

# Run store unit tests (pricing, auth guardrails, idempotency, revenue, zones)
npm test

# Type-check and build production bundle
npm run build

# Preview production build
npm run preview
```

## Accessing the Prototype Routes

- **Customer Storefront:** `http://localhost:5173/`
- **Owner Admin Dashboard:** `http://localhost:5173/admin` (or `http://localhost:5173/#/admin`)
  - On first visit without `.env` credentials, complete the one-step local setup form to create an admin login saved hashed in `localStorage`.

## Before Going Live (Business Owner Checklist)

When moving from this temporary browser-storage prototype to production:

1. **Provision a Backend & Persistent Database:** Replace `localStorage` with server-side storage and real authentication/session cookies.
2. **Integrate Real Paystack APIs Server-Side:** Move transaction initialization (`/transaction/initialize`), independent verification (`/transaction/verify/:reference`), and HMAC-SHA512 webhook signature validation (`POST /webhooks/paystack`) behind server environment secrets.
3. **Configure Real Delivery Policy:** Set actual delivery fees or delivery zones in the store settings before opening customer checkout.
4. **Update Business Details:** Replace placeholder phone, email, address, and social links in `src/App.tsx` and confirm the final crate price (`pricePerCrate`).
