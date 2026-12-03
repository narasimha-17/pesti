# Lakshmi Agency (AgriMart)

An agri-inputs e-commerce web app for Indian farmers. It sells fertilizers, pesticides, seeds and farm equipment. It also has a crop-health assistant, equipment rentals, farm-visit requests, and an admin dashboard for managing products, stock, users and coupons.

- **Frontend:** React 18 + Vite single-page app, installable as a PWA.
- **Backend:** FastAPI + SQLAlchemy, using SQLite locally and PostgreSQL supported for production.
- **Deployment:** Render Blueprint (`render.yaml`), with an alternative Vercel config for the frontend.

> **Demo project.** OTP login uses a fixed code, the product catalogue is stored in a JSON file, and payments are not integrated. See [Known limitations](#known-limitations) before using this in production.

---

## Table of contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Project structure](#project-structure)
4. [Quick start](#quick-start)
5. [Configuration](#configuration)
6. [Demo accounts](#demo-accounts)
7. [API reference](#api-reference)
8. [Data model](#data-model)
9. [Frontend overview](#frontend-overview)
10. [Deployment](#deployment)
11. [Known limitations](#known-limitations)
12. [Image credits](#image-credits)

---

## Features

### Storefront
- **Catalogue browsing** by category, crop and brand, with filters for price range, rating, in-stock and flags (featured, new, best sellers), plus sorting by price, rating, popularity and discount.
- **Typo-tolerant search** with live suggestions across products, categories, crops and brands. Fuzzy matching runs client-side.
- **Product pages** with multiple pack sizes (variants), MRP vs. price, stock and related products.
- **Cart, Buy now and checkout.**
  - **Buy now** on a product page skips the cart and checks out just that item (quantity and pack size carry over).
  - Step-by-step checkout pipeline (Address → Review → Offers → [Confirm] → Payment) with a progress bar. Finished steps collapse to a summary with a **Change** button.
  - The delivery address comes from the user's profile. A small pencil icon (in the page header and on the address step) opens a sheet to change it, and the change is saved back to the profile.
  - Review step: quantity per item, per-item delivery date, Standard or Express (₹99) delivery. Offers step: typed or live coupons. Payment step: forms for UPI, card, net banking, wallets and cash on delivery.
  - **Order confirmed** page (`/order/:number`) with a celebration header, order tracker, delivery address and a **printable invoice** (Print button, also saves as PDF). In Account → Orders, each order has an **Invoice** button, plus **Track order** while it is not yet delivered or **Give feedback** (star rating, tags, comment; editable) once it is delivered.
  - Free standard shipping at ₹999 and above, otherwise a ₹60 flat fee.
  - Prices are GST-inclusive, and the 18% tax portion and total savings are shown in the order summary.
- **Pincode serviceability check** that gives an estimated delivery date.
- **Orders and account:** order history, profile with gender and address, password change.

### Farmer tools
- **Crop Health Assistant:** a step-by-step flow (crop → growth stage → problem) that returns information on the pest, disease, weed or deficiency, plus candidate products. It is educational, not a prescription.
- **AI Crop Doctor and AI assistant (Claude):** upload up to 3 photos of a sick plant (plus crop and symptoms, by text or voice) at `/crop-doctor`, or chat at `/ask-ai` and from the floating button. Answers come in the farmer's language (English, Hindi, Telugu, Tamil, Kannada), recommend only products that exist in the catalogue, favour low-chemical steps, never invent doses, and suggest a farm visit when unsure. To switch it on, put `ANTHROPIC_API_KEY=...` in `backend/.env` and restart the backend. Optional: `ANTHROPIC_MODEL` (default `claude-opus-5-5`; `claude-sonnet-5-5` is cheaper) and `AI_REQUESTS_PER_HOUR` (per-user limit, default 40; a photo check counts as 3). Without a key the app still works in a basic keyword-matching mode and photo diagnosis is disabled.
- **Farm visit requests:** a farmer can ask an agronomist to visit their field. Admins track each request as `new → contacted → scheduled → done`.
- **Equipment rentals:** tractors and other implements priced per day, with a deposit, specs and a booking flow.
- **Learn:** short articles.
- **Season planner** and **testimonials**.

### Farm-to-Market (`/market`)
Farmers sell directly to wholesale buyers, retailers, hotels and restaurants, food processing companies and exporters.
- **Browse produce:** live listings with crop, variety, grade, quantity, asking price, minimum order, location and ready date. Search, crop and state filters, an organic filter and sorting.
- **Buyers:** a directory of verified buyers with filters for the five buyer types. Contact details are never listed.
- **Sell produce:** list a harvest, edit, pause, mark sold or remove it, and answer incoming offers (accept or decline with an optional reply). Accepting reduces the listing's quantity.
- **My offers:** register a buyer profile (business name, buyer type, places, crops you buy), then make offers on listings (quantity, price, message) and withdraw pending ones.
- **Privacy:** phone numbers are shared only after an offer is accepted. A buyer needs a buyer profile to make offers, and an admin marks buyers as verified.
- **Admin:** `/admin/market` has Buyers (verify), Listings (moderate) and Offers (read-only), each with search. The sidebar badge counts buyers waiting for verification.

### Landing page (`/`, visitors only)
An illustrated farm scene (barn, tractor, fields, a flying biplane, drifting clouds, a butterfly) with an email or mobile sign-up box, a count-up numbers band, an autoplaying (pausable) swipeable "Shop for your crop" card slider, a soil-themed "Why Lakshmi Agency?" section, how it works, farmer stories, FAQ and a closing call to action. The hero form sends an email to `/register?email=…` and a 10-digit mobile number to `/login?phone=…` (OTP). All artwork is inline SVG in `components/FarmScene.jsx`.

### Admin panel (`/admin`, admins only)
A separate shell with an icon sidebar and top bar. Customers can't open it, and admins are redirected away from customer pages (cart, checkout, orders, account) to the panel; they can still preview the storefront.
- **Dashboard:** revenue, orders, new customers and average order value with change vs the previous period, a daily revenue chart (hover tooltips, table view), sales by category, and cards for orders awaiting confirmation, farm-visit requests, low stock and customer rating. Period: this month, last 7 days, last 30 days.
- **Orders:** status cards, search, status and payment filters, sorting, pagination, CSV export, per-order status control (awaiting confirmation → confirmed → on the way → delivered, or cancelled), bulk status change, and an order details sheet.
- **Rentals:** equipment (add, edit, show or hide, delete) and bookings (requested → confirmed → on rent → returned, or cancelled).
- **Products, Inventory, Coupons, Visit requests, Feedback, Users & roles:** each with a search bar.

### Supplier stores
- **Becoming a supplier:** a signed-in customer applies at `/sell` (or an admin assigns the Supplier role). A new store is private until an admin approves it.
- **Store types:** agricultural shop, nursery or equipment provider. The type decides the categories, storefront tabs and actions (bulk sapling orders for nurseries, day rentals with an availability calendar for equipment).
- **Storefronts:** `/stores` lists live suppliers and `/store/<slug>` shows one: banner, verification, policies, tabs, search, price filter, sorting, pages, follow, WhatsApp and call, bulk quotation, reviews from buyers with a delivered order, and complaints. Both are public.
- **Supplier panel (`/supplier`):** profile, logo and banner, products, inventory, orders (accept, reject, ship, deliver), bulk enquiries and quotations, rentals and bookings, reviews and documents. Every supplier request is limited to that supplier's own store.
- **Admin (`/admin/suppliers`):** approve, reject or suspend stores, check documents, verify and feature stores, set commission, approve regulated listings, follow supplier orders and answer complaints.
- **Customers:** `/requests` shows their enquiries and complaints; orders show each supplier's status.
- Code: `backend/app/supplier.py` and `backend/app/marketplace.py`.
- Not included: payment gateway, supplier payouts, cloud file storage (images and documents are stored as data URLs), and turning an accepted quotation into an order.

### Government-supported distribution (`/schemes`)
- Horticulture programmes and subsidies by state and kind of support, each with its official source and the date it was checked. The department decides eligibility; the site does not.
- Accredited nurseries: listed only after an admin verifies the nursery's accreditation document and records the authority and reference. It drops off if the date passes, the document is rejected, the store is suspended or the nursery is renamed. Demo stores can't be marked.
- Admin: `/admin/suppliers` → Government schemes to add, edit or hide programmes; the Accreditation button on a nursery's row.
- The starting entries were taken from the linked official documents on 2026-12-03. Rates change, so recheck them regularly.
- Code: `backend/app/schemes.py`.

### Admin dashboard (legacy notes)
- Product CRUD and per-variant stock updates.
- Coupon management (percent or flat, minimum order, active flag, expiry).
- All-orders view, user list and role assignment.
- Farm-visit request workflow.
- **Activity log:** an audit trail of admin actions.

### Platform
- **Auth:** email and password with bcrypt, a demo mobile-OTP login, and JWT access and refresh tokens.
- **Multilingual:** English, हिन्दी, తెలుగు, தமிழ், ಕನ್ನಡ. A small hand-written dictionary covers navigation labels, and the Google Translate widget translates the rest of the page.
- **PWA:** web manifest, icons and a service worker that caches the app shell and static assets.
- **Offline-friendly data:** if the API is unreachable, the frontend falls back to bundled sample data for read-only catalogue pages.
- **WhatsApp chat button** (the number is a placeholder).

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, React Router 6, TanStack Query 5, Vite 6 |
| Backend | FastAPI 0.115, Uvicorn, Pydantic 2, pydantic-settings |
| Database | SQLAlchemy 2 (SQLite by default; PostgreSQL via `psycopg2-binary`) |
| Auth | PyJWT (HS256), bcrypt |
| Other | slowapi and alembic are installed but not currently wired up |
| Python | 3.12.5 (see `.python-version`) |

---

## Project structure

```
pesti/
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI app: all routes, request schemas, catalogue logic
│   │   ├── config.py        # Settings loaded from environment / .env
│   │   ├── db.py            # SQLAlchemy engine, session, get_db dependency
│   │   ├── models.py        # User, Order, Coupon, VisitRequest, ActivityLog
│   │   ├── security.py      # Password hashing, JWT creation/decoding, auth dependencies
│   │   ├── seed.py          # Demo users, sample orders, starter coupons (idempotent)
│   │   └── data/catalog.json# Products, categories, crops, brands, pests, articles, banners, testimonials
│   ├── requirements.txt
│   ├── .env.example
│   └── .python-version
├── frontend/
│   ├── src/
│   │   ├── main.jsx         # Router, route guards, providers
│   │   ├── pages/           # Landing, Home, Products, ProductDetail, Cart, Checkout,
│   │   │                    # CropAssistant, Crops, Rentals, Account, Admin, Auth, ...
│   │   ├── components/      # Layout, AdminLayout, SearchBox, Rail, SeasonPlanner, ui, ...
│   │   ├── lib/             # api.js (API client + fallbacks), store.jsx (cart/auth state),
│   │   │                    # i18n.js, gtranslate.js, photos.js, reveal.js
│   │   ├── data/            # mock.js (offline fallback data), photos.json
│   │   └── styles.css
│   ├── public/              # PWA manifest, service worker, icons, images
│   ├── vite.config.js       # Dev server proxies /api to http://localhost:8000
│   └── package.json
├── render.yaml              # Render Blueprint (API + static site)
└── vercel.json              # Alternative static deploy for the frontend
```

---

## Quick start

### Prerequisites
- Python 3.12
- Node.js 18 or newer (20 recommended) and npm

### 1. Backend

```bash
cd backend
python -m venv .venv

# Windows (PowerShell)
.venv\Scripts\Activate.ps1
# macOS / Linux
# source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env        # macOS/Linux: cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

On startup the app creates the database tables and seeds demo data. The first run creates `backend/agrimart.db` (SQLite).

- API root: http://localhost:8000/
- Health check: http://localhost:8000/api/health
- Interactive docs (Swagger UI): http://localhost:8000/docs

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The Vite dev server proxies `/api/*` to `http://localhost:8000`, so you don't need CORS or an API URL setting locally.

### Other frontend scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build into `frontend/dist` |
| `npm run preview` | Serve the production build locally |

---

## Configuration

### Backend environment variables

Set them in `backend/.env` (see `.env.example`) or in the host's environment.

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./agrimart.db` | SQLAlchemy URL. For PostgreSQL: `postgresql+psycopg2://user:pass@host:5432/agrimart` |
| `SECRET_KEY` | `dev-only-secret-change-me` | JWT signing key. **Set a long random value in production.** |
| `ACCESS_TOKEN_MINUTES` | `30` | Access-token lifetime |
| `REFRESH_TOKEN_DAYS` | `14` | Refresh-token lifetime |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated list of allowed browser origins |
| `SEED_DEMO_ORDERS` | `true` | On startup, add sample orders, customers and rental bookings (`AGM-DEMO-*`, `RNT-DEMO-*`) so the admin dashboard has data. Set `false` for a clean store. Also adds sample Farm-to-Market buyers, listings and offers (`PL-DEMO-*`, `OF-DEMO-*`). |

### Frontend environment variables

| Variable | Default | Description |
|---|---|---|
| `VITE_API_URL` | *(empty)* | Base URL of the API when the frontend and API are on different origins, for example `https://api.example.com`. When empty, requests go to the same origin (`/api/...`), which works with the Vite proxy and Render rewrite. |

---

## Demo accounts

Seeded on first startup (`backend/app/seed.py`). The login page also reads them from `GET /api/auth/demo-accounts`.

| Role | Email | Mobile | Password |
|---|---|---|---|
| Customer | `farmer@agrimart.demo` | 9876543210 | `Farmer@123` |
| Customer | `lakshmi@agrimart.demo` | 9123456780 | `Farmer@123` |
| Admin | `admin@agrimart.demo` | 9000000000 | `Admin@123` |
| Supplier (Green Valley Agro) | `greenvalley@agrimart.demo` | 9000011111 | `Supplier@123` |
| Supplier (Deccan Farm Tools) | `deccan@agrimart.demo` | 9000022222 | `Supplier@123` |
| Supplier (Sri Lakshmi Nursery) | `nursery@agrimart.demo` | 9000033333 | `Supplier@123` |
| Supplier (Godavari Equipment) | `equipment@agrimart.demo` | 9000044444 | `Supplier@123` |

**Mobile OTP login:** enter any valid 10-digit Indian mobile number (starting 6–9). The demo code is always **`1234`**. An unknown number creates a new customer account.

Seed data also includes two sample orders for the first customer and two coupons: `KISAN10` (10% off orders of ₹500 or more) and `WELCOME100` (₹100 off orders of ₹999 or more).

> The demo-accounts endpoint and the fixed OTP exist for demonstration only. Remove them before going live.

---

## API reference

All endpoints are under `/api`. Send protected requests with `Authorization: Bearer <access_token>`. Errors return `{"detail": "..."}`. Full request and response schemas are in the interactive docs at `/docs`.

**Access levels:** 🌐 public, 🔐 any logged-in user, 🛡️ admin only.

### System
| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/` | 🌐 | Service info |
| GET | `/api/health` | 🌐 | Health check (used by Render) |

### Authentication
| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/auth/demo-accounts` | 🌐 | Demo credentials (demo only) |
| POST | `/api/auth/register` | 🌐 | Create an account (name, email, password ≥ 8 chars, optional gender and address). Returns tokens and user. |
| POST | `/api/auth/login` | 🌐 | Email and password login. Returns tokens and user. |
| POST | `/api/auth/otp` | 🌐 | Two-step mobile login. Without `code`, it "sends" an OTP. With `code`, it verifies it and logs in. |
| POST | `/api/auth/refresh` | 🌐 | Exchange a refresh token for a new token pair |
| GET | `/api/auth/me` | 🔐 | Current user |
| PATCH | `/api/auth/profile` | 🔐 | Update name, phone, gender, address |
| POST | `/api/auth/password` | 🔐 | Change password |

Login and registration responses look like this:

```json
{
  "access_token": "…",
  "refresh_token": "…",
  "token_type": "bearer",
  "user": { "id": 1, "name": "Ramesh Reddy", "email": "farmer@agrimart.demo", "phone": "9876543210", "role": "customer", "gender": null, "address": null }
}
```

### Catalogue
| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/catalog/{name}` | 🌐 | One of `categories`, `crops`, `brands`, `testimonials`, `articles`, `banners`, `pests` |
| GET | `/api/catalog/products/search` | 🌐 | Filter and sort products (query params below) |
| GET | `/api/catalog/products/{slug}` | 🌐 | One product |
| GET | `/api/catalog/coupons` | 🌐 | Active, non-expired coupons (used by checkout) |

`/api/catalog/products/search` query parameters:

| Param | Type | Notes |
|---|---|---|
| `category` | string | Exact category id |
| `crop` | string | Product must list this crop |
| `brands` | string | Comma-separated brand names |
| `q` | string | Substring match on name, brand, active ingredient, category and crops |
| `min`, `max` | int | Bounds on the cheapest variant's price |
| `rating` | float | Minimum rating |
| `in_stock` | bool | Only products with at least one variant in stock |
| `flag` | string | `featured`, `new` or `best` |
| `sort` | string | `price_asc`, `price_desc`, `rating`, `popular`, `discount` |

### Orders
| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/orders` | 🔐 | The current user's orders, newest first |
| POST | `/api/orders` | 🔐 | Place an order (`items`, `address`, `total`). Returns the order with a generated number such as `AGM-1A2B3C4D`. |
| GET | `/api/admin/orders` | 🛡️ | All orders, including customer name |
| GET | `/api/orders/feedback` | 🔐 | The current user's feedback on their orders |
| POST | `/api/orders/{number}/feedback` | 🔐 | Create or update feedback (`rating` 1–5, optional `tags`, `comment`). Only for your own **delivered** orders, otherwise `409`. |
| GET | `/api/admin/feedback` | 🛡️ | All order feedback with customer names |

### Farm visit requests
| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/api/visit-requests` | 🔐 | Request a farm visit (name, phone, crop, address, note) |
| GET | `/api/visit-requests` | 🔐 | The current user's requests |
| GET | `/api/admin/visit-requests` | 🛡️ | All requests |
| PATCH | `/api/admin/visit-requests/{id}` | 🛡️ | Set status: `new`, `contacted`, `scheduled` or `done` |

### Admin: products and inventory
| Method | Path | Description |
|---|---|---|
| GET | `/api/admin/products` | List all products |
| POST | `/api/admin/products` | Create a product |
| PATCH | `/api/admin/products/{slug}` | Update a product |
| DELETE | `/api/admin/products/{slug}` | Delete a product |
| PATCH | `/api/admin/products/{slug}/variants/{sku}/stock` | Set a variant's stock |

### Farm-to-Market
| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/market/listings` | 🔐 | Live listings (`q`, `crop`, `state`, `organic`, `sort` = `new`, `price_asc`, `price_desc`, `qty`) |
| GET | `/api/market/my-listings` | 🔐 | The current user's listings, with open offer counts |
| POST | `/api/market/listings` | 🔐 | List produce |
| PATCH / DELETE | `/api/market/listings/{number}` | 🔐 | Edit or pause/resume/mark sold; remove (declines pending offers). Owner only. |
| GET / PUT | `/api/market/buyer-profile` | 🔐 | Read or save your buyer profile |
| GET | `/api/market/buyers` | 🔐 | Verified buyers (`type`, `q`) |
| POST | `/api/market/listings/{number}/offers` | 🔐 | Make an offer. Needs a buyer profile; checks the minimum order and the quantity left. |
| GET | `/api/market/offers/received` | 🔐 | Offers on your listings |
| GET | `/api/market/offers/sent` | 🔐 | Offers you made |
| PATCH | `/api/market/offers/{number}` | 🔐 | `accept` or `reject` (the farmer), `withdraw` (the buyer). Phones appear on accepted offers only. |
| GET | `/api/admin/market/buyers`, `/listings`, `/offers` | 🛡️ | Admin views |
| PATCH | `/api/admin/market/buyers/{user_id}` | 🛡️ | Verify or un-verify a buyer |
| PATCH | `/api/admin/market/listings/{number}/status` | 🛡️ | `active`, `paused`, `sold`, `removed` |

### Equipment rentals
| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/rentals` | 🌐 | Equipment that is shown to customers |
| GET | `/api/rentals/{slug}` | 🌐 | One item |
| POST | `/api/rental-bookings` | 🔐 | Book an item for a date range (checked against how many units are free) |
| GET | `/api/rental-bookings` | 🔐 | The current user's bookings |
| GET/POST | `/api/admin/rentals` | 🛡️ | List all equipment, add equipment |
| PATCH/DELETE | `/api/admin/rentals/{slug}` | 🛡️ | Edit (including `active`) or delete (blocked once it has bookings) |
| GET | `/api/admin/rental-bookings` | 🛡️ | All bookings |
| PATCH | `/api/admin/rental-bookings/{number}/status` | 🛡️ | `requested`, `confirmed`, `active`, `returned`, `cancelled` |

### Admin: dashboard and orders
| Method | Path | Description |
|---|---|---|
| GET | `/api/admin/stats?range=month\|7d\|30d` | Dashboard figures for a period and the one before it |
| PATCH | `/api/admin/orders/{number}/status` | `placed`, `confirmed`, `shipped`, `delivered`, `cancelled` |

### Admin: users, coupons, audit log
| Method | Path | Description |
|---|---|---|
| GET | `/api/admin/users` | List users |
| PATCH | `/api/admin/users/{id}/role` | Change a role. Allowed: `customer`, `admin`, `inventory_manager`, `sales_manager`, `support_agent`, `warehouse_staff`, `supplier`. An admin cannot remove their own admin role. |
| GET | `/api/admin/coupons` | List coupons |
| POST | `/api/admin/coupons` | Create a coupon |
| PATCH | `/api/admin/coupons/{id}` | Update a coupon |
| DELETE | `/api/admin/coupons/{id}` | Delete a coupon |
| GET | `/api/admin/logs` | Latest 200 admin actions |

Every admin-side mutation (role change, product create/update/delete, stock update, coupon changes, visit-status change) is recorded in the activity log.

---

## Data model

Defined in `backend/app/models.py`. Tables are created automatically on startup with `Base.metadata.create_all`.

| Table | Key fields |
|---|---|
| `users` | `name`, `email` (unique, nullable), `phone` (unique, nullable), `password_hash`, `role`, `gender`, `address` (JSON) |
| `orders` | `number` (unique), `user_id`, `status`, `total`, `items` (JSON), `address` (JSON), `payment`, `delivery`, `coupon` |
| `coupons` | `code` (unique), `kind` (`percent` or `flat`), `value`, `min_order`, `active`, `expires_at` |
| `visit_requests` | `user_id`, `name`, `phone`, `crop`, `address`, `note`, `status` |
| `order_feedback` | `order_id` (unique), `user_id`, `rating`, `tags` (JSON), `comment` |
| `rental_items` | `slug` (unique), `name`, `rate`, `deposit`, `units`, `active`, `images`, `specs` |
| `rental_bookings` | `number` (unique), `item_id`, `user_id`, `start_date`, `end_date`, `days`, `rent`, `deposit`, `status` |
| `buyer_profiles` | `user_id` (unique), `business_name`, `buyer_type`, `district`, `state`, `buys`, `verified` |
| `produce_listings` | `number` (unique), `farmer_id`, `crop`, `grade`, `quantity`, `unit`, `price`, `min_order`, `status` |
| `market_offers` | `number` (unique), `listing_id`, `buyer_id`, `quantity`, `price`, `message`, `reply`, `status` |
| `activity_logs` | `actor_id`, `actor_name`, `action`, `detail`, `created_at` |

The product catalogue (products with variants and stock, categories, crops, brands, pests, articles, banners, testimonials) is **not** in the database. It is loaded from `backend/app/data/catalog.json` at startup.

---

## Frontend overview

### Routes

| Path | Page | Access |
|---|---|---|
| `/` | Landing page for visitors, redirects to the shop when logged in | Public |
| `/login`, `/register` | Authentication | Public |
| `/testimonials` | Testimonials | Guests |
| `/shop` | Home | Logged in |
| `/products`, `/product/:slug` | Listing and detail | Logged in |
| `/cart`, `/checkout` | Purchase flow | Logged in |
| `/crops` | Shop by crop | Logged in |
| `/crop-assistant` | Crop Health Assistant | Logged in |
| `/learn` | Articles | Logged in |
| `/market` | Farm-to-Market (browse, buyers, sell, my offers) | Logged in (customers) |
| `/rentals`, `/rentals/:id` | Equipment rental (live from the API, managed in the admin panel) | Logged in |
| `/order/:number` | Order confirmation and printable invoice | Logged in |
| `/account` | Profile, orders, visit requests | Logged in |
| `/credits` | Image attributions | Logged in |
| `/admin`, `/admin/orders`, `/admin/rentals`, `/admin/market`, `/admin/products`, `/admin/inventory`, `/admin/coupons`, `/admin/visits`, `/admin/feedback`, `/admin/users` | Admin panel | Admins only |

### How the frontend talks to the backend
- `src/lib/api.js` wraps `fetch`, attaches the JWT from `localStorage` (`agm_token`), and turns API errors into readable messages.
- Catalogue calls use a `remote(path, fallback)` helper. If the API is unreachable, they fall back to `src/data/mock.js`, so the storefront still renders.
- Cart, user session and coupon state live in `src/lib/store.jsx` and persist to `localStorage`.
- Data fetching and caching use TanStack Query.

### Languages
`src/lib/i18n.js` holds a small dictionary for navigation labels (English, Hindi and Telugu fully, Tamil and Kannada partially, with English fallback). `src/lib/gtranslate.js` loads Google's website-translation widget, which translates the whole page including product data. It needs no API key, but it does need internet access.

---

## Deployment

### Render (recommended)

`render.yaml` defines two services:

1. **`agrimart-api`**, a Python web service that runs from `backend/`.
   - Build: `pip install -r requirements.txt`
   - Start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Health check: `/api/health`
   - Generates `SECRET_KEY` automatically.
2. **`agrimart-web`**, a static site built from `frontend/` with `npm install && npm run build`, publishing `dist/`.
   - Rewrites `/api/*` to the API service, so the browser sees a single origin and no CORS setup is needed.
   - Rewrites everything else to `/index.html` for client-side routing.

**Before deploying**, check these two things:
- The `/api/*` rewrite in `render.yaml` points at `https://pesti-jma8.onrender.com`. Change it to your own API service URL.
- The default `DATABASE_URL` is a SQLite file on Render's ephemeral disk. Data (users, orders) is **lost on every redeploy or restart**. Use a managed PostgreSQL database and set `DATABASE_URL` to its connection string.

On the free plan, the API sleeps after a period of inactivity, so the first request can be slow.

### Vercel (frontend only)

`vercel.json` builds the frontend and rewrites all routes to `index.html`. Host the API elsewhere, then either:
- set `VITE_API_URL` at build time to the API's URL, and add the Vercel domain to the API's `CORS_ORIGINS`, or
- add an `/api/*` rewrite to `vercel.json` that points at the API.

---

## Known limitations

This project is a demo and needs hardening before it handles real customers or money.

- **No payments.** Placing an order only records it. Totals are sent by the client and are not recomputed or verified on the server, and coupons are validated in the browser.
- **Coupons and totals are computed in the browser.** Checkout loads the live coupon list from the API, but discounts, shipping and the order total are calculated client-side and trusted by `POST /api/orders`. Payment method, delivery speed and coupon code are saved on the order; the browser also keeps a receipt copy (`localStorage`, key `agm_receipt_<order no.>`) so the invoice can show them, and older orders fall back to a breakdown inferred from the total.
- **Stock is not decremented** when an order is placed.
- **Fixed OTP.** The mobile login accepts `1234` for any number. Replace it with a real SMS gateway.
- **Demo-accounts endpoint** publicly lists credentials.
- **Catalogue persistence.** Admin product edits are written back to `catalog.json` on the server's disk. This is fine locally but is lost or inconsistent on hosts with ephemeral disks and multiple instances.
- **Extra roles are not enforced.** Roles such as `inventory_manager` can be assigned, but every admin endpoint currently checks for `admin` only.
- **No rate limiting or migrations.** `slowapi` and `alembic` are listed in `requirements.txt` but not configured. Schema changes need manual handling because the app only runs `create_all`.
- **Tokens in `localStorage`** are readable by any script on the page. Consider HTTP-only cookies for production.
- **Placeholder contact details**, such as the WhatsApp number (`919000000000`).

---

## Image credits

Crop and category photos are attributed in [`frontend/public/img/credits.json`](frontend/public/img/credits.json) and shown in the app at `/credits`. Several are licensed under Creative Commons, so keep the attribution when redistributing.
