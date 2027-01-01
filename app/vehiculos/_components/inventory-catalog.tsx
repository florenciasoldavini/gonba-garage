'use client';

import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight } from 'lucide-react';

import { IN_VIEW_START, scrollReveal } from '@/components/motion/scroll-reveal';
import { ButtonAnchor } from '@/components/ui/button';
import { Eyebrow } from '@/components/ui/eyebrow';
import { WHATSAPP_CATALOG_MESSAGE } from '@/constants/contact';
import type { Vehicle } from '@/features/vehicles/domain/vehicle';
import { comparableUsdPrice, type CatalogMepQuote } from '@/features/vehicles/domain/catalog-pricing';
import { captureAnalyticsEvent } from '@/lib/analytics/client';
import { getWhatsAppUrl } from '@/lib/contact';
import { CatalogEmptyState } from './catalog-empty-state';
import {
  catalogAlertCriteria,
  catalogFilterReducer,
  catalogFilterStateFromUrl,
  countActiveCatalogFilters,
  filterCatalogVehicles,
  type CatalogFilterState,
} from './catalog-filter-state';
import { usePublishCatalogResultCount } from './catalog-result-count';
import { CatalogVehicleCard } from './catalog-vehicle-card';
import { parseCatalogUrlState, serializeCatalogUrlState, type CatalogUrlBounds } from './catalog-url-state';
import { InventoryAlert } from './inventory-alert';
import { InventoryFilters, type InventoryFiltersProps } from './inventory-filters';
import { InventoryToolbar } from './inventory-toolbar';
import { MobileInventoryFilters } from './mobile-inventory-filters';
import { VehicleCompareDialog } from './vehicle-compare-dialog';
import { VehicleCompareDock } from './vehicle-compare-dock';
import './inventory-catalog.css';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(useGSAP, ScrollTrigger);
}

type InventoryCatalogProps = {
  vehicles: Vehicle[];
  quote: CatalogMepQuote | null;
  // Alert emails can be sent here. Without them (an unconfigured preview) the catalog offers no alert.
  alertsEnabled: boolean;
  // The request query string. When present, the catalog starts from it and keeps it in sync.
  searchParams?: string;
};

const MAX_COMPARE_VEHICLES = 3;
const PRICE_STEP = 5000;
const MILEAGE_STEP = 5000;
const URL_SYNC_DELAY_MS = 300;

export function InventoryCatalog({ vehicles, quote, alertsEnabled, searchParams }: InventoryCatalogProps) {
  const layoutRef = useRef<HTMLElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const contactRef = useRef<HTMLElement>(null);
  const priceEnabled = quote !== null || vehicles.every(v => v.currency === 'USD');
  const comparisonPrices = useMemo(
    () => new Map(vehicles.map(v => [v.slug, comparableUsdPrice(v, quote)])),
    [vehicles, quote],
  );
  const priceCeiling = useMemo(
    () =>
      Math.ceil(Math.max(...Array.from(comparisonPrices.values()).map(v => v ?? 0), PRICE_STEP) / PRICE_STEP) *
      PRICE_STEP,
    [comparisonPrices],
  );
  const mileageCeiling = useMemo(
    () =>
      Math.ceil(Math.max(...vehicles.map(({ mileageKm }) => mileageKm), MILEAGE_STEP) / MILEAGE_STEP) * MILEAGE_STEP,
    [vehicles],
  );
  const makes = useMemo(() => [...new Set(vehicles.map(({ make: value }) => value))].sort(), [vehicles]);
  const bodyTypes = useMemo(() => [...new Set(vehicles.map(({ body }) => body.split(' · ')[0]))].sort(), [vehicles]);
  const fuelTypes = useMemo(() => [...new Set(vehicles.map(({ fuel: value }) => value))].sort(), [vehicles]);
  const urlBounds: CatalogUrlBounds = {
    bodyTypes,
    fuelTypes,
    makes,
    maxCompare: MAX_COMPARE_VEHICLES,
    mileageCeiling,
    mileageStep: MILEAGE_STEP,
    priceCeiling,
    priceEnabled,
    priceStep: PRICE_STEP,
    vehicleSlugs: vehicles.map(({ slug }) => slug),
  };
  const [initialState] = useState(() => parseCatalogUrlState(new URLSearchParams(searchParams), urlBounds));
  const [filters, dispatchFilters] = useReducer(catalogFilterReducer, initialState, catalogFilterStateFromUrl);
  const [selectedVehicles, setSelectedVehicles] = useState<Vehicle[]>(() =>
    initialState.compare.flatMap(slug => vehicles.filter(vehicle => vehicle.slug === slug)),
  );
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const lastAnalyticsPayloadRef = useRef('');

  const filteredVehicles = useMemo(
    () => filterCatalogVehicles(vehicles, filters, { comparisonPrices, priceEnabled }),
    [vehicles, filters, comparisonPrices, priceEnabled],
  );
  const filteredVehicleKey = filteredVehicles.map(({ slug }) => slug).join('|');

  // The catalog's part of the page intro (InnerPageMotion), with the same timings. It runs here, once
  // this component has hydrated inside its Suspense boundary: styles written before then would not
  // match the server HTML. The page intro keeps these elements hidden until this takes over.
  useGSAP(() => {
    const media = gsap.matchMedia();

    media.add(
      {
        desktop: '(min-width: 901px)',
        mobile: '(max-width: 900px)',
        reduceMotion: '(prefers-reduced-motion: reduce)',
      },
      (context, contextSafe) => {
        const { desktop, reduceMotion } = context.conditions as {
          desktop: boolean;
          reduceMotion: boolean;
        };
        const layout = layoutRef.current;
        const contact = contactRef.current;

        if (reduceMotion || !layout || !contact) return;

        gsap
          .timeline({ defaults: { ease: 'power3.out' } })
          .from(
            layout.querySelector('.catalog-filters-desktop'),
            { x: desktop ? -38 : 0, autoAlpha: 0, duration: 0.72 },
            0.7,
          )
          .from(layout.querySelector('.catalog-toolbar'), { y: 22, autoAlpha: 0, duration: 0.58 }, 0.78);

        scrollReveal(contact, { start: 'top 78%', stacked: !desktop, contextSafe })
          .from(contact.querySelectorAll(':scope > div > *'), {
            x: -38,
            autoAlpha: 0,
            stagger: 0.1,
            duration: 0.68,
            ease: 'power3.out',
          })
          .from(contact.querySelector(':scope > .button'), { autoAlpha: 0, duration: 0.52 }, '<0.16');
      },
    );

    return () => media.revert();
  });

  // ScrollTrigger measures where its reveals start only on load and on window resize. Filtering changes
  // the page height without either, so the contact block's and footer's reveals keep positions from the
  // old layout: on a shorter page (no results) they sit past the last scroll position and those elements
  // never appear; on a taller one they play before the elements are in view. Measure again whenever the
  // page height changes. During a scroll, ScrollTrigger waits for it to end.
  // A layout effect, so the observer is gone before the next page is measured. An effect's cleanup runs
  // later: opening a car changes the height too, and the refresh, which reads the scroll and writes it
  // back, would then run on the car's page just as Next.js scrolls it to the top.
  useLayoutEffect(() => {
    let height = document.body.offsetHeight;
    const observer = new ResizeObserver(() => {
      if (document.body.offsetHeight === height) return;
      height = document.body.offsetHeight;
      ScrollTrigger.refresh();
    });

    observer.observe(document.body);
    return () => observer.disconnect();
  }, []);

  // A filter changed from the sticky panel far down the page can shorten it below where the visitor was,
  // and the browser then leaves them at the footer with the results out of sight. When the results begin
  // above the viewport, bring their start back into view. On phones the filters sit in a sheet over the
  // page, so this waits until it closes. The jump is instant: the height change also triggers the
  // ScrollTrigger refresh above, which puts the scroll back where it was and would cancel a smooth scroll
  // that had not started moving yet.
  const shownVehicleKeyRef = useRef(filteredVehicleKey);
  useEffect(() => {
    const results = resultsRef.current;
    if (isMobileFiltersOpen || !results || shownVehicleKeyRef.current === filteredVehicleKey) return;
    shownVehicleKeyRef.current = filteredVehicleKey;

    if (results.getBoundingClientRect().top < parseFloat(getComputedStyle(results).scrollMarginTop)) {
      results.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
  }, [filteredVehicleKey, isMobileFiltersOpen]);

  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const cards = gsap.utils.toArray<HTMLElement>('.catalog-card');
      const stacked = !window.matchMedia('(min-width: 901px)').matches;
      // Stacked, the cards run past the fold, and the ones down there would finish before anyone scrolls to
      // them: an element below the fold plays as it comes into view instead of after `delay`.
      const timing = (element: Element, delay: number) =>
        stacked && element.getBoundingClientRect().top >= window.innerHeight
          ? { scrollTrigger: { trigger: element, start: IN_VIEW_START, once: true } }
          : { delay };

      // Each tween clears what it animated once it lands. A leftover transform or clip-path would trap the
      // card's stretched link inside that element, or lift the photo (and its Comparar button) under the link.
      cards.forEach((card, index) => {
        const image = card.querySelector('.catalog-card-image');
        const copy = card.querySelector('.catalog-card-copy');
        const facts = card.querySelector('.catalog-card-facts');

        if (image) {
          gsap.fromTo(
            image,
            { clipPath: 'inset(0 100% 0 0)', autoAlpha: 0.55 },
            {
              clipPath: 'inset(0 0% 0 0)',
              autoAlpha: 1,
              duration: 0.72,
              ease: 'power3.inOut',
              clearProps: 'clipPath',
              ...timing(image, index * 0.07),
            },
          );
        }

        [copy, facts].forEach((element, contentIndex) => {
          if (!element) return;
          gsap.fromTo(
            element,
            { x: 24, autoAlpha: 0 },
            {
              x: 0,
              autoAlpha: 1,
              duration: 0.48,
              ease: 'power3.out',
              clearProps: 'transform',
              ...timing(element, 0.18 + index * 0.07 + contentIndex * 0.07),
            },
          );
        });
      });

      const emptyState = resultsRef.current?.querySelector('.catalog-empty');
      if (emptyState) {
        gsap.fromTo(emptyState, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.55, ease: 'power3.out' });
      }
    },
    { scope: resultsRef, dependencies: [filteredVehicleKey], revertOnUpdate: true },
  );

  const activeFilterCount = countActiveCatalogFilters(filters, urlBounds);
  usePublishCatalogResultCount(activeFilterCount > 0 ? filteredVehicles.length : null);

  useEffect(() => {
    const isDefaultView = activeFilterCount === 0 && filters.sort === 'featured';
    if (isDefaultView && lastAnalyticsPayloadRef.current === '') return;

    const { bodyType, fuel, make, maxMileage, maxPrice, minMileage, minPrice, query, sort, transmission } = filters;
    const properties = {
      active_filter_count: activeFilterCount,
      body_type: bodyType,
      fuel,
      make,
      max_mileage: maxMileage,
      max_price: maxPrice,
      min_mileage: minMileage,
      min_price: minPrice,
      result_count: filteredVehicles.length,
      search_length: query.trim().length,
      search_used: query.trim().length > 0,
      sort,
      transmission,
    };
    const serializedPayload = JSON.stringify(properties);

    if (serializedPayload === lastAnalyticsPayloadRef.current) return;

    const timeout = window.setTimeout(() => {
      captureAnalyticsEvent('inventory_filtered', properties);
      if (properties.result_count === 0) {
        captureAnalyticsEvent('inventory_zero_results', {
          active_filter_count: activeFilterCount,
          body_type: bodyType,
          fuel,
          make,
          search_used: properties.search_used,
          transmission,
        });
      }
      lastAnalyticsPayloadRef.current = serializedPayload;
    }, 500);

    return () => window.clearTimeout(timeout);
  }, [activeFilterCount, filteredVehicles.length, filters]);

  const nextSearchParams = serializeCatalogUrlState(
    { ...filters, compare: selectedVehicles.map(({ slug }) => slug) },
    urlBounds,
  );

  const syncsUrl = searchParams !== undefined;

  useEffect(() => {
    // The Suspense fallback renders without the request query and must not overwrite it.
    if (!syncsUrl) return;

    // Replace, not push: Back from the catalog leaves the catalog instead of stepping through
    // every filter change. The delay also stays clear of Safari's history.replaceState limit.
    const timeout = window.setTimeout(() => {
      const { hash, pathname, search } = window.location;
      if (search.replace(/^\?/, '') === nextSearchParams) return;
      window.history.replaceState(null, '', `${pathname}${nextSearchParams ? `?${nextSearchParams}` : ''}${hash}`);
    }, URL_SYNC_DELAY_MS);

    return () => window.clearTimeout(timeout);
  }, [nextSearchParams, syncsUrl]);

  const updateFilters = (changes: Partial<CatalogFilterState>) => dispatchFilters({ type: 'update', changes });
  const resetFilters = () => dispatchFilters({ type: 'reset', bounds: urlBounds });

  const selectedVehicleSlugs = useMemo(() => new Set(selectedVehicles.map(({ slug }) => slug)), [selectedVehicles]);

  const toggleVehicleComparison = (vehicle: Vehicle) => {
    if (selectedVehicleSlugs.has(vehicle.slug)) {
      if (selectedVehicles.length <= 2) setIsCompareOpen(false);
      captureAnalyticsEvent('comparison_vehicle_removed', {
        vehicle_slug: vehicle.slug,
        selection_count: selectedVehicles.length - 1,
      });
      setSelectedVehicles(current => current.filter(({ slug }) => slug !== vehicle.slug));
      return;
    }

    if (selectedVehicles.length >= MAX_COMPARE_VEHICLES) return;

    captureAnalyticsEvent('comparison_vehicle_added', {
      vehicle_slug: vehicle.slug,
      selection_count: selectedVehicles.length + 1,
    });
    setSelectedVehicles(current => [...current, vehicle]);
  };

  const removeVehicleComparison = (slug: string) => {
    if (selectedVehicles.length <= 2) setIsCompareOpen(false);
    captureAnalyticsEvent('comparison_vehicle_removed', {
      vehicle_slug: slug,
      selection_count: Math.max(0, selectedVehicles.length - 1),
    });
    setSelectedVehicles(current => current.filter(vehicle => vehicle.slug !== slug));
  };

  const openVehicleComparison = () => {
    captureAnalyticsEvent('comparison_opened', {
      vehicle_count: selectedVehicles.length,
      vehicle_slugs: selectedVehicles.map(({ slug }) => slug),
    });
    setIsCompareOpen(true);
  };

  const clearVehicleComparison = () => {
    setSelectedVehicles([]);
    setIsCompareOpen(false);
  };

  const filterProps: InventoryFiltersProps = {
    activeFilterCount,
    bodyType: filters.bodyType,
    bodyTypes,
    fuel: filters.fuel,
    fuelTypes,
    make: filters.make,
    makes,
    maxMileage: filters.maxMileage,
    maxPrice: filters.maxPrice,
    mileageCeiling,
    mileageStep: MILEAGE_STEP,
    minMileage: filters.minMileage,
    minPrice: filters.minPrice,
    onBodyTypeChange: bodyType => updateFilters({ bodyType }),
    onFuelChange: fuel => updateFilters({ fuel }),
    onMakeChange: make => updateFilters({ make }),
    onMaxMileageChange: maxMileage => updateFilters({ maxMileage }),
    onMaxPriceChange: maxPrice => updateFilters({ maxPrice }),
    onMinMileageChange: minMileage => updateFilters({ minMileage }),
    onMinPriceChange: minPrice => updateFilters({ minPrice }),
    onReset: resetFilters,
    onTransmissionChange: transmission => updateFilters({ transmission }),
    priceCeiling,
    priceStep: PRICE_STEP,
    priceEnabled,
    quote,
    transmission: filters.transmission,
  };

  const alertCriteria = catalogAlertCriteria(filters, urlBounds);

  const toolbarAlert = alertsEnabled ? (
    <InventoryAlert
      activeFilterCount={activeFilterCount}
      criteria={alertCriteria}
      placement="toolbar"
      resultCount={filteredVehicles.length}
    />
  ) : null;

  return (
    <>
      <section
        className="section-shell catalog-layout"
        id="inventario"
        aria-label="Catálogo de vehículos"
        ref={layoutRef}
      >
        <InventoryFilters {...filterProps} className="catalog-filters-desktop" />

        <div className="catalog-results" ref={resultsRef}>
          <InventoryToolbar
            activeFilterCount={activeFilterCount}
            alertAction={toolbarAlert}
            count={filteredVehicles.length}
            onOpenFilters={() => setIsMobileFiltersOpen(true)}
            onQueryChange={query => updateFilters({ query })}
            onSortChange={sort => updateFilters({ sort })}
            query={filters.query}
            sort={filters.sort}
            priceEnabled={priceEnabled}
          />
          {filteredVehicles.length > 0 ? (
            <div className="catalog-grid">
              {filteredVehicles.map((vehicle, index) => {
                const isSelected = selectedVehicleSlugs.has(vehicle.slug);
                return (
                  <CatalogVehicleCard
                    compareDisabled={selectedVehicles.length >= MAX_COMPARE_VEHICLES && !isSelected}
                    imagePriority={index === 0 ? 'high' : index === 1 ? 'eager' : undefined}
                    isSelected={isSelected}
                    key={vehicle.slug}
                    onToggleComparison={toggleVehicleComparison}
                    quote={quote}
                    vehicle={vehicle}
                  />
                );
              })}
            </div>
          ) : (
            <CatalogEmptyState
              alertAction={
                alertsEnabled ? (
                  <InventoryAlert
                    activeFilterCount={activeFilterCount}
                    criteria={alertCriteria}
                    placement="empty"
                    resultCount={0}
                  />
                ) : null
              }
              onReset={resetFilters}
            />
          )}
        </div>

        <MobileInventoryFilters
          filters={filterProps}
          isOpen={isMobileFiltersOpen}
          onClose={() => setIsMobileFiltersOpen(false)}
          resultCount={filteredVehicles.length}
        />

        <VehicleCompareDock
          maximum={MAX_COMPARE_VEHICLES}
          onClear={clearVehicleComparison}
          onCompare={openVehicleComparison}
          onRemove={removeVehicleComparison}
          vehicles={selectedVehicles}
        />
        <VehicleCompareDialog
          quote={quote}
          vehicles={selectedVehicles}
          isOpen={isCompareOpen}
          onClose={() => setIsCompareOpen(false)}
          onRemove={removeVehicleComparison}
          onClear={clearVehicleComparison}
        />
      </section>

      <section
        className="section-shell catalog-contact glass-panel"
        aria-labelledby="catalog-contact-title"
        ref={contactRef}
      >
        <div>
          <Eyebrow>¿No encontraste lo que buscabas?</Eyebrow>
          <h2 id="catalog-contact-title">Contanos qué auto tenés en mente.</h2>
        </div>
        <ButtonAnchor
          href={getWhatsAppUrl(WHATSAPP_CATALOG_MESSAGE)}
          onClick={() =>
            captureAnalyticsEvent('contact_intent_clicked', { channel: 'whatsapp', placement: 'catalog_contact' })
          }
          rel="noreferrer"
          target="_blank"
          variant="accent"
        >
          Hablar con Gonba&apos;s Garage <ArrowUpRight aria-hidden="true" size={16} strokeWidth={1.8} />
        </ButtonAnchor>
      </section>
    </>
  );
}
