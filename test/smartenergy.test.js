// -----------------------------------------------------------------------------
// The smartENERGY client: the real answer of the API, and every way it can
// fail (fake fetch: the tests never touch the network).
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { API_URL, fetchPrices, parsePrices, toHours } from '../src/smartenergy.js';
import { marketDay, marketTime } from '../src/time.js';
import { FIXTURES } from './helpers/world.js';

test('the real answer of 8 December 2026: 96 quarter hours, ct/kWh to €/kWh', () => {
  const quarters = parsePrices(FIXTURES.december);
  assert.equal(quarters.length, 96);
  assert.equal(quarters[0].start.toISOString(), '2026-12-07T23:00:00.000Z');
  assert.equal(quarters[0].end.toISOString(), '2026-12-07T23:15:00.000Z');
  assert.equal(quarters[0].gross, 0.31331);
  assert.ok(quarters.every((q) => marketDay(q.start) === '2026-12-08'));
  const hours = toHours(quarters);
  assert.equal(hours.length, 24);
  const nine = hours.find((h) => marketTime(h.start) === '09:00');
  assert.equal(nine.gross, 0.37327);
});

test('the hours average their quarters, an incomplete hour is left out', () => {
  const body = {
    unit: 'ct/kWh',
    interval: 15,
    data: [
      { date: '2026-12-08T10:00:00+01:00', value: 10 },
      { date: '2026-12-08T10:15:00+01:00', value: 20 },
      { date: '2026-12-08T10:30:00+01:00', value: 30 },
      { date: '2026-12-08T10:45:00+01:00', value: 40 },
      { date: '2026-12-08T11:00:00+01:00', value: 10 },
    ],
  };
  const hours = toHours(parsePrices(body));
  assert.equal(hours.length, 1);
  assert.equal(hours[0].gross, 0.25);
  // Hourly entries (interval 60) are hours already.
  const hourly = parsePrices({ ...body, interval: 60, data: [body.data[0], body.data[4]] });
  assert.equal(toHours(hourly).length, 2);
});

test('a malformed entry is skipped, not the whole day', () => {
  const quarters = parsePrices({
    unit: 'ct/kWh',
    interval: 15,
    data: [
      { date: '2026-12-08T10:00:00+01:00', value: 10 },
      { date: '2026-12-08T10:15:00', value: 10 }, // no offset: ambiguous
      { date: 'yesterday', value: 10 },
      { date: '2026-12-08T10:20:00+01:00', value: 10 }, // off the grid
      { date: '2026-12-08T10:30:00+01:00', value: null },
      { date: '2026-12-08T10:45:00+01:00', value: true },
      { date: '2026-12-08T11:00:00Z', value: '-1.5' },
      null,
    ],
  });
  assert.deepEqual(
    quarters.map((q) => [q.start.toISOString(), q.gross]),
    [
      ['2026-12-08T09:00:00.000Z', 0.1],
      ['2026-12-08T11:00:00.000Z', -0.015],
    ],
  );
});

test('an answer that is not a price list is a format error', () => {
  for (const body of [null, 'html', {}, { data: 'x' }]) {
    assert.throws(() => parsePrices(body), { name: 'SmartEnergyError', kind: 'format' });
  }
  assert.throws(() => parsePrices({ unit: 'ct/MWh', data: [] }), /unknown unit/);
  assert.throws(() => parsePrices({ interval: 7, data: [] }), /unknown interval/);
});

test('fetchPrices: one GET, and every failure named for the user', async () => {
  const calls = [];
  const ok = async (url, init) => {
    calls.push([url, init]);
    return Response.json(FIXTURES.december);
  };
  assert.equal((await fetchPrices({ fetch: ok })).length, 96);
  assert.equal(calls[0][0], API_URL);
  assert.equal(calls[0][1].headers.Accept, 'application/json');

  const reject = (err) => async () => {
    throw err;
  };
  await assert.rejects(
    fetchPrices({
      fetch: reject(new TypeError('fetch failed', { cause: { code: 'ECONNRESET' } })),
    }),
    { kind: 'network', message: 'smartENERGY unreachable (ECONNRESET)' },
  );
  const timeout = new DOMException('The operation was aborted due to timeout', 'TimeoutError');
  await assert.rejects(fetchPrices({ fetch: reject(timeout) }), {
    message: 'smartENERGY unreachable (timeout)',
  });
  await assert.rejects(
    fetchPrices({ fetch: async () => new Response('Bad Gateway', { status: 502 }) }),
    { kind: 'http', status: 502, message: 'smartENERGY answered HTTP 502' },
  );
  await assert.rejects(
    fetchPrices({ fetch: async () => new Response('<html>maintenance</html>') }),
    { kind: 'format', message: 'smartENERGY sent an unreadable answer' },
  );
});

test('a request that hangs is abandoned after the timeout', async () => {
  const hang = (url, init) =>
    new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(init.signal.reason));
    });
  // AbortSignal.timeout does not hold the event loop: keep it alive meanwhile,
  // or the runner may end the file before the abort fires (seen on Node 22).
  const keepAlive = setTimeout(() => {}, 5000);
  try {
    await assert.rejects(fetchPrices({ fetch: hang, timeoutMs: 20 }), {
      message: 'smartENERGY unreachable (timeout)',
    });
  } finally {
    clearTimeout(keepAlive);
  }
});
