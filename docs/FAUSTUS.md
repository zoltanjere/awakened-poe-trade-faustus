# Faustus maintenance guide

Awakened PoE Trade Faustus is a fork of [SnosMe/awakened-poe-trade](https://github.com/SnosMe/awakened-poe-trade). The initial extension baseline is upstream commit `038ff623408d164779df060ea067bf66323ef439`, with desktop version `3.30.103`. The current extension is on `faustus`. The upstream license and attribution are in [LICENSE](../LICENSE).

## What Faustus adds

- The existing item check shows a collapsible **Faustus Currency Exchange** card above the ordinary Awakened price check for recognized exchangeable items. The **Faustus** overlay-menu button opens a manual search using the same card. Either entry point can refresh quotes.
- The recommendation banner cycles through **Full**, **Price + premium**, **Price only**, and **Recommendation only**. **Market details** cycles through **Complete ledger**, **Chaos comparison**, **Stack gain**, and **Quick glance**. Each four-dot control highlights the current view in yellow and shows its name on hover. **Market details** and **Suggested Faustus order** collapse independently. These preferences are stored in the local profile's `apt-data/faustus-view.json`.
- **Suggested Faustus order** mirrors the in-game layout with **I Want** on the left and **I Have** on the right, above the stock and target rate fields. The Items per Divine help is beside the payout dropdown. The three boxes share a price and orb size, with a larger amount in **Price only**.
- The checked-stack estimate appears above 0.1 Divine. It uses the higher payout from eligible completed Faustus routes and uses the quantity read from the checked item. **Full** and **Price only** show it in the banner, and the other views show it in the **Market details** header. Changing **Items available** updates the suggested order.
- The sell recommendation, rounded poe.ninja item price, and relative price difference appear above two left-aligned columns. The columns show direct Chaos and Divine routes, converted equivalents, trade volume, and snapshot times. The checked-stack estimates use the copied stack count and the original rates. The footer shows available item quotes from poe.ninja, Wealthy Exile, and GGG Exchange as references.
- **Suggested Faustus order** uses editable stock and target rate fields. A copied stack supplies the initial quantity, and manual search leaves it blank. Each payout uses its own target units. Cheap items display an inverted rate, such as 40 items per Divine. The user can overwrite the stock to include several stacks and enter the calculated **I Have** and **I Want** values manually. The box shows leftover stock and the Chaos equivalent of a Divine target.
- The footer converts a user-entered amount of Chaos to Divines. This calculator is independent of the order inputs.
- The desktop app uses a teal F icon, the name **Awakened PoE Trade Faustus**, and its own settings directory. On Windows the default is under `%APPDATA%\Awakened PoE Trade Faustus`. The original client and this fork can share default keybinds, so use one at a time or assign separate bindings.

## Code map

- [FaustusPanel.vue](../renderer/src/web/price-check/FaustusPanel.vue) renders the quotes, stack estimates, order inputs, and conversion. [FaustusOrbAmount.vue](../renderer/src/web/price-check/FaustusOrbAmount.vue) formats inline orb values.
- [faustus-rates.ts](../renderer/src/web/price-check/faustus-rates.ts) validates direct rates, formats prices, compares payouts, and calculates whole-number orders. [faustus-rates.test.mjs](../renderer/src/web/price-check/faustus-rates.test.mjs) covers rate direction, invalid data, freshness, and rounding.
- [useFaustus.ts](../renderer/src/web/price-check/useFaustus.ts) holds per-league state and refreshes the feed. Its local endpoint is handled by [proxy.ts](../main/src/proxy.ts).
- [useFaustusReferences.ts](../renderer/src/web/price-check/useFaustusReferences.ts) caches Wealthy Exile and GGG Exchange quotes by league. [faustus-references.ts](../renderer/src/web/price-check/faustus-references.ts) reads the Wealthy Exile page. [GggExchange.ts](../main/src/GggExchange.ts) fetches public GGG snapshots and the RePoE item-name catalog. [ggg-exchange-rates.ts](../main/src/ggg-exchange-rates.ts) prices exact item and league matches from completed trade volumes. A missing quote leaves the footer link available, and reference prices never feed the recommendation.
- [PriceCheckWindow.vue](../renderer/src/web/price-check/PriceCheckWindow.vue) mounts the card and supplies the existing parser result. [WidgetMenu.vue](../renderer/src/web/overlay/WidgetMenu.vue) opens manual search. [Prices.ts](../renderer/src/web/background/Prices.ts) supplies the optional poe.ninja reference.
- [branding.ts](../main/src/branding.ts), [AppTray.ts](../main/src/AppTray.ts), [main.ts](../main/src/main.ts), and [electron-builder.yml](../main/electron-builder.yml) define desktop identity and packaging. [AppUpdater.ts](../main/src/AppUpdater.ts) handles the disabled updater state in this fork.

## Pricing and input behavior

- [GGG Exchange](https://www.pathofexile.com/developer/docs/reference#currencyexchange) uses the newest published completed hour, with a fallback of one hour. It divides Chaos traded by item count when a direct pair exists. A Divine-only pair is converted to Chaos using the same snapshot's Divine-to-Chaos volumes. Hover the quote to see the hour and whether it was converted. Click it to open the official snapshot. RePoE supplies display names for GGG's item IDs.

- The local proxy forwards the requested league and the PoE 1 game identifier to the [poe.watch exchange endpoint](https://docs.poe.watch/) without account credentials. Faustus uses completed hourly trades. An active, expanded card checks about every five minutes and retains its previous exchange snapshot when the request fails. **Refresh prices** retries the exchange and reference feeds. **Start Faustus.cmd** checks for app code updates.
- A comparison uses three distinct markets for item-to-Chaos, item-to-Divines, and Divine-to-Chaos. The normalized Divine payout equals the direct Divine rate multiplied by Chaos per Divine. A recommendation needs sufficient confidence, item snapshots up to six hours old, and a conversion snapshot up to three hours old, measured from the end of each snapshot hour. If the hours differ, the card labels the comparison an estimate. A difference within 1% displays as roughly equal.
- A checked-stack estimate multiplies each per-item rate by the quantity copied by the game. It can contain fractional orbs. The initial order uses the largest whole-orb payout the entered stock can cover. For 124 items at 40 items per Divine, Faustus suggests 120 items for 3 Divines with 4 left. Stepping up to 4 Divines shows 160 items and a shortfall of 36. **Set stock to …** fills the minimum when the initial order requires more stock. Copy buttons write plain digits and confirm the copied amount on the leftover line. The Divine order footer shows the target in Chaos, including a per-1,000 tooltip.
- The clipboard gives the hovered stack's item data. The manual quantity field lets the user include additional stacks. There is no account inventory reader.

## Build and verify

Run from the root with Node.js 24 and the checked-in lockfiles. The upstream development setup is in [DEVELOPING.md](../DEVELOPING.md).

```powershell
npm.cmd --prefix renderer ci
npm.cmd --prefix main ci
node --test renderer/src/web/price-check/faustus-rates.test.mjs renderer/src/web/price-check/faustus-references.test.mjs main/src/ggg-exchange-rates.test.mjs main/build/apprun-patch.test.mjs
npm.cmd --prefix renderer run build
npm.cmd --prefix main run build
```

For a Windows x64 package, run the following from the root in PowerShell. The result is under `main/dist/win-unpacked`. The executable needs its neighboring files. Keep the MIT license with any distributed copy.

```powershell
Push-Location main
$env:CSC_IDENTITY_AUTO_DISCOVERY = 'false'
node node_modules/electron-builder/cli.js build --win dir --x64 --publish never
Pop-Location
```

If electron-builder's resource-editing bundle fails to unpack because Windows denies symbolic-link creation, use [Update Faustus.cmd](../Update%20Faustus.cmd). Its [PowerShell script](../scripts/update-faustus.ps1) fetches `origin/faustus`, requires a clean fast-forward, builds using the lockfiles, verifies the resource editor archive, and applies the Faustus icon and executable metadata. It installs locally after packaging succeeds. When a commit changes the updater itself, reopen the launcher after updating the checkout to use the new script. Confirm the packaged executable icon and app title before sharing. Use `--publish never` for local verification.

Verify manual search and refresh, copied-stack totals, the existing price-check view, payout switching, the 124-item example, and the Chaos calculator. With a bulk item, inspect the edited Divine target's Chaos equivalent beside the leftover stock. Verify default and custom keybinds with Path of Exile when a live session is available. Use synthetic item payloads in committed tests.

[Start Faustus.cmd](../Start%20Faustus.cmd) runs the same updater before starting the installed app. Verify that it starts the app both when the checkout is current and when Git cannot reach the remote. On first install, an update failure leaves the console open with the error.

## Bring in an upstream update

1. Fetch `upstream` and select the intended upstream release tag. Read the upstream changes and record the old and new upstream commit IDs in the update PR.
2. From `faustus`, create a temporary branch and merge the selected upstream tag. Review any conflicts in the code map above. Review incoming workflows and publishing settings before enabling automation.
3. Run the tests and both builds. Smoke-test the Windows package, including the tray icon, settings directory, and item-check overlay. Review the complete outgoing diff and commit metadata for personal content.
4. Open an update PR against `faustus` in this fork and update the recorded baseline in this guide once verified. If distributing a fresh ZIP, package the verified commit with the Faustus branding. Share the downloaded ZIP independently or arrange a Faustus release.

For the patch as originally published, see [the comparison against the recorded baseline](https://github.com/zoltanjere/awakened-poe-trade-faustus/compare/038ff623408d164779df060ea067bf66323ef439...faustus).
