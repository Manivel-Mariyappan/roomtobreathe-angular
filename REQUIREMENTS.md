# Room to Breathe: Website and Practice Dashboard Requirements

**Project:** Rebuild of www.roomtobreathe.in (currently on Wix) as a modern, fast, accessible website with on-site booking, online payment and an admin dashboard.
**Client:** Room to Breathe, an online psychological therapy practice based in Chennai, India.
**Status:** Phase 1 (front end and JSON data) built. Phase 2 (backend) planned.
**Last updated:** 5 December 2026

---

## 1. Goals

1. **Turn more visitors into booked clients.** The site should make it calm and easy to understand the services, trust the practice, and book.
2. **Stop depending on Wix.** Clients book and pay on our own site, not on a third-party booking page.
3. **Give the practice one place to run the day:** bookings, payments, availability and enquiries.
4. **Rank well for local searches** such as "online therapy Chennai" and "anxiety counselling online India". This includes keeping every existing URL so current rankings carry over.
5. **Meet professional and legal standards** for a mental-health service: confidentiality, crisis signposting, India's Digital Personal Data Protection Act 2023 (DPDP), and WCAG 2.2 AA accessibility.

## 2. Users

| User | Needs |
|---|---|
| **Prospective client** (often anxious, on a phone) | Reassurance, clear fees, an easy way to book, privacy, and crisis help if needed |
| **Returning client** | Rebook quickly, reschedule, and pay |
| **Partner or parent** booking for someone else | Couple and child/adolescent options, and clear "who is this for" choices |
| **Therapist / practice admin** | See the day, confirm and track payments, manage availability and reply to enquiries, all from a phone or laptop |

## 3. Technology

| Area | Choice |
|---|---|
| Framework | **Angular 21** (standalone components, signals, zoneless change detection, built-in control flow) |
| UI | **Bootstrap 5.3** CSS with a custom theme. No Bootstrap JS: the menus and accordions are Angular components. |
| Rendering | **Prerendered static HTML** for every public page (SSG via `@angular/ssr`, `outputMode: static`). The admin renders in the browser. |
| Data (Phase 1) | JSON seed files in `public/data/`, with changes kept in the browser's localStorage, behind a `DataStore` interface |
| Data (Phase 2) | REST API and database replacing `LocalJsonStore` with an `ApiStore`. No page changes are needed. |
| Payments | **Razorpay Standard Checkout** (UPI, cards, net banking, wallets) |
| Hosting | GitHub Pages for the preview. Production: any static host (Netlify, Cloudflare Pages, Vercel, S3 + CloudFront) plus the API host. |
| Node | 22.x (Angular 21 supports the installed Node 22.21) |

## 4. Public website: functional requirements

### 4.1 Pages and URLs (kept identical to the Wix site)

| URL | Page |
|---|---|
| `/` | Home: hero, trust strip, services, concerns, how it works, about, FAQ, breathing tool, CTA |
| `/about-us` | Story, values, therapist profile, therapeutic approach |
| `/how-therapy-works` | Steps, first session, preparing for online sessions, FAQ |
| `/book-online` | **Booking wizard**, service comparison, booking policy summary |
| `/service-page/individual-therapy`, `/couple-therapy`, `/quick-clarity-connect` | Service detail pages |
| `/concerns` | Searchable list of concerns |
| `/anxiety-stress`, `/depression-mood-concerns`, `/relationships-family`, `/trauma-grief-loss`, `/self-esteem-growth`, `/workplace-well-being`, `/womens-mental-health`, `/child-adolescent-development` | Concern pages: signs, how therapy helps, approaches, recommended service |
| `/take-an-assessment` | Guided self-assessment with a service recommendation. Shows crisis help when the answers suggest severe distress. |
| `/blogs-resources` | Guided breathing tool, self-care guides, urgent helplines |
| `/faq` | All FAQs |
| `/contact-us` | Contact form and details |
| `/booking-policy`, `/privacy-policy`, `/careers` | Policies and careers |
| `/booking-calendar/<service>` | Old Wix booking links, redirected to `/book-online?service=<service>` |
| `/admin/...` | Practice dashboard (section 5) |
| anything else | Friendly 404 page |

### 4.2 Booking (on-site, no Wix)

1. **Step 1, Service:** Individual Therapy (₹2,000 / 60 min), Couple Therapy (₹3,000 / 60 min), Quick Clarity Connect (₹1,500 / 30 min). Service pages deep-link with `?service=<slug>`, which skips straight to step 2.
2. **Step 2, Date and time:** shown in IST. Built from the weekly schedule minus blocked days, already-booked slots and the minimum-notice window (default 24 hours, up to 21 days ahead).
3. **Step 3, Details:** name, email, phone/WhatsApp, first session or returning, who the session is for, an optional note, and consent to the booking and privacy policies. A spam honeypot field is included.
4. **Step 4, Review and pay:**
   - **With a Razorpay key:** Razorpay Checkout opens. On success the booking becomes *Confirmed / Paid* and stores the Razorpay payment ID.
     - If the client closes Checkout, the slot is held for 15 minutes (configurable) and they can retry.
     - If someone else takes the slot meanwhile, the client is asked to choose another time.
   - **Without a key:** the booking is saved as *Awaiting payment*, and the client is shown the payment link or UPI ID.
5. **Confirmation:** booking reference, payment reference, and an **Add to calendar (.ics)** download.
6. **Notification:** if `SITE.formEndpoint` is set (Formspree, Web3Forms or similar), the practice is emailed each booking.

### 4.3 Other features

- Contact form (reactive form with validation). Enquiries are saved to the dashboard and, if configured, emailed.
- Self-assessment wizard with a recommendation and crisis signposting.
- Guided breathing tool with three patterns. It respects reduced-motion settings.
- Crisis information on every page: Tele-MANAS 14416 and emergency 112.

### 4.4 SEO

- A unique title, description and canonical URL on every page. Open Graph and Twitter cards.
- JSON-LD: ProfessionalService (organisation), Service, FAQPage, BreadcrumbList.
- Prerendered HTML, so search engines see full content without running JavaScript.
- `robots.txt` blocks `/admin`. Preview deploys are marked `noindex`.
- **To do:** generate `sitemap.xml` at build time, and set up Google Search Console and a Google Business Profile.

## 5. Admin portal (`/admin`)

**Stack:** the same as the Adventure Addicted admin.

- **Libraries:**
  - ng-bootstrap: offcanvas forms and a datepicker (dd-mm-yyyy)
  - ng-select: dropdowns and multi-selects
  - ag-grid: lists with sorting, filters and pagination
  - SweetAlert2: confirms, errors and toasts
- **Shared pieces:**
  - `admin-card` layout
  - `appNumbersOnly` inputs
- **Theme:** the website colours (deep green, sage, cream, clay) as Bootstrap variables scoped to `html.rtb-portal`, loaded as a separate `admin.css` only on `/admin`.

**Validation pattern (every form):**

- Required fields have a red asterisk.
- Fields are highlighted after the first save attempt.
- A "Please check the form" alert lists what's needed.
- Updates and deletes need confirmation; success shows a toast or alert.
- **Formats:**
  - Mobile numbers: 10 digits, typed with a +91 prefix.
  - Email: valid format.
  - Video links: must start with https://.
  - Razorpay key: `rzp_test_` / `rzp_live_`.
  - UPI ID: `name@bank`.
  - Passwords: at least 8 characters and confirmed.

| Screen | Built |
|---|---|
| **Login** | Username and password. Session per tab. Locks for 1 minute after 5 failed attempts. `noindex`. |
| **Shell** | Deep green sidebar grouped into Overview, Practice and Settings, with counts for unpaid bookings and new enquiries. Sticky top bar with the page title. Offcanvas menu on mobile. Lock admin (with confirm). |
| **Dashboard** | Period filter (this month, 30 days, 90 days, all time). Money KPIs: session value, collected, outstanding, refunded. Count KPIs: next 7 days, open slots, payments pending, new enquiries, completed, no-shows. **Needs attention:** today's sessions, sessions without a video link, expired unpaid holds, enquiries older than a day. Sessions-per-week and revenue-by-service charts, each with a table for screen readers. Coming-up list. |
| **Bookings** | ag-grid with date and status filters (with counts), quick search, CSV export, "Delete demo bookings", and a *Done* button to complete past sessions. **Offcanvas form:**<br>• Session card: service, date (blocked days greyed out), time (booked times disabled), video link<br>• Client card: name, email, +91 mobile, session for, first-session switch, client note<br>• Status and payment card: status, paid/unpaid/refunded, fee, method, reference<br>• Contact card: pre-written confirmation email, WhatsApp, call, join session<br>• Private notes<br>Clash and blocked-day checks. Delete with confirm. |
| **Enquiries** | ag-grid with Inbox, New, Replied, Archived filters. Offcanvas with the message, contact details, reply by email and a status selector. Delete with confirm. |
| **Availability** | Weekly start times per day as multi-select chips (15-minute steps), with "Copy Monday to Tue–Fri". Booking rules: days ahead, minimum notice, unpaid hold, each range-checked. Days off with the datepicker and a reason. Live open-slot count. Warns when existing bookings fall on a day off. |
| **Practice settings** | Razorpay Key ID with a Test/Live/Off badge, a "How payment works now" panel, checkout name and colour, UPI ID. Data: export JSON backup, import JSON, reset to demo data. |
| **Admin users** | ag-grid with search and a "show inactive" switch. Roles: Owner, Therapist, Front desk. Add or edit in an offcanvas form (unique username, password and confirm). Soft delete and re-activate. You can't delete yourself or the last Owner. |

### Growth features (Phase 1, with demo records in `public/data/growth.json`)

| Screen | Built |
|---|---|
| **Packages & codes** | Package types (sessions, price, validity, saving shown). Packages sold to clients with a code (`PKG-…`), payment, use-by date and credits used. Discount codes: % or ₹ off, services, first-session only, dates, maximum uses, live/ended status. The booking page has one box for both codes; a package code only works for the client who bought it. The front desk sells packages; the owner sets prices and codes. |
| **Waitlist** | Clients join from the booking page ("None of these times work?") with days and times that suit them. Admin list with matching open times per person, "Offer" (WhatsApp with the time) and "Book" (prefilled booking). Dashboard flags anyone with a match. |
| **Feedback** | Private form at `/feedback?ref=RTB-…`, opened only after a completed session: helpfulness, felt heard, would recommend, comment, "contact me". "Ask for feedback" on completed bookings sends the link on WhatsApp. Admin page with averages, charts and follow-ups; therapists see only their own. Never published. |
| **Reports** (owner) | Period filter including the Indian financial year. Money received (sessions and packages), sessions held, no-show and cancellation rates, average fee, discounts, outstanding. Monthly chart, therapist payouts (share set per therapist), by service, by format. Accountant ledger CSV and payouts CSV. |
| **Analytics** | Cookie banner on the website; nothing is counted until the visitor accepts. Page views, visitors, sources and booking starts/finishes are added to the practice's own data and shown in Reports. Optional GA4 (`SITE.analyticsId`), loaded only after consent. "Cookie settings" in the footer. |

Phase 2 must move these to the API too (`/api/packages`, `/api/discounts`, `/api/waitlist`, `/api/feedback`, `/api/analytics`) and check package and discount codes on the server when the Razorpay order is created.

## 6. Non-functional requirements

- **Responsive:** 320 px phones up to large desktops. The admin uses a slide-in menu below 992 px. Tested with no horizontal overflow at 390 px.
- **Performance targets:** LCP under 2.5 s on 4G, CLS under 0.1, INP under 200 ms. Public pages are prerendered and each page's code loads only when needed (initial transfer about 143 kB).
- **Accessibility, WCAG 2.2 AA:**
  - Colour contrast meets AA.
  - Skip link; heading order; focus moves to each new wizard step.
  - Labelled form fields and errors.
  - Status shown with text and icon, never colour alone.
  - Charts have text alternatives and table views.
  - Reduced-motion support.
- **Privacy:** no third-party trackers by default. Card and UPI details are handled only by Razorpay. Private admin notes are for scheduling, not clinical records.
- **Browsers:** current Chrome, Edge, Safari and Firefox; iOS Safari and Android Chrome.

## 7. Phase 2: backend (planned)

The front end already talks to one `DataStore` interface (`src/app/core/data-store.ts`). Phase 2 adds an `ApiStore` with the same methods and changes one line.

**API (suggested: Node/NestJS or Express, with PostgreSQL):**

| Endpoint | Purpose |
|---|---|
| `GET /availability` | Free slots (server-side, so they are correct across all visitors) |
| `POST /bookings` | Validate, lock the slot for N minutes, and create a **Razorpay Order** using the Key Secret on the server |
| `POST /bookings/:id/verify` | Verify `razorpay_signature` (HMAC-SHA256 of `order_id|payment_id`), then mark the booking paid and confirmed |
| `POST /webhooks/razorpay` | `payment.captured`, `payment.failed` and `refund.processed`, verified with the webhook secret. This is the source of truth. |
| `POST /enquiries` | Store and email |
| `/admin/*` | Bookings, availability, enquiries and settings behind real authentication (hashed passwords, HttpOnly cookies, optional 2FA, audit log) |
| Notifications | Confirmation and reminder emails (24 h and 1 h) to the client and the practice. Optional WhatsApp (Interakt or Gupshup). Auto-generated Google Meet or Zoom links. |

**Why Phase 2 is needed before going live:**

- **Data stays on one device.** In Phase 1, data lives in each visitor's own browser. Bookings made by real clients on their own devices do not reach the dashboard; only `formEndpoint` emails do.
- **Payments can't be verified.** Live payments must be verified on a server: order creation, signature checks and webhooks.
- **The admin sign-in is a demo.** It is checked in the browser and must be replaced with server authentication.

## 8. Razorpay setup

1. Create or log in to a Razorpay account. Switch to **Test mode** and go to **Account & Settings → API Keys → Generate Test Key**.
2. Paste the **Key ID** (`rzp_test_…`) into **Admin → Settings → Payments**, or into `public/data/settings.json` → `payments.razorpayKeyId` to make it the default for every visitor.
3. **Never put the Key Secret in the website.** It belongs only in the Phase 2 server's environment variables.
4. To test, pay with UPI `success@razorpay`, or with a test card from Razorpay's docs (any future expiry and any CVV).
5. Before going live:
   - Complete Razorpay KYC.
   - Build the Phase 2 order, verify and webhook endpoints.
   - Switch to `rzp_live_…` keys.
   - Turn on auto-capture.

## 9. Content and launch checklist (needs client input)

- [ ] Therapist names, photos, qualifications and RCI numbers (Admin → Therapists; seeds in `THERAPISTS` in `src/app/data/content.ts`)
- [x] Phone and WhatsApp number: +91 97869 95053
- [ ] Real clinic address and map link. The Anna Nagar address in `IN_PERSON` and `settings.json` is a placeholder (Admin → Settings → In-person sessions)
- [ ] Social links, real session hours
- [ ] Real weekly availability (Admin → Availability, then export to `public/data/settings.json`)
- [ ] Razorpay test key now; live keys after Phase 2
- [ ] UPI ID and/or Razorpay payment links per service (fallback payment)
- [ ] `SITE.formEndpoint` for email notifications (Formspree or Web3Forms)
- [ ] Legal review of the privacy and booking policies (DPDP Act 2023)
- [ ] Replace the demo seed data: empty `public/data/bookings.json` and `enquiries.json` before launch
- [ ] Change the admin password (Admin users). Better: Phase 2 authentication.
- [ ] Domain: point www.roomtobreathe.in to the new host; keep `_redirects` or route redirects for old URLs
- [ ] Google Search Console, sitemap, Google Business Profile, analytics (privacy-friendly, with consent)

## 10. Acceptance criteria (Phase 1)

- [x] All Wix URLs resolve to equivalent pages; old booking-calendar links redirect to on-site booking.
- [x] Booking works end to end. Booked slots disappear from availability. A clash produces a friendly message. Razorpay Checkout opens with a test key.
- [x] Contact enquiries appear in the dashboard.
- [x] The admin guards every route, and every screen listed in section 5 works on desktop and mobile with the validation rules above.
- [x] The production build passes with 23 prerendered routes and no console errors in an automated browser test.
