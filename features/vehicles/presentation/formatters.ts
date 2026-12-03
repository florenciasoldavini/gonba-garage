import { comparableUsdPrice, type MepQuote } from '@/features/vehicles/domain/catalog-pricing';
import { VEHICLE_PHOTO_PLACEHOLDER, type Vehicle } from '@/features/vehicles/domain/vehicle';

export function formatVehiclePrice(amount: number, currency: Vehicle['currency'] = 'USD') {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatVehicleMileage(mileageKm: number) {
  return `${new Intl.NumberFormat('es-AR').format(mileageKm)} km`;
}

/** Alt text for `vehicle.image`, which says so when the publication has no photo. */
export function formatVehicleImageAlt({ image, imageAlt }: Pick<Vehicle, 'image' | 'imageAlt'>) {
  return image === VEHICLE_PHOTO_PLACEHOLDER ? `${imageAlt}: foto no disponible` : imageAlt;
}

/**
 * A rough dollar figure under a peso price, never a replacement for it: the seller's price stays the
 * main one. Rounded to US$ 50 so it does not read as an exact quote. Null for dollar prices and when
 * the MEP quote is unavailable.
 */
export function formatApproximateUsdPrice(vehicle: Pick<Vehicle, 'price' | 'currency'>, quote: MepQuote | null) {
  if (vehicle.currency !== 'ARS' || vehicle.price <= 0) return null;
  const usd = comparableUsdPrice(vehicle, quote);
  return usd === null ? null : formatVehiclePrice(Math.round(usd / 50) * 50, 'USD');
}

/**
 * The page title of a listed car. People search for the model with its engine, trim and traction
 * ("sw4 2.8 gr-s 4x4 2023"), so the title carries the first version segment. Horsepower only makes
 * it longer. "En venta" fits every body type, where "usado" or "usada" depends on the noun.
 */
export function formatVehicleSearchTitle(vehicle: Pick<Vehicle, 'make' | 'model' | 'version' | 'year'>) {
  const trim = vehicle.version
    .split(' · ')[0]
    .replace(/\b\d{2,3} ?CV\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return [vehicle.make, vehicle.model, trim, vehicle.year, 'en venta'].filter(Boolean).join(' ');
}
