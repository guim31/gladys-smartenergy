import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONFIG,
  marketPrice,
  normalizeConfig,
  parseDecimal,
  tariffPrice,
} from '../src/config.js';

test('defaults: French names, VAT included, the smartCONTROL handling fee', () => {
  assert.deepEqual(normalizeConfig(), { language: 'fr', include_vat: true, surcharge: 1.44 });
  assert.equal(DEFAULT_CONFIG.surcharge, '', 'empty means "the handling fee"');
});

test('values sent as strings, typed with a comma, or unreadable', () => {
  const config = normalizeConfig({
    language: 'xx',
    include_vat: 'false',
    surcharge: ' 12,34 ',
  });
  assert.equal(config.include_vat, false);
  assert.equal(config.language, 'fr');
  assert.equal(config.surcharge, 12.34);
  assert.equal(normalizeConfig({ surcharge: 'abc' }).surcharge, 1.44);
  assert.equal(normalizeConfig({ surcharge: '0' }).surcharge, 0);
  assert.equal(parseDecimal('', 7, { min: 0, max: 100 }), 7);
  assert.equal(parseDecimal('-2.5', 0, { min: -100, max: 100 }), -2.5);
  assert.equal(parseDecimal('1e3', 7, { min: 0, max: 100 }), 7);
  assert.equal(parseDecimal('500', 7, { min: 0, max: 100 }), 7);
  assert.equal(parseDecimal(4, 7, { min: 0, max: 100 }), 4);
});

test("smartENERGY's own figures of 8 December 2026, 09:00", () => {
  // API 37.327 ct (EPEX AT 31.106 ct + 20 % VAT); the smartCONTROL page
  // showed 38.77 ct: 37.327 + 1.44 handling fee.
  const ct = (value) => Math.round(value * 1e6) / 1e4;
  assert.equal(ct(tariffPrice(0.37327, normalizeConfig())), 38.767);
  // Without VAT: (37.327 + 1.44) / 1.2 = 32.306 ct (31.106 + 1.20).
  assert.equal(ct(tariffPrice(0.37327, normalizeConfig({ include_vat: false }))), 32.3058);
  assert.equal(ct(marketPrice(0.37327)), 31.1058);
  // A negative market price stays negative, the fee is added.
  assert.equal(ct(tariffPrice(-0.06, normalizeConfig({ surcharge: '0' }))), -6);
  assert.equal(ct(tariffPrice(-0.06, normalizeConfig())), -4.56);
});
