$ErrorActionPreference = 'Stop'

function Invoke-Checked {
    param([string]$Command, [string[]]$Arguments)

    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$Command failed with exit code $LASTEXITCODE."
    }
}

$repo = Split-Path -Parent $PSScriptRoot
$name = 'Awakened PoE Trade Faustus'
$installRoot = Join-Path $env:LOCALAPPDATA 'Faustus'
$installed = Join-Path $installRoot 'app'
$previous = Join-Path $installRoot 'previous'
$staging = Join-Path $installRoot 'staging'
$app = Join-Path $installed "$name.exe"
$lock = $null

try {
    foreach ($command in @('git.exe', 'node.exe', 'npm.cmd')) {
        if (-not (Get-Command $command -ErrorAction SilentlyContinue)) {
            throw 'Install Git for Windows and Node.js 24 with npm, then open the updater again.'
        }
    }
    $nodeVersion = Invoke-Checked 'node.exe' @('--version')
    if ($nodeVersion -notmatch '^v(\d+)\.' -or [int]$Matches[1] -lt 24) {
        throw 'Install Node.js 24 or later, then open the updater again.'
    }

    New-Item -ItemType Directory -Force -Path $installRoot | Out-Null
    $lockPath = Join-Path $installRoot 'update.lock'
    $lock = [IO.File]::Open($lockPath, 'OpenOrCreate', 'ReadWrite', 'None')
    Push-Location -LiteralPath $repo
    try {
        $branch = Invoke-Checked 'git.exe' @('branch', '--show-current')
        $changes = Invoke-Checked 'git.exe' @('status', '--porcelain')
        if ($branch -ne 'faustus' -or $changes) {
            throw 'Use a clean checkout of the faustus branch to update.'
        }

        Invoke-Checked 'git.exe' @('fetch', 'origin', 'refs/heads/faustus')
        $revision = Invoke-Checked 'git.exe' @('rev-parse', 'FETCH_HEAD')
        Invoke-Checked 'git.exe' @('merge-base', '--is-ancestor', 'HEAD', $revision)
        Invoke-Checked 'git.exe' @('merge', '--ff-only', $revision)

        $marker = Join-Path $installed 'faustus-commit.txt'
        if ((Test-Path -LiteralPath $app) -and (Test-Path -LiteralPath (Join-Path $installed 'resources/app.asar')) -and
            (Test-Path -LiteralPath $marker) -and
            ((Get-Content -LiteralPath $marker -Raw).Trim() -eq $revision)) {
            Write-Host "Faustus is already up to date. Open $app"
            exit 0
        }

        if (Get-Process -Name $name -ErrorAction SilentlyContinue | Where-Object Path -EQ $app) {
            throw 'Quit Faustus from its Windows tray icon, then run the updater again.'
        }

        Invoke-Checked 'npm.cmd' @('--prefix', 'renderer', 'ci', '--no-audit', '--no-fund')
        Invoke-Checked 'npm.cmd' @('--prefix', 'main', 'ci', '--no-audit', '--no-fund')
        Invoke-Checked 'npm.cmd' @('--prefix', 'renderer', 'run', 'build')
        Invoke-Checked 'npm.cmd' @('--prefix', 'main', 'run', 'build')

        Push-Location -LiteralPath (Join-Path $repo 'main')
        try {
            Invoke-Checked 'node.exe' @('node_modules/electron-builder/cli.js', 'build', '--win', 'dir', '--x64',
                '--publish', 'never', '--config.win.signAndEditExecutable=false', "--config.directories.output=$staging")
        } finally {
            Pop-Location
        }

        # Extract the Windows editor alone. The bundle also contains macOS links.
        $archive = Join-Path $staging 'winCodeSign.7z'
        $url = 'https://github.com/electron-userland/electron-builder-binaries/releases/download/winCodeSign-2.6.0/winCodeSign-2.6.0.7z'
        Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $archive
        $sha256 = [Security.Cryptography.SHA256]::Create()
        try {
            $checksum = [BitConverter]::ToString($sha256.ComputeHash([IO.File]::ReadAllBytes($archive))).Replace('-', '')
        } finally {
            $sha256.Dispose()
        }
        if ($checksum -ne 'CDAEC7154DDA7CC31F88D886E2489379A0625A737D610B5AE7F62A12F16743A4') {
            throw 'The downloaded Windows resource tool failed its checksum.'
        }
        $sevenZip = Join-Path $repo 'main/node_modules/7zip-bin/win/x64/7za.exe'
        Invoke-Checked $sevenZip @('e', '-y', "-o$staging", $archive, 'rcedit-x64.exe')
        $candidate = Join-Path $staging 'win-unpacked'
        $candidateExe = Join-Path $candidate "$name.exe"
        $icon = Join-Path $repo 'renderer/public/faustus.ico'
        $version = (Get-Content -LiteralPath (Join-Path $repo 'main/package.json') -Raw | ConvertFrom-Json).version
        Invoke-Checked (Join-Path $staging 'rcedit-x64.exe') @($candidateExe, '--set-icon', $icon,
            '--set-version-string', 'ProductName', $name, '--set-version-string', 'FileDescription', $name,
            '--set-file-version', $version, '--set-product-version', $version)
        Copy-Item -LiteralPath (Join-Path $repo 'LICENSE') -Destination $candidate
        Set-Content -LiteralPath (Join-Path $candidate 'faustus-commit.txt') -Value $revision -Encoding ascii

        if (Get-Process -Name $name -ErrorAction SilentlyContinue | Where-Object Path -EQ $app) {
            throw 'Quit Faustus from its Windows tray icon, then run the updater again.'
        }
        $retired = Join-Path $staging ('retired-' + [guid]::NewGuid().ToString('N'))
        $savedPrevious = $false
        $savedApp = $false
        try {
            if (Test-Path -LiteralPath $installed) {
                if (Test-Path -LiteralPath $previous) {
                    if ((Get-Item -LiteralPath $previous -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) {
                        throw "The previous build folder is a link. Move it away from $previous before updating."
                    }
                    Move-Item -LiteralPath $previous -Destination $retired
                    $savedPrevious = $true
                }
                Move-Item -LiteralPath $installed -Destination $previous
                $savedApp = $true
            }
            Move-Item -LiteralPath $candidate -Destination $installed
        } catch {
            if ($savedApp) {
                Move-Item -LiteralPath $previous -Destination $installed
            }
            if ($savedPrevious) {
                Move-Item -LiteralPath $retired -Destination $previous
            }
            throw
        }
        if ($savedPrevious) {
            Remove-Item -LiteralPath $retired -Recurse -Force -ErrorAction Continue
        }

        Write-Host "Faustus updated to $($revision.Substring(0, 7)). Open $app"
    } finally {
        Pop-Location
    }
} catch {
    Write-Error -ErrorAction Continue $_
    exit 1
} finally {
    if ($lock) {
        $lock.Dispose()
    }
}
