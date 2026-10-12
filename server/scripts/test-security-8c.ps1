param(
  [string]$BaseUrl = "http://localhost:3000"
)

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " UPT LIFE - PART 8C SECURITY TEST" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

function Invoke-Json {
  param(
    [string]$Method,
    [string]$Path,
    [hashtable]$Body
  )

  try {
    $response = Invoke-WebRequest `
      -Method $Method `
      -Uri "$BaseUrl$Path" `
      -ContentType "application/json" `
      -Body ($Body | ConvertTo-Json -Compress)

    return [int]$response.StatusCode
  }
  catch {
    if ($_.Exception.Response) {
      return [int]$_.Exception.Response.StatusCode
    }

    throw
  }
}

$failed = $false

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

Write-Host "1) Connection validation" -ForegroundColor Cyan

$status = Invoke-Json `
  -Method "POST" `
  -Path "/api/connections" `
  -Body @{
    senderId = 0
    receiverId = -1
  }

Assert-Status `
  -Actual $status `
  -Expected 400 `
  -Name "Invalid connection IDs"

$status = Invoke-Json `
  -Method "POST" `
  -Path "/api/connections" `
  -Body @{
    senderId = 999999
    receiverId = 999999
  }

Assert-Status `
  -Actual $status `
  -Expected 400 `
  -Name "Connection to self"

Write-Host ""
Write-Host "2) Admin report review validation" -ForegroundColor Cyan

if ([string]::IsNullOrWhiteSpace($env:ADMIN_TOKEN)) {
  Write-Host "[SKIP] ADMIN_TOKEN chua duoc set." -ForegroundColor Yellow
}
else {
  try {
    Invoke-WebRequest `
      -Method Patch `
      -Uri "$BaseUrl/api/admin/reports/abc/review" `
      -Headers @{
        Authorization = "Bearer $($env:ADMIN_TOKEN)"
      } `
      -ContentType "application/json" `
      -Body (@{
        status = "BAD_STATUS"
      } | ConvertTo-Json -Compress) | Out-Null

    $status = 200
  }
  catch {
    $status = [int]$_.Exception.Response.StatusCode
  }

  Assert-Status `
    -Actual $status `
    -Expected 400 `
    -Name "Invalid admin report review"
}

Write-Host ""

if ($failed) {
  Write-Host "PART 8C RESULT: FAIL" -ForegroundColor Red
  exit 1
}

Write-Host "PART 8C HTTP RESULT: PASS" -ForegroundColor Green
Write-Host "Socket message guard duoc kiem tra bang npx tsc --noEmit va test chat thuc te." -ForegroundColor Cyan
exit 0
