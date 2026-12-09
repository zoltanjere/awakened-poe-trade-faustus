# Awakened PoE Trade Faustus

The `faustus` branch adds a Currency Exchange card and order calculator to Awakened PoE Trade. Read [the Faustus maintenance guide](docs/FAUSTUS.md) before changing the extension or bringing in upstream changes.

- Use `origin` for this fork and `upstream` for `SnosMe/awakened-poe-trade`. Keep `master` available for the upstream branch and make extension changes on branches based on `faustus`.
- Keep the Faustus integration small. Preserve the upstream overlay, price-check shortcuts, parser, and original trade results. Use the existing parsed stack quantity for the hovered stack and allow the user to enter a larger total.
- Treat direct Currency Exchange trades, converted equivalents, and poe.ninja reference values according to their respective sources. Keep the order target in the selected payout currency. Keep all order calculations advisory.
- Commit only source, intentional assets, documentation, and synthetic test data. Review the staged diff and commit metadata for credentials, private paths, screenshots, settings, clipboard captures, logs, and build artifacts. Use a GitHub `noreply` author and committer address.
- Run the rate tests and renderer and main builds before claiming a check passed. When changing the card or updater, test the packaged Windows app as described in the maintenance guide.
