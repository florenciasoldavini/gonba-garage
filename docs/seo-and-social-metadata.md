# SEO and social metadata guidelines

This document is the source of truth for SEO, Open Graph, Twitter/X cards, structured data, and
indexing behavior in Gonba's Garage. Every new public route and every change to vehicle lifecycle,
URLs, business identity, or share previews must follow these rules and update the automated metadata
check when applicable.

## Core decisions

- Public content is written for Argentina in Spanish. Use `es-AR` for structured data and `es_AR`
  for Open Graph locale values.
- Every indexable page has one stable, self-referencing canonical URL. Tracking parameters, filters,
  comparison state, and anchors never create additional canonicals.
- Page metadata is rendered through the Next.js Metadata API in a Server Component. Client
  Components must not own SEO metadata.
- Search metadata and social metadata describe the same page. Open Graph and Twitter/X titles,
  descriptions, URLs, images, and image alt text must remain aligned.
- The default social card is 1200×630. Vehicle pages use a distinct generated 1200×630 JPEG at
  `/og/vehiculos/[slug]`; `/vehiculos`, `/vender` and `/opinar` have their own card in `public/social/`,
  and every other generic page uses the branded default, `public/social/home.jpg`.
- Structured data must contain only facts that are visible on the page or confirmed business facts.
  Never add ratings, reviews, inventory claims, addresses, opening hours, or availability merely to
  make a rich result look more complete.
- A missing route returns a real 404 and must not claim another route's canonical URL.
- SEO-critical copy, headings, vehicle data, canonical metadata, and JSON-LD remain available in the
  initial server-rendered HTML.

## Source files and ownership

| Concern                                                       | Source of truth                                                                                                                          |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Shared page metadata                                          | `lib/metadata.ts`                                                                                                                        |
| Canonical origin                                              | `lib/site-url.ts` and `NEXT_PUBLIC_SITE_URL`                                                                                             |
| Site-wide indexing gate                                       | `lib/site-indexing.ts` and `SITE_INDEXING_ENABLED`                                                                                       |
| Site and dealer JSON-LD                                       | `lib/structured-data.ts`                                                                                                                 |
| Safe JSON-LD rendering                                        | `components/seo/json-ld.tsx`                                                                                                             |
| Vehicle Product/Offer/Breadcrumb JSON-LD                      | `app/vehiculos/[slug]/page.tsx`                                                                                                          |
| Dynamic vehicle share cards                                   | `app/og/vehiculos/[slug]/route.ts`                                                                                                       |
| Crawler rules                                                 | `app/robots.ts`                                                                                                                          |
| Discoverable URLs and freshness                               | `app/sitemap.ts`                                                                                                                         |
| Favicon, Apple icon, and manifest                             | `public/favicon.svg`, `app/apple-icon.tsx`, and `app/manifest.ts` (GG icons in `public/brand/`; the round logo with the car is not used) |
| Brand logo files (header, footer, share cards, dealer `logo`) | `public/brand/`                                                                                                                          |
| End-to-end metadata contract                                  | `scripts/check-social-metadata.mjs`                                                                                                      |

Keep shared policy in these files instead of duplicating URL construction or metadata objects across
routes.

## Required metadata for every public page

Each public route must provide:

- a unique, useful page title that includes `Gonba's Garage` once;
- a unique description that accurately summarizes the visible page;
- a canonical path matching the route's preferred URL;
- Open Graph title, description, URL, site name, `es_AR` locale, image, and descriptive image alt;
- a Twitter/X `summary_large_image` card using the same title, description, image, and alt text;
- appropriate robots behavior for the current environment and the page lifecycle;
- relevant structured data when the page represents a recognized entity or hierarchy.

Use `createPageMetadata()` from `lib/metadata.ts` for normal pages. Use `generateMetadata()` only when
metadata depends on route data, as it does for `/vehiculos/[slug]`. Pass route-relative canonical and
image paths; the root `metadataBase` resolves them against `NEXT_PUBLIC_SITE_URL`.

A listed car's title is make, model, the first version segment without horsepower, year and "en venta"
(`formatVehicleSearchTitle()`), because buyers search for a model with its engine and trim. A reserved
or sold car keeps make, model and year without "en venta", since it is no longer for sale.

Do not derive the canonical URL from request headers, deployment preview hostnames, or query strings.
Do not add `keywords` metadata: it is not part of this project's SEO strategy.

## Open Graph and share-card rules

- Keep social images at 1200×630 and ensure the response has a valid image content type.
- Keep social images as JPEG under 300 KB. WhatsApp publishes no limit, but previews are reported to
  disappear above about that size, and a photo card as PNG runs near 1 MB.
- `ImageResponse` leaves WebP photos out without an error, so the vehicle card uses the JPEG of the
  Mercado Libre photo. It only reads `ttf`, `otf` or `woff`, so it uses static Geist cuts from `app/fonts/`.
- Use one share-card URL per vehicle slug so different vehicles do not collapse into the same social
  preview cache entry.
- Include the vehicle identity, year/version, price, location, and lifecycle label only when those
  values are current and visible to users. The location is the business area (`BUSINESS_AREA_LABEL`
  in `constants/contact.ts`), as on the car page, never the seller address Mercado Libre returns.
- Use descriptive alt text. Alt text describes the card or vehicle; it is not a list of keywords.
- Preserve safe margins and legibility at small preview sizes. Do not place critical text against the
  image edges.
- Keep the branded default image for generic pages until a page has a genuinely more useful custom
  preview.
- Open Graph currently uses `type: website` for all routes. Vehicle identity is expressed through
  Product/Vehicle JSON-LD; change this decision only after validating compatibility across the target
  sharing platforms.
- Social sharing must continue to work while pages are `noindex`.

When a vehicle's visible fields or status labels change, review both the generated card and its
metadata. Social platforms cache previews, so stable URLs should serve current content with explicit
cache behavior rather than creating arbitrary versioned URLs.

## Structured-data rules

The root layout publishes a `WebSite` and `AutoDealer` graph. Both carry `alternateName` with
"Gonba Garage" and "Gonbas Garage" (`SITE_ALTERNATE_NAMES` in `lib/metadata.ts`): people search for
the brand without the apostrophe, and in November 2026 the site did not reach the first page of
Google for "gonba garage". The visible name stays "Gonba's Garage". Vehicle detail pages publish:

- a combined `Product` and `Vehicle` entity, whose `image` is left out when the publication has no
  photo (the placeholder is not a photo of the car);
- an `Offer` with price, currency, used condition, seller, URL, and lifecycle-derived availability;
- a three-level `BreadcrumbList`: Inicio → Vehículos → current vehicle.

The business facts behind the `AutoDealer` entity and the footer live in `constants/contact.ts`.
Its `address` is locality-level only (Villa Pueyrredón, CABA, AR): the owner publishes no street
address, so never add `streetAddress` or a postal code. Opening hours are deliberately left out of
the schema. Visits are always by appointment, and `openingHours` or `openingHoursSpecification`
would let search results show the business as "open now" to walk-ins. The hours appear in the
footer next to "Siempre con cita previa" instead. `areaServed` stays at Buenos Aires because the
dealer sells to buyers outside its own neighborhood. The metadata check asserts all of this.

Customer reviews have no structured data, neither `Review` nor `AggregateRating`. Google's review
snippet guidelines make the pages of a `LocalBusiness` or any other `Organization` ineligible for
review stars when the business controls the reviews about itself, which is the case for reviews
collected on this site. Stars in search results need a third-party source, such as a Google Business
Profile.

Use absolute URLs and stable `@id` values derived from the canonical origin. Reuse the organization
ID from `lib/structured-data.ts` rather than defining another seller entity. Escape JSON-LD through
the shared `JsonLd` component; do not interpolate unescaped JSON into a script element.

Structured data must be updated with the visible page whenever price, currency, mileage, status,
seller identity, canonical URL, or breadcrumbs change.

## Inventory lifecycle and indexing

Inventory status controls visible labels, Offer availability and listing. Keep the mapping
centralized in `features/vehicles/presentation/status.ts`.

Mercado Libre has no reserved or sold status. The seller pauses a publication when a buyer reserves
the car in person and usually leaves it paused after the sale until it expires and closes. The page
therefore shows a paused car as reserved only for `RESERVATION_WINDOW_DAYS` (14) after the pause,
measured from `updatedAt`, and as sold afterwards. A closed publication always shows as sold.

| Stored status               | Shown as   | Page behavior                              | Offer availability |
| --------------------------- | ---------- | ------------------------------------------ | ------------------ |
| `active`                    | Disponible | Listed in the catalog and on the home page | `InStock`          |
| `paused`, within the window | Reservado  | Kept, not listed                           | `Reserved`         |
| `paused`, past the window   | Vendido    | Kept, not listed                           | `SoldOut`          |
| `closed` or `sold`          | Vendido    | Kept, not listed                           | `SoldOut`          |

Active cars are indexable and in the sitemap. Reserved and sold pages are `noindex, follow` and stay
out of it. Both follow the site-wide gate below, so with it off every car page is `noindex, nofollow`.

Reserved and sold pages never imply availability: no contact-to-buy action or comparison. They keep
the published price as a visible reference (so the Offer stays truthful), offer an email alert, and
link to up to three similar available cars. Those links give the page enduring
value, so it stays reachable rather than returning 404. It stays out of search results, because the
seller often relists the same car under a new publication, which would otherwise compete with it.

A relisted car keeps one page. Mercado Libre's "Republicar" creates a new publication that names
the old one (`parent_item_id`), so every earlier publication's page redirects permanently (308) to
the newest one, in a single step however many times the car was relisted, and in any status: once
the car sells, its old pages lead to its sold page. Only an unambiguous chain redirects: each
publication relisted exactly once and every one before the newest closed. Anything else keeps its
own sold page. The sync submits old pages that start redirecting to IndexNow with the new one.
Their description states the status instead of inviting an availability query, and the share card
omits a sold car's price because it is no longer current. Never redirect every removed vehicle to the
homepage.

Every car page, available or not, has the same rail of up to three other available cars, most
similar first (`features/vehicles/domain/similar-vehicles.ts`). It never links the car itself and is
left out when no other car is available. Under a reserved or sold car it sits right under the status
card, as alternatives; under an available car it comes after the car's details, right before the
closing contact callout, as other cars to keep browsing. The metadata check verifies both.

Each inventory record must provide a reliable `updatedAt`; sitemap `lastModified` must reflect a real
content or availability update, not the build time.

When the sync writes a change to a car page (a new listing, an edit, a reservation, a sale or a
removal), it submits that page to IndexNow (`lib/search/indexnow.ts`) once the job is done, so Bing
and the engines sharing its submissions recrawl it within minutes. Google ignores IndexNow and reads
the sitemap. Only the indexable production site submits, and a failed submission is logged and never
retries the job. The key is public by design: the site serves it as `public/{key}.txt`, and changing
the key means renaming that file in the same change.

## Indexing gates and permanent-domain policy

The site never ships demo or placeholder vehicles. Every environment shows the real Mercado Libre
catalog (see «Catalog rendering»). One gate keeps a deployment out of search results.

**Site-wide gate.** The safe default is:

```bash
SITE_INDEXING_ENABLED=false
```

With indexing disabled (local and preview deployments), every page emits `noindex, nofollow`, the
sitemap is empty, and `robots.txt` omits the sitemap and host. `robots.txt` still allows page crawling
so crawlers can read the `noindex` directive; blocking the entire site in `robots.txt` would prevent
that.

Production runs with it enabled, on the permanent domain:

```bash
NEXT_PUBLIC_SITE_URL=https://gonbagarage.com.ar
SITE_INDEXING_ENABLED=true
```

The home page, `/vehiculos`, active cars, `/vender`, `/privacidad` and `/terminos` are then indexable
and listed in the sitemap, which `app/sitemap.ts` builds per request from `listCatalogVehicles()`.
A car's `lastModified` is its `updatedAt`; the home page and the catalog use the most recent one
among the listed cars, and `/vender` has none, because no real date exists for it.

**Review form.** `/opinar` is the link sent to customers after a sale or purchase. It is `noindex,
nofollow` in every mode, stays out of the sitemap and is linked from nowhere on the site, but keeps
full share metadata so the link previews in WhatsApp.

The social image route reads the same vehicle source as the detail page. The protected Vercel API
uses `no-store` and `noindex`, requires server-side credentials and is excluded from the sitemap.

`gonba-garage.vercel.app` redirects permanently to the matching path on the permanent domain
(`next.config.ts`), except `/api` and `/_next`: the Mercado Libre callback and webhook and links in
alert emails already sent still use it.

After changing either variable, redeploy and verify the production HTML, `robots.txt`, and sitemap.
The [custom-domain launch checklist](custom-domain-launch-checklist.md) records the launch.

## Checklist for adding or changing a route

Before merging a new public route or an SEO-relevant change:

1. Define unique metadata with `createPageMetadata()` or server-side `generateMetadata()`.
2. Confirm the canonical excludes query strings and resolves to the preferred permanent route.
3. Confirm OG and Twitter/X values match the page and include meaningful image alt text.
4. Add or update truthful JSON-LD if the route represents a vehicle, business entity, or breadcrumb
   hierarchy.
5. Decide explicitly whether the route belongs in `app/sitemap.ts` and what reliable freshness value
   it uses.
6. Preserve the environment-wide indexing gate and add lifecycle-specific robots rules if needed.
7. Add the route and its important assertions to `scripts/check-social-metadata.mjs`.
8. Run lint, type checking, a production build, and metadata verification.
9. Visually inspect every new share-card design at 1200×630 and at a reduced preview size.
10. Update this document when a decision or contract changes.

## Verification

The metadata check expects a running production build that reads the real catalog, locally through
`MERCADO_LIBRE_BACKEND_URL` (see [the Mercado Libre setup notes](mercado-libre-local.md)). It
discovers the car pages to check from the server's own `/vehiculos` page, so the catalog must list at
least one car; no vehicle data is shipped for it. Verify both indexing modes when indexing logic or
public routes change:

```bash
npm run lint
npm run typecheck
npm run build
npm run start -- --port 3100
npm run test:metadata -- http://localhost:3100
```

Then rebuild and repeat the metadata test with `SITE_INDEXING_ENABLED=true` set for the build, the
server and the test. Confirm that disabled indexing uses `noindex` everywhere and an empty sitemap,
while enabled indexing makes the home page, the catalog, active cars, `/vender` and the legal pages
indexable, lists them in the sitemap and advertises it.

Reserved and sold pages are listed nowhere, so the check covers them only when their slugs are passed
in, comma-separated: `METADATA_UNLISTED_VEHICLES=<slug>,<slug> npm run test:metadata -- <origin>`.
Earlier publications of relisted cars are passed the same way in `METADATA_RELISTED_VEHICLES`; the
check expects each to redirect permanently to a car page that answers without a second redirect.
The car's slug is the end of its URL. Without it the script says which checks were not covered, as it
also does for the price alert form when email delivery is disabled on the server. The
custom-domain checklist contains the separate live-launch verification.

## Catalog rendering

The home page, the catalog and vehicle details render at request time, including publication slugs
that were unknown during the build. Do not generate a static-parameter list for these pages: they
read the synced database copy at request time, through the catalog cache the sync worker expires
(docs/architecture.md), so neither Mercado Libre API calls nor database queries grow with page
views, crawlers or share-image requests. The home page and the catalog opt into request-time rendering
before their catalog error handler.

Each vehicle keeps the slug assigned at its first sync, even when the seller edits the listing
title. Any other slug ending in the same Mercado Libre ID returns a permanent redirect to the
canonical URL. Paused and closed publications keep their page with the lifecycle label from
`features/vehicles/presentation/status.ts` (see the table above); only active ones are listed.
`updatedAt` is the last real content or availability change recorded by the sync, never a
provider-side touch or the sync time.

When the catalog backend fails, after one retry, `/vehiculos` and every vehicle page answer a real
500 with the "Catálogo no disponible" message of `app/vehiculos/error.tsx`, and `/sitemap.xml` fails
too. Search engines retry a 500 and keep what they know, while a 200 with `noindex` would drop a car
that still exists, and a sitemap without its cars would read as if they were gone. These routes must
keep reading the catalog before the response starts: behind a `<Suspense>` or a `loading.tsx`, the
200 is already sent. Only a genuinely missing vehicle returns `notFound()` and a real 404; the
metadata check asserts that missing slugs, with and without a publication ID, still return 404, and
that a non-canonical slug redirects.

Unexpected failures render `app/error.tsx`, or `app/global-error.tsx` when the root layout fails.
Both emit `noindex, nofollow` themselves, because error boundaries cannot export metadata.

## Private alert management

`/api/alerts/daily` and `/api/mercado-libre/sync` require the cron secret. `/api/price-alerts/cancel`
and `/api/inventory-alerts/cancel` validate a signed, generation-scoped capability and serve a
minimal cancellation confirmation.
`/api/alerts/confirm` validates a signed, generation-scoped and expiring signup confirmation
for price and inventory alerts and serves the same kind of minimal page. All of them are
`private, no-store` and `noindex, nofollow` in every indexing mode and excluded from the
sitemap. Cancellation and confirmation GETs do not mutate data, so email scanners cannot cancel
or activate subscriptions. POST performs the change, including RFC 8058 one-click cancellation.
The confirmation GET page submits its own POST form on load, so a click in the email confirms in
one step; its CSP allows only that inline script by hash, and without JavaScript a button is shown.
Every confirmation outcome then redirects (303, relative `Location`) to `/alertas/confirmacion`,
a normal site page with the header and footer. Its query holds only the outcome, the alert type
and, for price alerts, the public vehicle slug: never the token or an email. The page uses
`createPageMetadata()` with a query-free canonical, is `noindex, nofollow` in every mode, and is
excluded from the sitemap.
Confirmation and cancellation tokens use distinct signed formats and cannot be swapped. No email
address is embedded in any URL. Email links use the explicit fixed `ALERTS_PUBLIC_URL` origin.

## Homepage inventory

The homepage selection uses up to three active vehicles from the same catalog source as
`/vehiculos`, including their photos, slugs and specifications. It renders at request time. An unavailable or empty catalog shows an explicit message and never falls
back to example vehicle links. Decorative photography and shared homepage metadata are
unchanged.

## Legal pages

`/privacidad` (privacy policy under Ley 25.326) and `/terminos` (terms of use) are static public
pages built with `createPageMetadata()`, the branded default card and the environment-wide indexing
gate. They are indexable once indexing is enabled. The sitemap lists them with `lastModified` taken
from `LEGAL_PAGES` in `constants/legal.ts`, the same date each page shows. Change that date with
every revision. The owner's name, CUIT and location live in the same file. Every footer links both
pages, and both alert forms link the privacy policy next to the email field.

The privacy policy describes what the code actually does. Update it in the same change whenever
alert storage or retention, the sell-your-car flow, analytics or session replay, or a data
processor (Vercel, Neon, Resend, PostHog) changes. The metadata check asserts the owner's
identity, the required Ley 25.326 and AAIP wording, the named processors and every link.
