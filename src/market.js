// -----------------------------------------------------------------------------
// The prices the integration knows, and when to ask smartENERGY again.
//
// The API takes no range: each answer holds today, and tomorrow once
// published. The answers are merged, so the hours of yesterday (the hour
// before midnight tells whether 00:00 crosses a threshold) stay known after
// midnight; anything older than yesterday is dropped. The refresh policy:
//   - once an hour (24 requests a day);
//   - every 15 minutes from 13:00 while tomorrow's prices are missing:
//     the day-ahead auction closes at noon, and the scenes and the widget
//     want tomorrow's prices soon after it (a few more requests, about 60
//     a day at worst);
//   - every 15 minutes too while today's prices are missing;
//   - after a failure, again after 5, 10, 20, 40 then 60 minutes.
// The data of the last successful refresh stays in use while a refresh
// fails: prices are known a day ahead, an hour without the API changes
// nothing for the current price.
// -----------------------------------------------------------------------------

import { marketPrice, tariffPrice } from './config.js';
import { rankOf, slotAfter, slotAt, slotsOfDay, summarize } from './prices.js';
import { fetchPrices, toHours } from './smartenergy.js';
import { addDays, dayStart, marketDay, marketHour } from './time.js';

const MINUTE = 60 * 1000;
export const REFRESH_MS = 60 * MINUTE;
export const TOMORROW_RETRY_MS = 15 * MINUTE;
export const TOMORROW_FROM_HOUR = 13;
const FAILURE_BACKOFF_MS = [5, 10, 20, 40, 60].map((minutes) => minutes * MINUTE);

/**
 * @param {object} [options]
 * @param {typeof fetch} [options.fetch]
 * @param {() => number} [options.now]
 */
export function createMarket({ fetch = globalThis.fetch, now = () => Date.now() } = {}) {
  // The quarter hours `{ start, end, gross }` as published, and the hours
  // smartCONTROL bills, derived from them.
  let quarters = [];
  let hours = [];
  let lastSuccessAt = null;
  let lastAttemptAt = null;
  let failures = 0;

  /** Whether a refresh is due at `at`, and why (for the debug log). */
  function dueReason(at) {
    if (lastAttemptAt !== null && failures > 0) {
      const wait = FAILURE_BACKOFF_MS[Math.min(failures, FAILURE_BACKOFF_MS.length) - 1];
      return at - lastAttemptAt >= wait ? 'retry after a failure' : null;
    }
    if (lastSuccessAt === null) {
      return 'first refresh';
    }
    if (at - lastSuccessAt >= REFRESH_MS) {
      return 'hourly refresh';
    }
    const today = marketDay(new Date(at));
    // Tomorrow's prices published after midnight (a late auction, an API
    // down in the evening): the new day must not wait an hour for them.
    if (slotsOfDay(hours, today).length === 0 && at - lastAttemptAt >= TOMORROW_RETRY_MS) {
      return "waiting for today's prices";
    }
    if (
      slotsOfDay(hours, addDays(today)).length === 0 &&
      marketHour(new Date(at)) >= TOMORROW_FROM_HOUR &&
      at - lastAttemptAt >= TOMORROW_RETRY_MS
    ) {
      return "waiting for tomorrow's prices";
    }
    return null;
  }

  return {
    get lastSuccessAt() {
      return lastSuccessAt;
    },
    get failing() {
      return failures > 0;
    },
    /** Failed refreshes in a row. */
    get failures() {
      return failures;
    },
    /** The quarter hours known, VAT included (the energy calendar). */
    get quarters() {
      return quarters;
    },

    /**
     * Whether the prices were read successfully within `ms`: a scene looping
     * on the refresh action must not hammer the API.
     * @param {number} ms
     */
    freshFor(ms) {
      return failures === 0 && lastSuccessAt !== null && now() - lastSuccessAt < ms;
    },

    /** @returns {string | null} why a refresh is due now, or null */
    dueReason() {
      return dueReason(now());
    },

    /**
     * Read the prices of today and tomorrow.
     * @throws {import('./smartenergy.js').SmartEnergyError} data kept as it was
     */
    async refresh() {
      const at = now();
      lastAttemptAt = at;
      try {
        const received = await fetchPrices({ fetch });
        const since = dayStart(addDays(marketDay(new Date(at)), -1)).getTime();
        const merged = new Map();
        for (const slot of [...quarters, ...received]) {
          if (slot.start.getTime() >= since) {
            merged.set(slot.start.getTime(), slot);
          }
        }
        const nextQuarters = [...merged.values()].sort((a, b) => a.start - b.start);
        const nextHours = toHours(nextQuarters);
        const changed = fingerprint(nextHours) !== fingerprint(hours);
        quarters = nextQuarters;
        hours = nextHours;
        lastSuccessAt = at;
        failures = 0;
        return { changed, received: received.length };
      } catch (err) {
        failures += 1;
        throw err;
      }
    },

    /**
     * Everything the device, the widget and the triggers show, at `at`,
     * priced with the tariff of the configuration.
     * @param {ReturnType<import('./config.js').normalizeConfig>} config
     * @param {Date} [at]
     */
    snapshot(config, at = new Date(now())) {
      const slots = hours.map((slot) => ({
        ...slot,
        price: tariffPrice(slot.gross, config),
        market: marketPrice(slot.gross),
      }));
      const today = marketDay(at);
      const todaySlots = slotsOfDay(slots, today);
      const current = slotAt(slots, at);
      return {
        at,
        today,
        current,
        next: current ? slotAfter(slots, current) : null,
        rank: current && todaySlots.includes(current) ? rankOf(todaySlots, current) : null,
        todaySlots,
        todaySummary: summarize(todaySlots),
        tomorrowSlots: slotsOfDay(slots, addDays(today)),
        // Every known hour, the one before midnight included.
        slots,
      };
    },
  };
}

function fingerprint(slots) {
  return JSON.stringify(slots.map((slot) => [slot.start.getTime(), slot.gross]));
}
