param(
  [string]$BaseUrl = "http://localhost:3000"
)

$ErrorActionPreference = "Stop"
$failed = $false

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " UPT LIFE - PART 8D FINAL ABUSE TEST" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

function Invoke-RequestStatus {
  param(
    [string]$Method,
    [string]$Path,
    [hashtable]$Headers = @{},
    [hashtable]$Body = $null
  )

  try {
    $params = @{
      Method = $Method
      Uri = "$BaseUrl$Path"
      Headers = $Headers
    }

    if ($null -ne $Body) {
      $params["ContentType"] = "application/json"
      $params["Body"] = ($Body | ConvertTo-Json -Compress)
    }

    $response = Invoke-WebRequest @params
    return [int]$response.StatusCode
  }
  catch {
    if ($_.Exception.Response) {
      return [int]$_.Exception.Response.StatusCode
    }

    throw
  }
}

function Assert-Status {
  param(
    [int]$Actual,
    [int]$Expected,
    [string]$Name
  )

  if ($Actual -eq $Expected) {
    Write-Host "[PASS] $Name -> HTTP $Actual" -ForegroundColor Green
  }
  else {
    Write-Host "[FAIL] $Name -> expected $Expected, got $Actual" -ForegroundColor Red
    $script:failed = $true
  }
}

# ------------------------------------------------------------
# 1. SERVER + AUTH BOUNDARY
# ------------------------------------------------------------

Write-Host "1) Auth boundary" -ForegroundColor Cyan

$status = Invoke-RequestStatus `
  -Method "GET" `
  -Path "/api/admin/dashboard"

Assert-Status `
  -Actual $status `
  -Expected 401 `
  -Name "Admin dashboard without token"

# ------------------------------------------------------------
# 2. VALIDATION
# ------------------------------------------------------------

Write-Host ""
Write-Host "2) Validation" -ForegroundColor Cyan

$status = Invoke-RequestStatus `
  -Method "POST" `
  -Path "/api/auth/login" `
  -Body @{
    email = "invalid-email"
    password = "1"
  }

Assert-Status `
  -Actual $status `
  -Expected 400 `
  -Name "Malformed login payload"

$status = Invoke-RequestStatus `
  -Method "POST" `
  -Path "/api/connections" `
  -Body @{
    senderId = 0
    receiverId = 0
  }

Assert-Status `
  -Actual $status `
  -Expected 400 `
  -Name "Invalid connection payload"

# ------------------------------------------------------------
# 3. LOGIN RATE LIMIT
# Unique email each test run, so old in-memory quota does not affect test.
# ------------------------------------------------------------

Write-Host ""
Write-Host "3) Login brute-force protection" -ForegroundColor Cyan

$stamp = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$testEmail = "abuse-$stamp@upt.edu.vn"
$lastStatus = 0

for ($i = 1; $i -le 11; $i++) {
  $lastStatus = Invoke-RequestStatus `
    -Method "POST" `
    -Path "/api/auth/login" `
    -Body @{
      email = $testEmail
      password = "wrong-password"
    }

  Write-Host "   Attempt $i -> HTTP $lastStatus"
}

Assert-Status `
  -Actual $lastStatus `
  -Expected 429 `
  -Name "Login attempt #11 blocked"

# ------------------------------------------------------------
# 4. ADMIN AUTH + ADMIN VALIDATION
# ------------------------------------------------------------

Write-Host ""
Write-Host "4) Admin authorization" -ForegroundColor Cyan

if ([string]::IsNullOrWhiteSpace($env:ADMIN_TOKEN)) {
  Write-Host "[FAIL] ADMIN_TOKEN chua duoc set." -ForegroundColor Red
  $failed = $true
}
else {
  $headers = @{
    Authorization = "Bearer $($env:ADMIN_TOKEN)"
  }

  $status = Invoke-RequestStatus `
    -Method "GET" `
    -Path "/api/admin/dashboard" `
    -Headers $headers

  Assert-Status `
    -Actual $status `
    -Expected 200 `
    -Name "Admin dashboard with valid token"

  $status = Invoke-RequestStatus `
    -Method "PATCH" `
    -Path "/api/admin/reports/abc/review" `
    -Headers $headers `
    -Body @{
      status = "INVALID_STATUS"
    }

  Assert-Status `
    -Actual $status `
    -Expected 400 `
    -Name "Admin report review invalid payload"
}

# ------------------------------------------------------------
# 5. SOCKET RATE GUARD SOURCE CHECK
# ------------------------------------------------------------

Write-Host ""
Write-Host "5) Socket realtime protection" -ForegroundColor Cyan

$socketFile = Join-Path `
  (Split-Path $PSScriptRoot -Parent) `
  "src\socket\chat-socket.ts"

$guardFile = Join-Path `
  (Split-Path $PSScriptRoot -Parent) `
  "src\socket\socket-rate-guard.ts"

if (
  (Test-Path $socketFile) -and
  (Test-Path $guardFile)
) {
  $socketContent = Get-Content $socketFile -Raw
  $guardContent = Get-Content $guardFile -Raw

  $hasImport =
    $socketContent.Contains("socketMessageRateGuard")

  $hasConsume =
    $socketContent.Contains("socketMessageRateGuard.consume")

  $has429Code =
    $socketContent.Contains("RATE_LIMITED")

  $hasLimit =
    $guardContent.Contains("max: 60")

  if (
    $hasImport -and
    $hasConsume -and
    $has429Code -and
    $hasLimit
  ) {
    Write-Host "[PASS] Socket message rate guard is wired" -ForegroundColor Green
  }
  else {
    Write-Host "[FAIL] Socket message rate guard is not fully wired" -ForegroundColor Red
    $failed = $true
  }
}
else {
  Write-Host "[FAIL] Socket guard source files not found" -ForegroundColor Red
  $failed = $true
}

# ------------------------------------------------------------
# RESULT
# ------------------------------------------------------------

Write-Host ""
Write-Host "----------------------------------------" -ForegroundColor Cyan

if ($failed) {
  Write-Host "PART 8D RESULT: FAIL" -ForegroundColor Red
  exit 1
}

Write-Host "PART 8D RESULT: PASS" -ForegroundColor Green
Write-Host "PART 8 - VALIDATION + RATE LIMIT: COMPLETE" -ForegroundColor Green
exit 0
