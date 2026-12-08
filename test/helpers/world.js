// -----------------------------------------------------------------------------
// A complete test world: the SDK's fake Gladys, a fake smartENERGY API serving
// the fixtures, a settable clock and a temporary /data, with the integration
// wired on top through createApp — the very wiring index.js uses.
// -----------------------------------------------------------------------------

import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createApp } from '../../src/app.js';
import { CALENDAR_KEY } from '../../src/calendar.js';
import { addDays, dayStart, marketDay } from '../../src/time.js';

// The integration logs its lifecycle; keep the test output readable
// (LOG_LEVEL is read on every log call). LOG_LEVEL=debug npm test shows them.
process.env.LOG_LEVEL ??= 'silent';

const fixture = (name) =>
  JSON.parse(readFileSync(new URL(`../fixtures/smartenergy/${name}`, import.meta.url), 'utf8'));

export const TODAY = '2026-10-24';
// The day the clocks go back: 25 hours.
export const TOMORROW = '2026-10-25';

export const FIXTURES = {
  // The real EPEX Spot AT prices of 24 to 26 October 2026 (read from the
  // aWATTar API, which serves the same market), with 20 % VAT, in the format
  // of the smartENERGY API: what it answered those days. 25 October has 25
  // hours (the clocks go back).
  october: fixture('at-2026-10-24-to-26.json'),
  // A real answer of apis.smartenergy.at, 8 December 2026 at 09:55 (today
  // only: tomorrow was not published yet).
  december: fixture('at-2026-12-08.json'),
};

/** 24 October 2026, 10:30 in Vienna (CEST, UTC+2). */
export const DAY_TIME = '2026-10-24T08:30:00Z';

/** 00:00 of 26 October in Vienna (CET): the end of "tomorrow" on the 24th. */
export const FIXTURES_END = Date.parse('2026-10-25T23:00:00Z');

/**
 * A fake smartENERGY API serving the fixtures, like the real one: the
 * quarter hours of today and tomorrow (market days of the clock `now`), none
 * from `publishedUntil` (ms) on ("not published yet"). `down` makes every
 * request fail like an unreachable host; `failure` answers `{ status, body }`
 * instead; `body` replaces the whole answer.
 * @param {() => number} now
 */
export function createFakeApi(now = () => Date.now()) {
  const api = {
    publishedUntil: Infinity,
    down: false,
    failure: null,
    body: null,
    source: FIXTURES.october,
    requests: [],
    async fetch(url, init) {
      api.requests.push({ url: String(url), init });
      if (api.down) {
        throw new TypeError('fetch failed', { cause: { code: 'ENOTFOUND' } });
      }
      if (api.failure) {
        return new Response(api.failure.body, { status: api.failure.status });
      }
      if (api.body) {
        return Response.json(api.body);
      }
      const today = marketDay(new Date(now()));
      const from = dayStart(today).getTime();
      const to = Math.min(dayStart(addDays(today, 2)).getTime(), api.publishedUntil);
      const data = api.source.data.filter((entry) => {
        const start = Date.parse(entry.date);
        return start >= from && start < to;
      });
      return Response.json({ ...api.source, data });
    },
    count() {
      return api.requests.length;
    },
  };
  return api;
}

/** A clock the test moves by hand. */
export function createClock(iso = DAY_TIME) {
  let current = new Date(iso).getTime();
  return {
    now: () => current,
    set(next) {
      current = new Date(next).getTime();
    },
    advance(ms) {
      current += ms;
    },
  };
}

/**
 * @param {object} [options]
 * @param {object} [options.config] raw integration config
 * @param {boolean} [options.created] the user already added the device
 * @param {number} [options.publishedUntil] see createFakeApi
 * @param {string} [options.at] the clock, ISO
 * @param {boolean} [options.connect]
 * @param {string} [options.dataDir]
 */
export async function createWorld({
  config = {},
  created = true,
  publishedUntil = Infinity,
  at = DAY_TIME,
  connect = true,
  dataDir = mkdtempSync(join(tmpdir(), 'gladys-smartenergy-')),
} = {}) {
  const clock = createClock(at);
  const api = createFakeApi(clock.now);
  api.publishedUntil = publishedUntil;
  const gladys = createGladys(config);
  const app = createApp(gladys, { fetch: api.fetch, now: clock.now, timers: false, dataDir });
  const world = { gladys, api, clock, app, dataDir };
  if (created) {
    // The device as the user added it, before the integration connects.
    const { buildDevice } = await import('../../src/device.js');
    const { normalizeConfig } = await import('../../src/config.js');
    gladys.fake.devices = [buildDevice(gladys, normalizeConfig(config))];
  }
  if (connect) {
    await gladys.connect();
  }
  return world;
}

/** The fake Gladys, with the calendar the manifest declares. */
export function createGladys(config = {}) {
  return createFakeGladys({ config, energyCalendars: { [CALENDAR_KEY]: [] } });
}

/** External id of a feature of the smartENERGY device. */
export const featureId = (gladys, key) => gladys.externalIds('prices', 'smartcontrol').feature(key);

/** The last state of a feature: a number, or the text of a text feature. */
export function last(gladys, key) {
  const id = featureId(gladys, key);
  const states = gladys.fake.states.filter((s) => s.device_feature_external_id === id);
  const state = states.at(-1);
  return state === undefined ? undefined : (state.text ?? state.state);
}
