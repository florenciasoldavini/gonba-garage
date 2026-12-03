import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { formatVehicleSearchTitle } from '@/features/vehicles/presentation/formatters';

describe('formatVehicleSearchTitle', () => {
  it('keeps the engine, trim and traction of the first version segment', () => {
    assert.equal(
      formatVehicleSearchTitle({
        make: 'Toyota',
        model: 'SW4',
        version: '2.8 TDI GR-S 4x4 · 7 asientos · 6AT',
        year: 2023,
      }),
      'Toyota SW4 2.8 TDI GR-S 4x4 2023 en venta',
    );
  });

  it('drops the horsepower', () => {
    assert.equal(
      formatVehicleSearchTitle({
        make: 'Toyota',
        model: 'Hilux Pick-Up',
        version: '2.8 CD SRX 204 CV 4x4 AT',
        year: 2021,
      }),
      'Toyota Hilux Pick-Up 2.8 CD SRX 4x4 AT 2021 en venta',
    );
  });

  it('works without a version', () => {
    assert.equal(
      formatVehicleSearchTitle({ make: 'Ford', model: 'Ka', version: '', year: 2015 }),
      'Ford Ka 2015 en venta',
    );
  });
});
