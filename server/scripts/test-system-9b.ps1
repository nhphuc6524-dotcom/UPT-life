param(
  [string]$BaseUrl = "http://localhost:3000"
)

$ErrorActionPreference = "Stop"

$script:failed = $false
$script:passed = 0
$script:skipped = 0

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " UPT LIFE - PART 9B SYSTEM TEST" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# ============================================================
# HELPERS
# ============================================================

function Pass-Test {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Name
  )

  Write-Host "[PASS] $Name" -ForegroundColor Green
  $script:passed++
}

function Fail-Test {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Name
  )

  Write-Host "[FAIL] $Name" -ForegroundColor Red
  $script:failed = $true
}

function Skip-Test {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Name
  )

  Write-Host "[SKIP] $Name" -ForegroundColor Yellow
  $script:skipped++
}

function Get-HttpErrorBody {
  param(
    $Response
  )

  if ($null -eq $Response) {
    return ""
  }

  # Windows PowerShell 5.1
  try {
    if ($Response.PSObject.Methods.Name -contains "GetResponseStream") {
      $stream = $Response.GetResponseStream()

      if ($null -ne $stream) {
        $reader = New-Object System.IO.StreamReader($stream)
        $content = $reader.ReadToEnd()
        $reader.Dispose()
        $stream.Dispose()

        return $content
      }
    }
  }
  catch {}

  # PowerShell 7 / HttpResponseMessage
  try {
    if ($null -ne $Response.Content) {
      return $Response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
    }
  }
  catch {}

  return ""
}

function Get-HttpStatusCode {
  param(
    $Response
  )

  if ($null -eq $Response) {
    return 0
  }

  try {
    return [int]$Response.StatusCode
  }
  catch {
    return 0
  }
}

function Invoke-UptRequest {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Method,

    [Parameter(Mandatory = $true)]
    [string]$Path,

    [hashtable]$Headers = @{},

    [hashtable]$Body = $null
  )

  $uri = "$BaseUrl$Path"

  try {
    if ($null -ne $Body) {
      $jsonBody = $Body | ConvertTo-Json -Depth 10 -Compress

      $response = Invoke-WebRequest `
        -UseBasicParsing `
        -Method $Method `
        -Uri $uri `
        -Headers $Headers `
        -ContentType "application/json; charset=utf-8" `
        -Body $jsonBody

      return @{
        Status = [int]$response.StatusCode
        Body = [string]$response.Content
      }
    }

    $response = Invoke-WebRequest `
      -UseBasicParsing `
      -Method $Method `
      -Uri $uri `
      -Headers $Headers

    return @{
      Status = [int]$response.StatusCode
      Body = [string]$response.Content
    }
  }
  catch {
    $response = $_.Exception.Response

    if ($null -ne $response) {
      return @{
        Status = Get-HttpStatusCode $response
        Body = Get-HttpErrorBody $response
      }
    }

    Write-Host ""
    Write-Host "[ERROR] Khong the ket noi den: $uri" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red

    throw
  }
}

function Assert-Status {
  param(
    [Parameter(Mandatory = $true)]
    [hashtable]$Response,

    [Parameter(Mandatory = $true)]
    [int]$Expected,

    [Parameter(Mandatory = $true)]
    [string]$Name
  )

  $actual = [int]$Response.Status

  if ($actual -eq $Expected) {
    Pass-Test "$Name -> HTTP $Expected"
    return
  }

  Fail-Test "$Name -> expected $Expected, got $actual"

  if (-not [string]::IsNullOrWhiteSpace([string]$Response.Body)) {
    Write-Host "       Body: $($Response.Body)" -ForegroundColor DarkGray
  }
}

function Test-Json {
  param(
    [string]$Text
  )

  try {
    if ([string]::IsNullOrWhiteSpace($Text)) {
      return $null
    }

    return $Text | ConvertFrom-Json
  }
  catch {
    return $null
  }
}

# ============================================================
# A. AUTH BOUNDARY
# ============================================================

Write-Host "A) Auth boundary" -ForegroundColor Cyan

$r = Invoke-UptRequest `
  -Method "GET" `
  -Path "/api/admin/dashboard"

Assert-Status `
  -Response $r `
  -Expected 401 `
  -Name "Admin dashboard blocks anonymous request"

$r = Invoke-UptRequest `
  -Method "POST" `
  -Path "/api/auth/login" `
  -Body @{
    email = "bad"
    password = "1"
  }

Assert-Status `
  -Response $r `
  -Expected 400 `
  -Name "Auth validation rejects malformed login"

# ============================================================
# B. CONNECTION VALIDATION
# ============================================================

Write-Host ""
Write-Host "B) Connection API" -ForegroundColor Cyan

$r = Invoke-UptRequest `
  -Method "GET" `
  -Path "/api/connections?userId=0"

Assert-Status `
  -Response $r `
  -Expected 400 `
  -Name "Connections reject invalid userId"

$r = Invoke-UptRequest `
  -Method "POST" `
  -Path "/api/connections" `
  -Body @{
    senderId = 1
    receiverId = 1
  }

Assert-Status `
  -Response $r `
  -Expected 400 `
  -Name "Connection rejects self request"

# ============================================================
# C. ADMIN API
# ============================================================

Write-Host ""
Write-Host "C) Admin API" -ForegroundColor Cyan

if ([string]::IsNullOrWhiteSpace($env:ADMIN_TOKEN)) {
  Skip-Test "ADMIN_TOKEN not set"
}
else {
  $adminHeaders = @{
    Authorization = "Bearer $($env:ADMIN_TOKEN)"
  }

  $r = Invoke-UptRequest `
    -Method "GET" `
    -Path "/api/admin/dashboard" `
    -Headers $adminHeaders

  Assert-Status `
    -Response $r `
    -Expected 200 `
    -Name "Admin dashboard"

  if ($r.Status -eq 200) {
    $json = Test-Json $r.Body

    if ($null -eq $json) {
      Fail-Test "Dashboard response is valid JSON"
    }
    elseif (
      $json.success -eq $true -and
      $null -ne $json.data -and
      $null -ne $json.data.overview -and
      $null -ne $json.data.today -and
      $null -ne $json.data.trend -and
      @($json.data.trend).Count -eq 7
    ) {
      Pass-Test "Dashboard response contract"
    }
    else {
      Fail-Test "Dashboard response contract"
    }
  }

  $r = Invoke-UptRequest `
    -Method "GET" `
    -Path "/api/admin/reports?page=1&limit=5" `
    -Headers $adminHeaders

  Assert-Status `
    -Response $r `
    -Expected 200 `
    -Name "Admin moderation queue"

  $r = Invoke-UptRequest `
    -Method "PATCH" `
    -Path "/api/admin/reports/abc/review" `
    -Headers $adminHeaders `
    -Body @{
      status = "INVALID"
    }

  Assert-Status `
    -Response $r `
    -Expected 400 `
    -Name "Admin moderation validation"
}

# ============================================================
# D. STUDENT AUTHENTICATED API
# ============================================================

Write-Host ""
Write-Host "D) Student authenticated API" -ForegroundColor Cyan

if ([string]::IsNullOrWhiteSpace($env:STUDENT_TOKEN)) {
  Skip-Test "STUDENT_TOKEN not set"
}
else {
  $studentHeaders = @{
    Authorization = "Bearer $($env:STUDENT_TOKEN)"
  }

  $r = Invoke-UptRequest `
    -Method "GET" `
    -Path "/api/auth/me" `
    -Headers $studentHeaders

  Assert-Status `
    -Response $r `
    -Expected 200 `
    -Name "Student GET /auth/me"

  if ($r.Status -eq 200) {
    $json = Test-Json $r.Body

    if ($null -eq $json) {
      Fail-Test "Student profile response is valid JSON"
    }
    elseif (
      $json.success -eq $true -and
      $null -ne $json.data -and
      $null -ne $json.data.id -and
      -not [string]::IsNullOrWhiteSpace([string]$json.data.studentId)
    ) {
      Pass-Test "Student profile response contract"
    }
    else {
      Fail-Test "Student profile response contract"
    }
  }
}

# ============================================================
# E. SOURCE INTEGRATION
# ============================================================

Write-Host ""
Write-Host "E) Source integration" -ForegroundColor Cyan

$projectRoot = Split-Path $PSScriptRoot -Parent

$requiredFiles = @(
  "src\middleware\rate-limit.ts",
  "src\middleware\validation.ts",
  "src\middleware\write-security.ts",
  "src\socket\socket-rate-guard.ts",
  "src\socket\chat-socket.ts"
)

foreach ($relative in $requiredFiles) {
  $full = Join-Path $projectRoot $relative

  if (Test-Path $full) {
    Pass-Test "Exists: $relative"
  }
  else {
    Fail-Test "Missing: $relative"
  }
}

$chatSocket = Join-Path $projectRoot "src\socket\chat-socket.ts"

if (Test-Path $chatSocket) {
  $source = Get-Content `
    -Path $chatSocket `
    -Raw

  $socketWired =
    $source.Contains('"message:send"') -and
    $source.Contains("socketMessageRateGuard.consume") -and
    $source.Contains('"RATE_LIMITED"')

  if ($socketWired) {
    Pass-Test "Socket realtime rate-limit wiring"
  }
  else {
    Fail-Test "Socket realtime rate-limit wiring"
  }
}

# ============================================================
# F. TYPESCRIPT SOURCE CHECK
# ============================================================

Write-Host ""
Write-Host "F) TypeScript compile check" -ForegroundColor Cyan

try {
  Push-Location $projectRoot

  & npx tsc --noEmit

  if ($LASTEXITCODE -eq 0) {
    Pass-Test "npx tsc --noEmit"
  }
  else {
    Fail-Test "npx tsc --noEmit"
  }
}
catch {
  Fail-Test "npx tsc --noEmit"
  Write-Host $_.Exception.Message -ForegroundColor DarkGray
}
finally {
  Pop-Location
}

# ============================================================
# RESULT
# ============================================================

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " PART 9B SUMMARY" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Passed:  $script:passed"
Write-Host "Skipped: $script:skipped"

if ($script:failed) {
  Write-Host ""
  Write-Host "PART 9B RESULT: FAIL" -ForegroundColor Red
  exit 1
}

Write-Host ""
Write-Host "PART 9B RESULT: PASS" -ForegroundColor Green

if ($script:skipped -gt 0) {
  Write-Host "Luu y: Can chay lai voi day du ADMIN_TOKEN va STUDENT_TOKEN de chot 9B." -ForegroundColor Yellow
}

exit 0
