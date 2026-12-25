# Dr. Purab Sinha – Physiotherapist (Vercel Website v2 — Technical SEO Upgrade)

Clean, mobile-first, pre-rendered multi-page website & WhatsApp appointment portal for **Dr. Purab Sinha (BPT)** in Patna & Danapur — upgraded for full Google & Bing local SEO crawlability, zero third-party branding, and optional live GBP auto-sync.

## What's Upgraded in v2 (Technical SEO)
- **Pre-rendered static multi-page HTML** (no empty JS containers!):
  - `/` (`index.html`) — Home with hero, gallery, active review (`Rekha Kumari`), 4 latest posts, 6 featured services, **all 16 Patna–Danapur localities**, quick booking form, and CTA.
  - `/about` (`about/index.html`) — About Dr. Purab Sinha (`Person` + `BreadcrumbList` schema, all 16 areas).
  - `/services` (`services/index.html`) — **All 34 GBP services pre-rendered in raw HTML** + `MedicalBusiness` `hasOfferCatalog` schema + live JS search & category chips.
  - `/posts` (`posts/index.html`) — All 5 GBP posts pre-rendered in HTML with styled banners & `PHYSIOCARE` coupon copy.
  - `/appointment` (`appointment/index.html`) — Dedicated booking page (supports `/appointment?service=...` pre-fill).
  - `/contact` (`contact/index.html`) — Patna–Danapur map, clickable phone/email, Mon–Sun hours, **all 5 visible FAQs (`<details>`) + matching `FAQPage` JSON-LD schema**.
  - `/privacy-policy` (`privacy-policy/index.html`) — Privacy policy & medical disclaimer.
  - `404.html` — Proper `noindex, follow` 404 page (real HTTP 404, zero soft-404 penalty).
- **Exactly ONE `<h1>` per page**, unique `<title>`, `<meta name="description">`, `<link rel="canonical">`, `geo.region`/`geo.placename`, Open Graph (`og:image`, `og:url`, `og:locale`), and Twitter Card tags.
- **Full 16-area `MedicalBusiness` schema** with `hasMap`, `sameAs`, `paymentAccepted`, `openingHoursSpecification`, `aggregateRating`, and active `review`.
- **`robots.txt` + `sitemap.xml` + `site.webmanifest` + 1200×630 branded `og-image.png`**.
- **Progressive enhancement (`app.js`)**: Complete content works even without JS; JS adds live search/filter, lightbox, modals, coupon copy, WhatsApp booking builder, and background `/api/gbp` sync (including dynamic `aggregateRating` JSON-LD update when Places API is enabled).

## Quick Vercel Deploy (2 Minutes, Free)
1. Unzip and upload all files inside `dr-purab-sinha-physio-vercel-v2/` to a GitHub repo.
2. On [vercel.com](https://vercel.com), click **Add New Project** → import the repo.
3. **Framework Preset:** `Other` | **Build Command:** *(empty)* | **Output Directory:** `.` → click **Deploy**.
4. **Update Canonical URL (if different):** If Vercel assigns a URL other than `https://dr-purab-sinha-physio.vercel.app` (or you connect a custom domain), find-and-replace `https://dr-purab-sinha-physio.vercel.app` across the project with your live URL and push to redeploy.
5. Submit `https://<your-domain>/sitemap.xml` in **Google Search Console**, and update your **Website** + **Appointment Link** inside Google Business Profile.

## Optional Live Auto-Fetch (`/api/gbp`)
Even with zero environment variables, all pages serve complete verified GBP data immediately. To auto-fetch live Google rating, review count, reviews, hours, phone, and photos:
- Enable **Places API (New)** in Google Cloud Console and create a restricted API key.
- Add in Vercel **Project Settings → Environment Variables**:
  - `GOOGLE_PLACES_API_KEY` = your API key
  - `GOOGLE_PLACE_ID` = `ChIJIRFFnoEyPyQR__6F1YbJvK0`
- Optional zero-code Posts updates: publish a Google Sheet as CSV and set `POSTS_SHEET_CSV_URL` in Vercel env vars.
