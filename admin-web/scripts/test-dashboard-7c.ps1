param(
  [string]$BaseUrl = "http://localhost:3000"
)

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " UPT LIFE - DASHBOARD 7C SMOKE TEST" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

if ([string]::IsNullOrWhiteSpace($env:ADMIN_TOKEN)) {
  Write-Host "Chua co bien moi truong ADMIN_TOKEN." -ForegroundColor Yellow
  Write-Host ""
  Write-Host "Trong PowerShell hien tai, chay:" -ForegroundColor Yellow
  Write-Host '$env:ADMIN_TOKEN="ADMIN_JWT_CUA_BAN"' -ForegroundColor White
  Write-Host ""
  Write-Host "Sau do chay lai script." -ForegroundColor Yellow
  exit 1
}

$headers = @{
  Authorization = "Bearer $($env:ADMIN_TOKEN)"
}

$url = "$BaseUrl/api/admin/dashboard"

Write-Host "GET $url" -ForegroundColor DarkGray

try {
  $response = Invoke-RestMethod `
    -Method Get `
    -Uri $url `
    -Headers $headers
}
catch {
  Write-Host ""
  Write-Host "[FAIL] Khong goi duoc Dashboard API." -ForegroundColor Red

  if ($_.Exception.Response) {
    Write-Host "HTTP status: $([int]$_.Exception.Response.StatusCode)" -ForegroundColor Red
  }

  Write-Host $_.Exception.Message -ForegroundColor Red
  exit 1
}

$failed = $false

function Assert-Test {
  param(
    [bool]$Condition,
    [string]$Message
  )

  if ($Condition) {
    Write-Host "[PASS] $Message" -ForegroundColor Green
  }
  else {
    Write-Host "[FAIL] $Message" -ForegroundColor Red
    $script:failed = $true
  }
}

Assert-Test ($response.success -eq $true) `
  "success = true"

Assert-Test ($null -ne $response.generatedAt) `
  "generatedAt ton tai"

Assert-Test ($null -ne $response.data) `
  "data ton tai"

$overview = $response.data.overview
$today = $response.data.today
$trend = @($response.data.trend)
$students = @($response.data.recentStudents)
$reports = @($response.data.recentReports)

Assert-Test ($null -ne $overview) `
  "overview ton tai"

Assert-Test ($null -ne $today) `
  "today ton tai"

Assert-Test ($trend.Count -eq 7) `
  "trend co dung 7 ngay"

Assert-Test ($students.Count -le 5) `
  "recentStudents khong vuot qua 5"

Assert-Test ($reports.Count -le 5) `
  "recentReports khong vuot qua 5"

Assert-Test (
  [int]$overview.reports.open -eq (
    [int]$overview.reports.pending +
    [int]$overview.reports.reviewing
  )
) "reports.open = pending + reviewing"

$numericFields = @(
  "students",
  "onlineStudents",
  "lockedStudents",
  "posts",
  "comments",
  "messages",
  "conversations",
  "clubs",
  "acceptedConnections"
)

foreach ($field in $numericFields) {
  $value = $overview.$field

  Assert-Test (
    $null -ne $value -and
    [double]$value -ge 0
  ) "overview.$field hop le"
}

$todayFields = @(
  "newStudents",
  "posts",
  "messages",
  "reports"
)

foreach ($field in $todayFields) {
  $value = $today.$field

  Assert-Test (
    $null -ne $value -and
    [double]$value -ge 0
  ) "today.$field hop le"
}

foreach ($item in $trend) {
  Assert-Test (
    -not [string]::IsNullOrWhiteSpace([string]$item.date)
  ) "trend item co date"

  Assert-Test (
    [double]$item.students -ge 0 -and
    [double]$item.posts -ge 0 -and
    [double]$item.messages -ge 0
  ) "trend $($item.label) co so lieu hop le"
}

Write-Host ""
Write-Host "------------- CURRENT DATA -------------" -ForegroundColor Cyan
Write-Host "Students:       $($overview.students)"
Write-Host "Online:         $($overview.onlineStudents)"
Write-Host "Locked:         $($overview.lockedStudents)"
Write-Host "Posts:          $($overview.posts)"
Write-Host "Comments:       $($overview.comments)"
Write-Host "Messages:       $($overview.messages)"
Write-Host "Conversations:  $($overview.conversations)"
Write-Host "Clubs:          $($overview.clubs)"
Write-Host "Connections:    $($overview.acceptedConnections)"
Write-Host "Open reports:   $($overview.reports.open)"
Write-Host "----------------------------------------" -ForegroundColor Cyan
Write-Host ""

if ($failed) {
  Write-Host "7C RESULT: FAIL" -ForegroundColor Red
  exit 1
}

Write-Host "7C RESULT: PASS" -ForegroundColor Green
exit 0
