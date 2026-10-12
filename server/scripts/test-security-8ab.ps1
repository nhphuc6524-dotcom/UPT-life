param(
  [string]$BaseUrl = "http://localhost:3000"
)

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " UPT LIFE - PART 8A/8B SECURITY TEST" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

function Invoke-JsonPost {
  param(
    [string]$Path,
    [hashtable]$Body
  )

  try {
    $response = Invoke-WebRequest `
      -Method Post `
      -Uri "$BaseUrl$Path" `
      -ContentType "application/json" `
      -Body ($Body | ConvertTo-Json -Compress)

    return @{
      Status = [int]$response.StatusCode
      Body = $response.Content
      Headers = $response.Headers
    }
  }
  catch {
    if ($_.Exception.Response) {
      $response = $_.Exception.Response
      $reader = New-Object System.IO.StreamReader($response.GetResponseStream())
      $bodyText = $reader.ReadToEnd()
      $reader.Dispose()

      return @{
        Status = [int]$response.StatusCode
        Body = $bodyText
        Headers = $response.Headers
      }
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

Write-Host "1) Validation tests" -ForegroundColor Cyan

$r = Invoke-JsonPost `
  -Path "/api/auth/login" `
  -Body @{
    email = "not-an-email"
    password = "123"
  }

Assert-Status `
  -Actual $r.Status `
  -Expected 400 `
  -Name "Login invalid email/password"

$r = Invoke-JsonPost `
  -Path "/api/auth/verify-otp" `
  -Body @{
    email = "test@stu.upt.edu.vn"
    code = "12"
  }

Assert-Status `
  -Actual $r.Status `
  -Expected 400 `
  -Name "OTP not 6 digits"

$r = Invoke-JsonPost `
  -Path "/api/auth/register" `
  -Body @{
    fullName = "A"
    studentId = "!"
    email = "abc@gmail.com"
    password = "1"
  }

Assert-Status `
  -Actual $r.Status `
  -Expected 400 `
  -Name "Register invalid payload"

Write-Host ""
Write-Host "2) Rate-limit test (login)" -ForegroundColor Cyan
Write-Host "   Script se gui 11 request sai co cung email." -ForegroundColor DarkGray

$lastStatus = 0
$retryAfter = $null

for ($i = 1; $i -le 11; $i++) {
  $r = Invoke-JsonPost `
    -Path "/api/auth/login" `
    -Body @{
      email = "ratelimit-test@upt.edu.vn"
      password = "wrong-password"
    }

  $lastStatus = $r.Status

  if ($r.Headers["Retry-After"]) {
    $retryAfter = $r.Headers["Retry-After"]
  }

  Write-Host "   Attempt $i -> HTTP $lastStatus"
}

Assert-Status `
  -Actual $lastStatus `
  -Expected 429 `
  -Name "Login request #11 rate limited"

if ($retryAfter) {
  Write-Host "[PASS] Retry-After header = $retryAfter" -ForegroundColor Green
}
else {
  Write-Host "[WARN] Khong doc duoc Retry-After header tu PowerShell runtime." -ForegroundColor Yellow
}

Write-Host ""

if ($failed) {
  Write-Host "PART 8A/8B RESULT: FAIL" -ForegroundColor Red
  exit 1
}

Write-Host "PART 8A/8B RESULT: PASS" -ForegroundColor Green
exit 0
