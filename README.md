# smartENERGY for Gladys Assistant

A [Gladys Assistant](https://gladysassistant.com) integration for **smartCONTROL**, the
dynamic electricity tariff of **smartENERGY** (Austria): the price of the current hour, the
cheapest hours of the day, a chart of today and tomorrow, scene triggers to run appliances
when electricity is cheapest, and an energy contract that prices your meter's consumption.
Public price API: no account, no API key.

Tested against the live smartENERGY API, but developed without a smartENERGY contract:
feedback welcome.

## Features

- **One device, read-only**: current smartCONTROL price, next hour price, average, lowest
  and highest price of the day with the hour of the lowest and of the highest, rank of the
  current hour (1 = cheapest), and the raw EPEX Spot AT market price of the current hour.
  €/kWh.
- **The price smartENERGY bills, not only the spot price**: the API price (EPEX Spot AT with
  20 % VAT) plus the smartCONTROL handling fee (1.44 ct/kWh), with or without VAT, the
  surcharge editable (add your grid fees to see the full price).
- **Dashboard widget** "Electricity prices": tiles for now, next hour and today's average, a
  step chart of today and tomorrow with the minimum and maximum marked, the cheapest hours
  and the market price.
- **Scene triggers**: "Cheapest hours of the day begin" (the cheapest run of 1 to 6 or
  8 consecutive hours), "One of the cheapest hours begins" (each of the N cheapest hours) and
  "The price drops below a threshold" (0 to 50 ct/kWh, with the end of the cheap run).
- **Energy contract** (Gladys 5.3): a quarter-hour price calendar fed by the integration and
  a "smartENERGY smartCONTROL" contract template (price of each hour + handling fee +
  monthly base fee): Gladys computes the cost of your meter's consumption.
- Feature names, widget, messages and documentation in English, French, German and Spanish.

### smartENERGY or aWATTar?

Both suppliers price on the same EPEX Spot Austria market, hour by hour, and
[gladys-awattar](https://github.com/guim31/gladys-awattar) has the same device, widget and
triggers. The difference is the tariff:

- **aWATTar HOURLY**: market price + 1.5 ct/kWh net, then 20 % VAT; computed from the raw
  market data aWATTar publishes (EUR/MWh, VAT excluded).
- **smartENERGY smartCONTROL**: market price + 1.20 ct/kWh net handling fee, then 20 % VAT;
  read from smartENERGY's own price API, which **already includes the VAT but not the
  handling fee** (checked on 8 December 2026: API 37.327 ct = EPEX AT 31.106 ct × 1.2;
  smartENERGY's website 38.77 ct = 37.327 + 1.44). The integration adds the fee by default.

Install the one of your supplier. The raw day-ahead price of many zones is in
[EPEX Spot](https://github.com/gboulvin/Gladys-EPEX-Spot) and
[ENTSO-E](https://github.com/LM1LC3N7/gladys-entsoe).

## Requirements

- Gladys Assistant **5.3.0** or later.
- Internet access from Gladys to `apis.smartenergy.at`.

## Installation

In Gladys: **Integrations → Install from GitHub**, enter
`https://github.com/guim31/gladys-smartenergy`. Then add the smartENERGY device from the
**Discovery** tab, the "Electricity prices" widget on a dashboard, and, if you want the
costs, a "smartENERGY smartCONTROL" contract on your electricity meter.

The user documentation, in four languages, is in [`docs/`](docs/en.md).

## How it works

The container reads `GET https://apis.smartenergy.at/market/v1/price` (public, no
parameter: today, and tomorrow once published, by quarter hour, ct/kWh with VAT): one
request an hour, every 15 minutes from 13:00 until tomorrow's prices are out, with back-off
after a failure; the last known prices stay in use meanwhile. smartENERGY documents no
quota: the integration makes about 24 requests a day, 60 at worst. The answers are merged,
so yesterday's hours stay known after midnight. A timer in the container refreshes the
states every minute (the core's `onPoll` is only a fallback, Gladys#3198), publishes only
what changed (plus a 6-hour heartbeat), feeds the energy calendar with what is new, and
fires the scene triggers when an hour begins. A day is a calendar day of Vienna, whatever
the timezone of Gladys.

Price of an hour: `API price + surcharge`, divided by 1.2 when VAT is excluded. The quarter
hours of an hour carry the same price today (smartCONTROL bills by the hour); should they
differ, the device and the triggers use their average, the calendar keeps each quarter.

## Limitations

- The monthly base fee, grid fees and levies are not in the device prices (the base fee is
  in the contract template).
- The API serves today and tomorrow only: hours missed while the integration was stopped
  cannot be read again (the contract prices them at its fallback price).
- No login: no consumption from smartENERGY, no personal prices.
- The triggers consider the current day only: a cheapest run never spans midnight.
- Read-only: the integration controls nothing.
- The contract costs have not been checked against a real bill.

## Development

Node.js 22+, ESM, no build step. The only runtime dependency is
[`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js).

```bash
npm install
npm test              # node --test, against the SDK's fake Gladys and a fake API
npm run lint
npm run format:check
npx github:GladysAssistant/integration-store .   # store validator
```

```
index.js              SDK wiring (src/app.js registers the handlers)
src/app.js            refresh cycle, states, calendar, scene events, action, widget, lifecycle
src/smartenergy.js    client of the public price API
src/config.js         configuration, handling fee, price formula
src/market.js         known prices (merged answers) and refresh policy
src/calendar.js       the energy calendar the contract template reads
src/prices.js         pure computations (current, rank, cheapest window...)
src/device.js         the device and its states
src/triggers.js       scene events of an hour that begins
src/widget.js         the "Electricity prices" widget
src/ledger.js         hours whose scene events are out, kept in /data
src/time.js           the Vienna market clock
src/i18n.js           every user-facing text, four languages
test/fixtures/        a real API answer (8 December 2026) and 24-26 October 2026 in its format
```

To run it outside Gladys:

```bash
GLADYS_HOST_API_URL="http://localhost:1443" \
GLADYS_INTEGRATION_TOKEN="<token>" \
GLADYS_INTEGRATION_SELECTOR="smartenergy" \
SMARTENERGY_DATA_DIR=./data \
npm start
```

Releases are made by the **Release** workflow (Actions → Release); never edit the versions
by hand. A hand-pushed `vX.Y.Z` tag also builds the image and the GitHub Release, but then
`version` in `package.json` and in the manifest (with the `docker_image` tag) must be bumped
and committed before tagging. See [`CLAUDE.md`](CLAUDE.md) for the project rules.

## Credits

- [smartENERGY](https://www.smartenergy.at) for its public price API and the published
  smartCONTROL tariff.
- The smartENERGY source of [ha_epex_spot](https://github.com/mampfes/ha_epex_spot) by
  mampfes (MIT), the Home Assistant integration: the API and its fields. No code is copied
  from it.
- [gladys-awattar](https://github.com/guim31/gladys-awattar) and
  [gladys-green-planet-energy](https://github.com/guim31/gladys-green-planet-energy): the
  device, widget, triggers, refresh policy and energy calendar this integration takes up.
- Cover: the official smartENERGY logo, from [smartenergy.at](https://www.smartenergy.at),
  on the brand color.

## Disclaimer

This project is not affiliated with, endorsed or sponsored by smartENERGY. "smartENERGY" and "smartCONTROL" are trademarks of their owners. The prices are
informational: check your contract.

## License

[Apache-2.0](LICENSE)
