$ErrorActionPreference = 'Stop'

$botDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$tmpDir = Join-Path $botDir 'tmp'
$dataDir = Join-Path $botDir 'data'
New-Item -ItemType Directory -Force -Path $tmpDir, $dataDir | Out-Null

$pidsFile = Join-Path $tmpDir 'nasu-pids.json'
$pidFile = Join-Path $tmpDir 'nasu.pid'
$stopFlag = Join-Path $tmpDir 'nasu.stop'
$outLog = Join-Path $dataDir 'nasu-bot.log'
$errLog = Join-Path $dataDir 'nasu-bot.err.log'
$wdLog = Join-Path $dataDir 'watchdog.log'
$nodeExe = 'C:\Program Files\nodejs\node.exe'

if (-not (Test-Path $nodeExe)) {
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if ($cmd) { $nodeExe = $cmd.Source } else { throw 'Node.js executable not found.' }
}

# Resolve tsx CLI entry cleanly from package.json (fallback to dist/cli.mjs)
$tsxPkgJson = Join-Path $botDir 'node_modules\tsx\package.json'
$tsxEntry = Join-Path $botDir 'node_modules\tsx\dist\cli.mjs'
if (Test-Path $tsxPkgJson) {
  try {
    $pkg = Get-Content $tsxPkgJson -Raw | ConvertFrom-Json
    $binRel = if ($pkg.bin -is [string]) { $pkg.bin } elseif ($pkg.bin.tsx) { $pkg.bin.tsx } else { 'dist/cli.mjs' }
    $cand = Join-Path (Split-Path $tsxPkgJson -Parent) $binRel
    if (Test-Path $cand) { $tsxEntry = (Resolve-Path $cand).Path }
  } catch {
    # use default fallback
  }
}
if (-not (Test-Path $tsxEntry)) {
  throw "tsx entry not found at $tsxEntry"
}

function Test-LivePid([int]$TargetPid) {
  if ($TargetPid -le 0 -or $TargetPid -eq $PID) { return $false }
  $p = Get-Process -Id $TargetPid -ErrorAction SilentlyContinue
  return $null -ne $p
}

# Single-instance guard so double launches never trigger Telegram 409 conflicts
if (Test-Path $pidsFile) {
  try {
    $prev = Get-Content $pidsFile -Raw | ConvertFrom-Json
    if ((Test-LivePid ([int]$prev.watchdogPid)) -or (Test-LivePid ([int]$prev.childPid))) {
      exit 0
    }
  } catch {
    # stale lock file
  }
}

Remove-Item -Force -ErrorAction SilentlyContinue $stopFlag

function Rotate-IfLarge([string]$Path, [int64]$MaxBytes = 5242880) {
  if (Test-Path $Path) {
    try {
      $len = (Get-Item $Path).Length
      if ($len -gt $MaxBytes) {
        Move-Item -Force $Path "$Path.old"
      }
    } catch {
      # ignore rotation error
    }
  }
}

while (-not (Test-Path $stopFlag)) {
  Rotate-IfLarge $outLog
  Rotate-IfLarge $errLog
  Rotate-IfLarge $wdLog

  $stamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
  Add-Content -Path $wdLog -Value "[$stamp] [Watchdog] Starting NASU AI daemon..." -Encoding UTF8

  $proc = Start-Process -FilePath $nodeExe `
    -ArgumentList @("`"$tsxEntry`"", 'src\index.ts') `
    -WorkingDirectory $botDir `
    -WindowStyle Hidden `
    -PassThru `
    -RedirectStandardOutput $outLog `
    -RedirectStandardError $errLog

  @{
    watchdogPid = $PID
    childPid = $proc.Id
    startedAt = (Get-Date).ToString('o')
  } | ConvertTo-Json | Set-Content -Path $pidsFile -Encoding UTF8
  Set-Content -Path $pidFile -Value $proc.Id -Encoding ASCII

  $proc.WaitForExit()
  $code = $proc.ExitCode
  $endStamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
  Add-Content -Path $wdLog -Value "[$endStamp] [Watchdog] Node PID $($proc.Id) exited with code $code" -Encoding UTF8

  if (Test-Path $stopFlag) {
    break
  }
  Start-Sleep -Seconds 5
}

Remove-Item -Force -ErrorAction SilentlyContinue $pidsFile, $pidFile, $stopFlag
