# Awakened PoE Trade Faustus

A Windows fork of [Awakened PoE Trade](https://github.com/SnosMe/awakened-poe-trade) with a Currency Exchange card for comparing Chaos and Divine payouts, estimating stack values, and calculating whole-number orders for Faustus.

## Using the fork

Start **Awakened PoE Trade Faustus.exe** from an extracted Windows build. Use your Awakened price-check hotkey on an exchangeable item, or open the overlay menu and choose **Faustus** to search manually. The **Suggested Faustus order** box accepts your available quantity and your target rate. Enter its suggested order in the game. **Refresh prices** requests a new market snapshot.

## Install and update from GitHub

On Windows x64, install [Git for Windows](https://git-scm.com/install/windows) and [Node.js 24](https://nodejs.org/en/download) with npm once. In PowerShell, clone the branch into a short path you own:

```powershell
git clone --branch faustus --single-branch https://github.com/zoltanjere/awakened-poe-trade-faustus.git "$env:USERPROFILE\faustus"
```

In that folder, double-click **Update Faustus.cmd**. After the first build, open **Awakened PoE Trade Faustus.exe** under **%LOCALAPPDATA%\Faustus\app**. You can make a shortcut to that executable.

When a new commit lands on `faustus`, quit Faustus from its tray icon and double-click the same updater. It fetches the latest commit, builds the app at the same location, and keeps your settings. The previous working build is kept under **%LOCALAPPDATA%\Faustus\previous** after an update. A ZIP installation uses the same profile when you switch to this updater.

See the [Faustus maintenance guide](docs/FAUSTUS.md) for Windows build instructions and upstream updates, and [AGENTS.md](AGENTS.md) for agent guidance.

## Upstream Awakened PoE Trade

[![](https://user-images.githubusercontent.com/4292308/153364874-dde23599-278c-4350-8d86-dadbc4b978b3.svg)](https://somsubhra.github.io/github-release-stats/?username=SnosMe&repository=awakened-poe-trade)
[![](https://user-images.githubusercontent.com/4292308/153364769-e4fe1e82-1bbc-46ac-8a3c-f5a98a5667cc.svg)](https://patreon.com/awakened_poe_trade)
[![](https://user-images.githubusercontent.com/4292308/153364565-7a545d26-e617-4a33-a919-ff90d8feda3d.svg)](https://github.com/SnosMe/awakened-poe-trade/issues/22)


➡ [Download the original Awakened PoE Trade for Windows & Linux](https://snosme.github.io/awakened-poe-trade/download) ⬅

## Tool showcase

| Gem | Rare | Unique | Currency |
|-----|------|--------|----------|
| ![](https://i.imgur.com/LTsH2DZ.png) | ![](https://i.imgur.com/2XL5Wl8.png) | ![](https://i.imgur.com/UTV6prE.png) | ![](https://i.imgur.com/dQ9Sns6.png) |

### Development

See [DEVELOPING.md](./DEVELOPING.md)

### Acknowledgments

- [libuiohook](https://github.com/kwhat/libuiohook)
- [RePoE](https://github.com/brather1ng/RePoE)
- [poeprices.info](https://www.poeprices.info/)
- [poe.ninja](https://poe.ninja/)

![](https://i.imgur.com/MATqhv7.png)
