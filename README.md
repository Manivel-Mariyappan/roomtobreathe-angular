# Room to Breathe (Angular)

This is the website and practice dashboard for Room to Breathe, an online therapy practice in Chennai. It is built with Angular 21 and Bootstrap 5.3, and every public page is prerendered.

The full scope is in **[REQUIREMENTS.md](REQUIREMENTS.md)**.

## Run locally

```bash
npm install
npm start            # http://localhost:4200
npm run build        # static output in dist/roomtobreathe-angular/browser
```

- **Admin:** open http://localhost:4200/admin.
- **Demo sign-in:** `admin@roomtobreathe.in` / `Breathe@2026`. Change it under Admin → Settings.

## Where things live

| Path | What |
|---|---|
| `src/app/pages/` | Public pages |
| `src/app/admin/` | Dashboard: login, overview, bookings, availability, enquiries, settings |
| `src/app/shared/booking.*` | Booking wizard (store and Razorpay) |
| `src/app/core/data-store.ts` | **Data contract.** `LocalJsonStore` (JSON + localStorage) today; swap in an API store later |
| `src/app/core/razorpay.service.ts` | Razorpay Checkout loader |
| `src/app/data/content.ts` | Site copy: services, concerns, FAQs, policies |
| `public/data/*.json` | Seed data: settings (availability, payments, admin), demo bookings and enquiries |
| `src/styles.css` | Theme (Bootstrap variables plus components) |

## Razorpay (test mode)

1. Copy your Key ID (`rzp_test_…`) from Razorpay Dashboard → API Keys.
2. Paste it in **Admin → Settings → Payments**, or in `public/data/settings.json` → `payments.razorpayKeyId`.
3. Pay with UPI `success@razorpay` or a Razorpay test card.

Never put the Key Secret in this project.

## Data note

Phase 1 stores data in the browser: JSON seed files plus localStorage. That works for demos and for reviewing the dashboard. Real bookings from other people's devices reach you only through the email notification (`SITE.formEndpoint`) until the Phase 2 backend is built. See REQUIREMENTS.md section 7.

## Deploy

On every push to `main`, `.github/workflows/deploy.yml` builds the site and publishes it to GitHub Pages. It sets the base href to the repo name, copies `index.csr.html` to `404.html` for client-side routes, and marks preview pages `noindex`.
