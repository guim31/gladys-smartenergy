# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.0.0] - 2026-12-08

### Added

- The smartCONTROL prices of smartENERGY (Austria), from the public smartENERGY API (no
  account, no key): one read-only device with the current price, the next hour price, the
  average, lowest and highest price of the day with their hours, the rank of the current
  hour and the raw EPEX Spot AT market price.
- The price smartENERGY bills, not only the spot price: the API price (VAT included) plus
  the smartCONTROL handling fee, with or without VAT, the surcharge editable.
- The "Electricity prices" dashboard widget: now, next hour, today's average, the chart of
  today and tomorrow, the cheapest hours.
- Scene triggers: "Cheapest hours of the day begin", "One of the cheapest hours begins" and
  "The price drops below a threshold".
- An energy contract template, "smartENERGY smartCONTROL", fed with the price of every
  quarter hour: Gladys computes the cost of your meter's consumption.
- A "Refresh the prices now" action, and texts in English, French, German and Spanish.
  Requires Gladys 5.3.0 or later.

[Unreleased]: https://github.com/guim31/gladys-smartenergy/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/guim31/gladys-smartenergy/releases/tag/v1.0.0
