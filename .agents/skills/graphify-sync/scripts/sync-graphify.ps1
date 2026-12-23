param(
  [string]$WorkspacePath = (Get-Location).Path,
  [switch]$UpdateMcp,
  [switch]$Force
)

$ErrorActionPreference = 'Stop'
$ws = (Resolve-Path $WorkspacePath).Path
$graphifyExe = 'C:\Users\abdal\.local\bin\graphify.exe'
$mcpExe = 'C:/Users/abdal/.local/bin/graphify-mcp.exe'
$mcpConfigPath = Join-Path $env:USERPROFILE '.gemini\config\mcp_config.json'

if (-not (Test-Path $graphifyExe)) {
  throw "graphify.exe not found at $graphifyExe"
}

# 1. Ensure .graphifyignore exists
$gIgnore = Join-Path $ws '.graphifyignore'
$defaultGIgnore = @(
  'node_modules/', '**/node_modules/', '.venv/', 'venv/', 'dist/', '**/dist/',
  'build/', '.next/', '.wrangler/', '**/.wrangler/', '.turbo/', '__pycache__/',
  '.git/', 'coverage/', 'graphify-out/', '*.mp4', '*.mov', '*.mp3', '*.wav',
  '*.pdf', '*.jpg', '*.jpeg', '*.png', '*.zip', '*.db', '*.db-shm', '*.db-wal',
  '*.sqlite', '*.log'
)
if (-not (Test-Path $gIgnore)) {
  $defaultGIgnore | Set-Content -Path $gIgnore -Encoding UTF8
}

# 2. Ensure .ignore protects LLM prompt caches from graphify-out/ & graph.json
$dotIgnore = Join-Path $ws '.ignore'
$existingDotIgnore = if (Test-Path $dotIgnore) { Get-Content $dotIgnore -Encoding UTF8 } else { @() }
$toAddDotIgnore = @('graphify-out/', 'graph.json') | Where-Object { $existingDotIgnore -notcontains $_ }
if ($toAddDotIgnore.Count -gt 0) {
  Add-Content -Path $dotIgnore -Value $toAddDotIgnore -Encoding UTF8
}

# 3. Ensure .git/info/exclude hides graphify-out/ & ignore files when inside a Git repo
$gitExclude = Join-Path $ws '.git\info\exclude'
if (Test-Path $gitExclude) {
  $existingGitExclude = Get-Content $gitExclude -Encoding UTF8
  $toAddGitExclude = @('graphify-out/', '.graphifyignore', '.ignore') | Where-Object { $existingGitExclude -notcontains $_ }
  if ($toAddGitExclude.Count -gt 0) {
    Add-Content -Path $gitExclude -Value $toAddGitExclude -Encoding UTF8
  }
}

# 4. Run incremental update (or full local AST extract if missing)
$graphJson = Join-Path $ws 'graphify-out\graph.json'
if (Test-Path $graphJson) {
  $argsList = @('update', $ws)
  if ($Force) { $argsList += '--force' }
  & $graphifyExe @argsList
} else {
  & $graphifyExe extract $ws --code-only
}
if ($LASTEXITCODE -ne 0) {
  throw "graphify failed with exit code $LASTEXITCODE"
}
if (-not (Test-Path $graphJson) -or (Get-Item $graphJson).Length -eq 0) {
  throw "graph.json missing or empty at $graphJson"
}

# 5. Optionally update local MCP server target path cleanly
if ($UpdateMcp) {
  $cfgObj = if (Test-Path $mcpConfigPath) {
    Get-Content $mcpConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json
  } else {
    [PSCustomObject]@{ mcpServers = [PSCustomObject]@{} }
  }
  if (-not $cfgObj.mcpServers) {
    $cfgObj | Add-Member -NotePropertyName mcpServers -NotePropertyValue ([PSCustomObject]@{}) -Force
  }
  $graphPosix = $graphJson.Replace('\', '/')
  $entry = [PSCustomObject]@{
    command = $mcpExe
    args    = @($graphPosix)
  }
  $cfgObj.mcpServers | Add-Member -NotePropertyName graphify -NotePropertyValue $entry -Force
  $cfgObj | ConvertTo-Json -Depth 10 | Set-Content -Path $mcpConfigPath -Encoding UTF8
  Write-Output "MCP config updated -> $graphPosix"
}

$sizeKB = [Math]::Round((Get-Item $graphJson).Length / 1KB, 1)
Write-Output "OK: $graphJson ($sizeKB KB)"
