# Awakened PoE Trade Faustus

A Windows fork of [Awakened PoE Trade](https://github.com/SnosMe/awakened-poe-trade) with a Currency Exchange card for comparing Chaos and Divine payouts, estimating stack values, and calculating whole-number orders for Faustus.

## Using the fork

Start **Awakened PoE Trade Faustus.exe** from an extracted Windows build. Use your Awakened price-check hotkey on an exchangeable item, or open the overlay menu and choose **Faustus** to search manually. The recommendation banner shows the poe.ninja item price above the Chaos and Divine exchange quotes.

In **Suggested Faustus order**, use the copy icons beside **I Have** and **I Want** to copy plain numbers. The stacked arrows change the payout by one orb and recalculate the item quantity. Faustus shows how many extra items you need when you step above your stock. If the stock is too low for the initial order, **Set stock to …** fills the minimum.

The open card checks prices about every five minutes. **Refresh prices** retries the market feeds on demand, while **Start Faustus.cmd** checks GitHub for app updates.

## Install and update from GitHub

On Windows x64, install [Git for Windows](https://git-scm.com/install/windows) and [Node.js 24](https://nodejs.org/en/download) with npm once. Choose the commands for the terminal you use.

### Git Bash (MINGW64)

```bash
git clone --branch faustus --single-branch https://github.com/zoltanjere/awakened-poe-trade-faustus.git "$HOME/faustus"
cd "$HOME/faustus" && explorer.exe .
```

### Windows PowerShell

```powershell
git clone --branch faustus --single-branch https://github.com/zoltanjere/awakened-poe-trade-faustus.git "$env:USERPROFILE\faustus"
explorer.exe "$env:USERPROFILE\faustus"
```

### Start Faustus

In the folder that opens, double-click **Start Faustus.cmd**. The launcher calls the Windows PowerShell already included with Windows, so you can set up from Git Bash and start from File Explorer. It checks the `faustus` branch, builds on the first run and whenever a new commit is available, then opens the app. If an update fails after the first install, the launcher opens the installed version.

For updates at every start, make your shortcut point to **Start Faustus.cmd**. The executable under **%LOCALAPPDATA%\Faustus\app** opens directly. If you already cloned the repo, run **Update Faustus.cmd** once to get the new launcher.

Updates keep your settings and save the previous build under **%LOCALAPPDATA%\Faustus\previous**. A ZIP installation uses the same profile when you switch to this updater.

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
