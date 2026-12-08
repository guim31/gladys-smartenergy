// -----------------------------------------------------------------------------
// smartENERGY public market price API (no account, no key).
//
//   GET https://apis.smartenergy.at/market/v1/price
//
// No parameter: the answer holds today's prices, and tomorrow's once
// published (in the afternoon), quarter hour by quarter hour, in ct/kWh:
//
//   { "tariff": "EPEXSPOTAT", "unit": "ct/kWh", "interval": 15,
//     "data": [ { "date": "2026-12-08T00:00:00+01:00", "value": 31.331 }, ... ] }
//
// What the value is (checked on 08/12/2026 against the aWATTar API and the
// smartCONTROL page): the EPEX Spot AT day-ahead price **with 20 % Austrian
// VAT**, without smartENERGY's handling fee (Abwicklungsgebühr, 1.44 ct/kWh
// VAT included). 09:00 that day: EPEX AT 31.106 ct net, API 37.327 ct
// (= 31.106 x 1.2), smartENERGY's "current hourly price" 38.77 ct
// (= 37.327 + 1.44). The quarter hours of an hour carry the same value:
// smartCONTROL bills by the hour.
//
// smartENERGY documents no quota; this integration asks about once an hour
// (src/market.js).
// -----------------------------------------------------------------------------

export const API_URL = 'https://apis.smartenergy.at/market/v1/price';

const USER_AGENT = 'gladys-smartenergy (+https://github.com/guim31/gladys-smartenergy)';
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

/** A failed request, with what the user can be told about it. */
export class SmartEnergyError extends Error {
  /**
   * @param {string} message
   * @param {{ kind: 'network' | 'http' | 'format', status?: number }} details
   */
  constructor(message, { kind, status }) {
    super(message);
    this.name = 'SmartEnergyError';
    this.kind = kind;
    this.status = status;
  }
}

/**
 * Read the published prices.
 * @param {object} [options]
 * @param {typeof fetch} [options.fetch]
 * @param {number} [options.timeoutMs]
 * @returns {Promise<Array<{ start: Date, end: Date, gross: number }>>} slots
 *   sorted by start (quarter hours), `gross` in EUR/kWh, VAT included
 */
export async function fetchPrices({ fetch = globalThis.fetch, timeoutMs = 15000 } = {}) {
  let response;
  try {
    response = await fetch(API_URL, {
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const reason = err?.name === 'TimeoutError' ? 'timeout' : (err?.cause?.code ?? err?.message);
    throw new SmartEnergyError(`smartENERGY unreachable (${reason})`, { kind: 'network' });
  }
  if (!response.ok) {
    throw new SmartEnergyError(`smartENERGY answered HTTP ${response.status}`, {
      kind: 'http',
      status: response.status,
    });
  }
  let body;
  try {
    body = await response.json();
  } catch {
    throw new SmartEnergyError('smartENERGY sent an unreadable answer', { kind: 'format' });
  }
  return parsePrices(body);
}

/**
 * Turn an answer into price slots. Unreadable entries are skipped one by one:
 * a single malformed quarter hour must not hide the other 95.
 * @param {unknown} body
 */
export function parsePrices(body) {
  if (!body || typeof body !== 'object' || !Array.isArray(body.data)) {
    throw new SmartEnergyError('smartENERGY sent an unexpected answer', { kind: 'format' });
  }
  const perKwh = unitDivisor(body.unit);
  if (perKwh === null) {
    throw new SmartEnergyError(`smartENERGY sent an unknown unit (${String(body.unit)})`, {
      kind: 'format',
    });
  }
  const minutes = Number(body.interval ?? 15);
  if (![15, 30, 60].includes(minutes)) {
    throw new SmartEnergyError(`smartENERGY sent an unknown interval (${String(body.interval)})`, {
      kind: 'format',
    });
  }
  const length = minutes * MINUTE;
  const slots = new Map();
  for (const entry of body.data) {
    const start = parseDate(entry?.date);
    const value = toNumber(entry?.value);
    if (start === null || value === null || start % length !== 0) {
      continue;
    }
    slots.set(start, {
      start: new Date(start),
      end: new Date(start + length),
      gross: Math.round((value / perKwh) * 1e7) / 1e7,
    });
  }
  return [...slots.values()].sort((a, b) => a.start - b.start);
}

/**
 * The hourly slots smartCONTROL bills: the average of the quarter hours of
 * each hour (today they are equal). An hour missing a quarter is left out.
 * @param {Array<{ start: Date, end: Date, gross: number }>} quarters
 */
export function toHours(quarters) {
  const hours = new Map();
  for (const slot of quarters) {
    const start = slot.start.getTime();
    const hour = start - (start % HOUR);
    const bucket = hours.get(hour) ?? { sum: 0, covered: 0 };
    bucket.sum += slot.gross * (slot.end - slot.start);
    bucket.covered += slot.end - slot.start;
    hours.set(hour, bucket);
  }
  return [...hours.entries()]
    .filter(([, { covered }]) => covered === HOUR)
    .sort(([a], [b]) => a - b)
    .map(([hour, { sum }]) => ({
      start: new Date(hour),
      end: new Date(hour + HOUR),
      gross: Math.round((sum / HOUR) * 1e7) / 1e7,
    }));
}

/** ct/kWh (the unit the API sends) or EUR/kWh, to EUR/kWh. */
function unitDivisor(unit) {
  const normalized = String(unit ?? 'ct/kWh')
    .toLowerCase()
    .replace(/\s/g, '');
  if (normalized === 'ct/kwh') {
    return 100;
  }
  if (normalized === 'eur/kwh') {
    return 1;
  }
  if (normalized === 'eur/mwh') {
    return 1000;
  }
  return null;
}

/**
 * An ISO date with its offset, to ms; null when unreadable. A date without
 * an offset would be read in the container's timezone: refused.
 */
function parseDate(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/.test(value)
  ) {
    return null;
  }
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/** @param {unknown} value */
function toNumber(value) {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}
