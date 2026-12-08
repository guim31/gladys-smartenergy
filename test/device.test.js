// -----------------------------------------------------------------------------
// The device and its states, built from the real fixtures through the whole
// wiring (fake Gladys + fake smartENERGY API).
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FEATURE } from '../src/device.js';
import { createWorld, DAY_TIME, last } from './helpers/world.js';

test('one device, with French names by default', async () => {
  const { gladys } = await createWorld();
  const [device] = gladys.fake.discoveredDevices;
  assert.equal(device.name, 'smartENERGY smartCONTROL');
  assert.equal(device.model, 'smartCONTROL');
  assert.equal(device.external_id, 'ext:test-integration:prices:smartcontrol');
  assert.deepEqual(
    device.features.map((f) => f.external_id.split(':').at(-1)),
    Object.values(FEATURE),
  );
  const names = Object.fromEntries(
    device.features.map((f) => [f.external_id.split(':').at(-1), f.name]),
  );
  assert.equal(names.price_now, 'Prix actuel (€/kWh)');
  assert.equal(names.market_price_now, 'Prix du marché actuel (€/kWh HT)');
  for (const feature of device.features) {
    assert.equal(feature.read_only, true, `${feature.name} is a sensor`);
  }
});

test('the states at 10:30 on 24 October 2026, VAT and handling fee included', async () => {
  const { gladys, api } = await createWorld({ at: DAY_TIME });
  assert.equal(api.requests[0].url, 'https://apis.smartenergy.at/market/v1/price');
  // 10:00-11:00: EPEX AT 236.68 €/MWh -> 0.23668 x 1.2 + 0.0144.
  assert.equal(last(gladys, FEATURE.MARKET_PRICE_NOW), 0.23668);
  assert.equal(last(gladys, FEATURE.PRICE_NOW), 0.29842);
  assert.equal(last(gladys, FEATURE.PRICE_NEXT), 0.26334);
  assert.equal(last(gladys, FEATURE.PRICE_AVG_TODAY), 0.30321);
  assert.equal(last(gladys, FEATURE.PRICE_MIN_TODAY), 0.25688);
  assert.equal(last(gladys, FEATURE.PRICE_MAX_TODAY), 0.33448);
  assert.equal(last(gladys, FEATURE.CHEAPEST_HOUR_TODAY), '13:00');
  assert.equal(last(gladys, FEATURE.PRICIEST_HOUR_TODAY), '18:00');
  assert.equal(last(gladys, FEATURE.PRICE_RANK_NOW), 6);
});

test('a changed tariff republishes every value, the device keeps its id', async () => {
  const { gladys } = await createWorld();
  const id = gladys.fake.discoveredDevices[0].external_id;
  const before = gladys.fake.states.length;
  await gladys.fake.configUpdated({ include_vat: false, surcharge: '20' });
  assert.equal(gladys.fake.discoveredDevices[0].external_id, id);
  // (28.4016 + 20) / 1.2 ct.
  assert.equal(last(gladys, FEATURE.PRICE_NOW), 0.40335);
  assert.equal(last(gladys, FEATURE.MARKET_PRICE_NOW), 0.23668);
  // The hours of the minimum did not change, they are sent again anyway.
  assert.equal(gladys.fake.states.length - before, 9);
});

test('nothing is published before the user adds the device, everything once added', async () => {
  const { gladys } = await createWorld({ created: false });
  assert.equal(gladys.fake.states.length, 0);
  await gladys.fake.deviceCreated(gladys.fake.discoveredDevices[0]);
  assert.equal(gladys.fake.states.length, 9);
  assert.ok(gladys.fake.widgetRefreshes.length > 0, 'the widget is nudged');
});

test('an unchanged value is not sent again within the hour', async () => {
  const { gladys, app, clock } = await createWorld();
  const before = gladys.fake.states.length;
  clock.advance(60 * 1000);
  await app.cycle();
  assert.equal(gladys.fake.states.length, before);
  // The next hour: the current and next prices and the rank move.
  clock.set('2026-10-24T09:00:30Z');
  await app.cycle();
  const ids = gladys.fake.states
    .slice(before)
    .map((s) => s.device_feature_external_id.split(':').at(-1));
  assert.deepEqual(ids.sort(), ['market_price_now', 'price_next', 'price_now', 'price_rank_now']);
});

test("at 23:30 the next hour is tomorrow's, when it is published", async () => {
  const late = '2026-10-24T21:30:00Z';
  const { gladys } = await createWorld({ at: late });
  assert.equal(last(gladys, FEATURE.PRICE_NEXT), 0.26668); // 00:00 on the 25th

  const early = await createWorld({ at: late, publishedUntil: Date.parse('2026-10-24T22:00:00Z') });
  assert.equal(last(early.gladys, FEATURE.PRICE_NEXT), undefined);
  assert.equal(last(early.gladys, FEATURE.PRICE_NOW), 0.28248);
});
