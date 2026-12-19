$ErrorActionPreference = 'Stop'

$repositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $repositoryRoot

foreach ($commandName in @('docker', 'cloudflared', 'git')) {
  if (-not (Get-Command $commandName -ErrorAction SilentlyContinue)) {
    throw "Required command '$commandName' was not found in PATH."
  }
}

$gitRoot = git rev-parse --show-toplevel
if ($LASTEXITCODE -ne 0 -or -not $gitRoot) {
  throw 'Run this script from a configured Git repository.'
}
$branch = git branch --show-current
if ($LASTEXITCODE -ne 0 -or -not $branch) {
  throw 'The current Git branch could not be determined.'
}
git remote get-url origin *> $null
if ($LASTEXITCODE -ne 0) {
  throw "Git remote 'origin' is required to publish the public API config."
}

$environmentFile = Join-Path $repositoryRoot '.env'
if (-not (Test-Path -LiteralPath $environmentFile)) {
  throw 'Create a root .env from .env.example and replace all default credentials before exposing the API.'
}
$environmentValues = @{}
foreach ($line in Get-Content -LiteralPath $environmentFile) {
  if ($line -match '^\s*([^#=]+?)\s*=\s*(.*?)\s*$') {
    $environmentValues[$Matches[1].Trim()] = $Matches[2].Trim().Trim('"').Trim("'")
  }
}
$defaultCredentials = @{
  ADMIN_PASSWORD = 'change-me-admin-password'
  JWT_SECRET = 'replace-this-with-a-random-secret-at-least-32-characters'
  INTERNAL_SERVICE_TOKEN = 'replace-with-a-random-internal-token-at-least-32-characters'
  MYSQL_ROOT_PASSWORD = 'rootpassword'
  MYSQL_PASSWORD = 'english_password'
  SEED_LEARNER_PASSWORD = 'Learner123!'
}
foreach ($name in $defaultCredentials.Keys) {
  if (-not $environmentValues.ContainsKey($name) -or $environmentValues[$name] -eq $defaultCredentials[$name]) {
    throw "Set a non-default $name in the root .env before exposing the API."
  }
}
if ($environmentValues.JWT_SECRET.Length -lt 32 -or $environmentValues.INTERNAL_SERVICE_TOKEN.Length -lt 32) {
  throw 'JWT_SECRET and INTERNAL_SERVICE_TOKEN must each contain at least 32 characters.'
}
if ($environmentValues.ADMIN_PASSWORD.Length -lt 8) {
  throw 'ADMIN_PASSWORD must contain at least 8 characters.'
}

docker compose up -d
if ($LASTEXITCODE -ne 0) {
  throw 'docker compose up -d failed.'
}

$gatewayReady = $false
for ($attempt = 0; $attempt -lt 30; $attempt += 1) {
  try {
    $health = Invoke-RestMethod -Uri 'http://localhost:8080/health' -TimeoutSec 2
    if ($health.success -and $health.data.status -eq 'OK') {
      $gatewayReady = $true
      break
    }
  } catch {
    Start-Sleep -Seconds 2
  }
}
if (-not $gatewayReady) {
  throw 'Gateway did not become healthy at http://localhost:8080/health.'
}

$configRelativePath = 'public-config/config.json'
$configDirectory = Join-Path $repositoryRoot 'public-config'
$configPath = Join-Path $configDirectory 'config.json'
$script:configWritten = $false

New-Item -ItemType Directory -Path $configDirectory -Force | Out-Null

& cloudflared tunnel --url http://localhost:8080 2>&1 | ForEach-Object {
  $line = $_.ToString()
  Write-Host $line

  if (-not $script:configWritten -and $line -match 'https://[a-z0-9-]+\.trycloudflare\.com') {
    $publicUrl = $Matches[0]
    $json = @{ apiUrl = $publicUrl } | ConvertTo-Json -Compress
    $utf8WithoutBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($configPath, $json, $utf8WithoutBom)
    $script:configWritten = $true

    git add -- $configRelativePath
    if ($LASTEXITCODE -ne 0) {
      throw "git add failed for $configRelativePath."
    }
    git diff --cached --quiet -- $configRelativePath
    if ($LASTEXITCODE -eq 1) {
      git commit --only -m 'Update public API config' -m 'Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>' -- $configRelativePath
      if ($LASTEXITCODE -ne 0) {
        throw "git commit failed for $configRelativePath."
      }
    } elseif ($LASTEXITCODE -ne 0) {
      throw "Unable to check staged changes for $configRelativePath."
    }

    git push --set-upstream origin $branch
    if ($LASTEXITCODE -ne 0) {
      throw 'git push failed while publishing the public API config.'
    }

    Write-Host "Public API URL: $publicUrl"
  }
}

if ($LASTEXITCODE -ne 0) {
  throw "cloudflared exited with code $LASTEXITCODE."
}
if (-not $script:configWritten) {
  throw 'cloudflared exited without printing a trycloudflare.com URL.'
}
