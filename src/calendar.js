// -----------------------------------------------------------------------------
// The energy calendar (manifest `energy_contracts`, Gladys 5.2+).
//
// The manifest declares a price calendar, `smartenergy-smartcontrol`
// (15 minutes, EUR, Europe/Vienna), and a contract template that reads it:
// the user creates a "smartCONTROL" contract on their electricity meter in
// Gladys, and the core prices every half hour of consumption with the two
// quarter-hour prices published here (core spec, quarter evaluation), plus
// the handling fee and the monthly base fee of the template. The integration
// only feeds the calendar; the core computes and shows the costs.
//
// The calendar holds the API price as published, EPEX Spot AT with 20 % VAT,
// in €/kWh: the configuration of the device (surcharge, VAT) does not change
// it, the template adds the handling fee itself. Every known price
// (yesterday to tomorrow) is sent once, then again when it changes;
// everything again after a reconnection (the core upserts: an unchanged
// entry changes nothing).
// -----------------------------------------------------------------------------

export const CALENDAR_KEY = 'smartenergy-smartcontrol';
export const TEMPLATE_KEY = 'smartenergy-smartcontrol';

// The core accepts up to 2,000 entries per call; three days are 300 quarters at most.
const MAX_ENTRIES = 2000;
// What the memory keeps (the core purges by itself).
const KEEP_MS = 4 * 24 * 60 * 60 * 1000;

/**
 * @param {object} gladys GladysIntegration instance
 */
export function createCalendarFeed(gladys) {
  /** start (ms) → price sent */
  let sent = new Map();

  return {
    /** Forget what was sent: everything goes again (after a reconnection). */
    reset() {
      sent = new Map();
    },

    /**
     * Send the slots the core does not have yet.
     * @param {Array<{ start: Date, gross: number }>} slots
     * @param {number} now ms
     * @returns {Promise<number>} entries sent
     * @throws when the core refuses them (they are sent again next time)
     */
    async publish(slots, now) {
      for (const start of sent.keys()) {
        if (start < now - KEEP_MS) {
          sent.delete(start);
        }
      }
      const fresh = slots.filter((slot) => sent.get(slot.start.getTime()) !== slot.gross);
      for (let first = 0; first < fresh.length; first += MAX_ENTRIES) {
        const batch = fresh.slice(first, first + MAX_ENTRIES);
        await gladys.publishEnergyCalendar(
          CALENDAR_KEY,
          batch.map((slot) => ({
            starts_at: slot.start.toISOString(),
            price: slot.gross,
            currency: 'EUR',
          })),
        );
        for (const slot of batch) {
          sent.set(slot.start.getTime(), slot.gross);
        }
      }
      return fresh.length;
    },
  };
}
