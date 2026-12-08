// -----------------------------------------------------------------------------
// Integration configuration.
//
// Filled in by the user in Gladys, from the `config_schema` of
// `gladys-assistant-integration.json`. This module provides the defaults and
// normalizes the received object, so the rest of the code never deals with
// `undefined`, with booleans sent as strings or with "1,44" typed with a comma.
// -----------------------------------------------------------------------------

/** The languages every text carries, in this order. */
export const LANGUAGES = ['en', 'fr', 'de', 'es'];

// The smartCONTROL tariff (smartenergy.at/smartcontrol, checked on
// 08/12/2026): energy price = EPEX Spot AT + handling fee
// (Abwicklungsgebühr) 1.20 ct/kWh net, 1.44 ct/kWh with VAT, plus 20 % VAT
// on the whole. The API already includes the VAT, not the fee
// (src/smartenergy.js). Grid fees and the monthly base fee are not included.
export const VAT_PERCENT = 20;
export const HANDLING_FEE_CT = 1.44;

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest (test/manifest.test.js checks it). An empty
// surcharge means smartCONTROL's handling fee.
export const DEFAULT_CONFIG = {
  // Language of the feature names and of the texts the container writes
  // (a device integration is not told the user's language).
  language: 'fr',
  include_vat: true,
  surcharge: '',
};

const asBoolean = (value, fallback) => {
  if (value === true || value === 'true') {
    return true;
  }
  if (value === false || value === 'false') {
    return false;
  }
  return fallback;
};

/**
 * A decimal typed by the user ("1,44", " 2.0 "), within bounds; `fallback`
 * when empty or unreadable.
 * @param {unknown} value
 * @param {number} fallback
 * @param {{ min: number, max: number }} bounds
 */
export function parseDecimal(value, fallback, { min, max }) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= min && value <= max ? value : fallback;
  }
  const text = String(value ?? '')
    .trim()
    .replace(',', '.');
  if (text === '' || !/^-?\d+(\.\d+)?$/.test(text)) {
    return fallback;
  }
  const number = Number(text);
  return number >= min && number <= max ? number : fallback;
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} [raw] config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    language: LANGUAGES.includes(raw.language) ? raw.language : DEFAULT_CONFIG.language,
    include_vat: asBoolean(raw.include_vat, DEFAULT_CONFIG.include_vat),
    // ct/kWh, VAT included: smartENERGY's handling fee, and whatever per-kWh
    // cost the user wants in the final price (grid fees, taxes).
    surcharge: parseDecimal(raw.surcharge, HANDLING_FEE_CT, { min: -100, max: 100 }),
  };
}

/**
 * The smartCONTROL price of a slot, in EUR/kWh:
 *   (API price + surcharge), divided by 1.2 when VAT is excluded.
 * @param {number} gross EUR/kWh, the API price (EPEX Spot AT, VAT included)
 * @param {ReturnType<typeof normalizeConfig>} config
 */
export function tariffPrice(gross, config) {
  const withVat = gross + config.surcharge / 100;
  return config.include_vat ? withVat : withVat / (1 + VAT_PERCENT / 100);
}

/**
 * The EPEX Spot AT market price, VAT excluded, in EUR/kWh.
 * @param {number} gross EUR/kWh, VAT included
 */
export function marketPrice(gross) {
  return gross / (1 + VAT_PERCENT / 100);
}
