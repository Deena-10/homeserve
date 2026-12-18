<#
.SYNOPSIS
    Runs an end-to-end smoke test of HomeServe modules 1 to 8 through the API gateway.

.DESCRIPTION
    Compatible with Windows PowerShell 5.1.
    Reads ADMIN_EMAIL and ADMIN_PASSWORD from the repository .env without printing them.
    Refuses non-localhost BaseUrl values unless -Force is passed.

.PARAMETER BaseUrl
    Gateway base URL. Defaults to http://localhost:8080.

.PARAMETER Force
    Allows running against a non-localhost BaseUrl.
#>
[CmdletBinding()]
param(
    [string]$BaseUrl = 'http://localhost:8080',
    [switch]$Force
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Net.Http

$base = $BaseUrl.TrimEnd('/')
$parsedUri = $null
if (-not [System.Uri]::TryCreate($base, [System.UriKind]::Absolute, [ref]$parsedUri)) {
    throw "Invalid BaseUrl: '$BaseUrl'"
}
if ($parsedUri.Scheme -notin @('http', 'https')) {
    throw "Unsupported URL scheme '$($parsedUri.Scheme)'. Use http or https."
}
$localHosts = @('localhost', '127.0.0.1', '::1')
if ((-not $Force) -and ($parsedUri.Host.ToLowerInvariant() -notin $localHosts)) {
    throw "Refusing to run against non-localhost host '$($parsedUri.Host)'. Pass -Force to override."
}

function Read-DotEnvValue {
    param([string]$EnvFilePath, [string]$Key)
    if (-not (Test-Path -LiteralPath $EnvFilePath)) {
        throw "Missing .env file at $EnvFilePath"
    }
    foreach ($rawLine in [System.IO.File]::ReadAllLines($EnvFilePath)) {
        $line = $rawLine.Trim()
        if ([string]::IsNullOrWhiteSpace($line) -or $line.StartsWith('#')) { continue }
        $eqIndex = $line.IndexOf('=')
        if ($eqIndex -lt 1) { continue }
        if ($line.Substring(0, $eqIndex).Trim() -eq $Key) {
            $value = $line.Substring($eqIndex + 1).Trim()
            if (($value.Length -ge 2) -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))) {
                $value = $value.Substring(1, $value.Length - 2)
            }
            return $value
        }
    }
    return $null
}

$script:httpClientHandler = New-Object System.Net.Http.HttpClientHandler
$script:httpClient = New-Object System.Net.Http.HttpClient($script:httpClientHandler)
$script:httpClient.Timeout = [TimeSpan]::FromSeconds(30)

function Invoke-RawHttp {
    param(
        [string]$Method,
        [string]$Path,
        [string]$Token = $null,
        $Body = $null,
        $RawBody = $null,
        [string]$ContentType = 'application/json',
        [hashtable]$ExtraHeaders = @{}
    )

    $req = New-Object System.Net.Http.HttpRequestMessage([System.Net.Http.HttpMethod]::new($Method), "$base$Path")
    if (-not [string]::IsNullOrWhiteSpace($Token)) {
        $req.Headers.Authorization = New-Object System.Net.Http.Headers.AuthenticationHeaderValue('Bearer', $Token)
    }
    foreach ($k in $ExtraHeaders.Keys) {
        [void]$req.Headers.TryAddWithoutValidation($k, [string]$ExtraHeaders[$k])
    }
    if ($null -ne $RawBody) {
        $req.Content = New-Object System.Net.Http.StringContent($RawBody, [System.Text.Encoding]::UTF8, $ContentType)
    } elseif ($null -ne $Body) {
        $json = $Body | ConvertTo-Json -Depth 10 -Compress
        $req.Content = New-Object System.Net.Http.StringContent($json, [System.Text.Encoding]::UTF8, $ContentType)
    }

    $resp = $script:httpClient.SendAsync($req).GetAwaiter().GetResult()
    $bytes = $resp.Content.ReadAsByteArrayAsync().GetAwaiter().GetResult()
    $text = [System.Text.Encoding]::UTF8.GetString($bytes)
    $parsedJson = $null
    if (-not [string]::IsNullOrWhiteSpace($text)) {
        try { $parsedJson = $text | ConvertFrom-Json } catch { $parsedJson = $null }
    }
    $headersOut = @{}
    foreach ($h in $resp.Headers) { $headersOut[$h.Key.ToLowerInvariant()] = ($h.Value -join ',') }
    foreach ($h in $resp.Content.Headers) { $headersOut[$h.Key.ToLowerInvariant()] = ($h.Value -join ',') }

    return [pscustomobject]@{
        Status  = [int]$resp.StatusCode
        Text    = $text
        Bytes   = $bytes
        Json    = $parsedJson
        Headers = $headersOut
    }
}

function Invoke-MultipartUpload {
    param(
        [string]$Path,
        [string]$Token,
        [byte[]]$Bytes,
        [string]$FileName,
        [string]$ContentType,
        [hashtable]$Fields = @{}
    )

    $req = New-Object System.Net.Http.HttpRequestMessage([System.Net.Http.HttpMethod]::Post, "$base$Path")
    $req.Headers.Authorization = New-Object System.Net.Http.Headers.AuthenticationHeaderValue('Bearer', $Token)
    $multipart = New-Object System.Net.Http.MultipartFormDataContent
    foreach ($k in $Fields.Keys) {
        $multipart.Add((New-Object System.Net.Http.StringContent([string]$Fields[$k])), $k)
    }
    $fileContent = New-Object System.Net.Http.ByteArrayContent(, $Bytes)
    $fileContent.Headers.ContentType = [System.Net.Http.Headers.MediaTypeHeaderValue]::Parse($ContentType)
    $multipart.Add($fileContent, 'file', $FileName)
    $req.Content = $multipart

    $resp = $script:httpClient.SendAsync($req).GetAwaiter().GetResult()
    $text = $resp.Content.ReadAsStringAsync().GetAwaiter().GetResult()
    $parsedJson = $null
    if (-not [string]::IsNullOrWhiteSpace($text)) {
        try { $parsedJson = $text | ConvertFrom-Json } catch { $parsedJson = $null }
    }
    return [pscustomobject]@{
        Status = [int]$resp.StatusCode
        Text   = $text
        Json   = $parsedJson
    }
}

$script:passed = 0
$script:failed = 0

function Run-Check {
    param([string]$Name, [scriptblock]$Action)
    try {
        & $Action
        Write-Host "[PASS] $Name"
        $script:passed++
    } catch {
        Write-Host "[FAIL] $Name : $($_.Exception.Message)"
        $script:failed++
    }
}

function Assert-True {
    param([bool]$Condition, [string]$Message)
    if (-not $Condition) { throw $Message }
}

$repoRoot = Split-Path -Parent $PSScriptRoot
$envPath = Join-Path $repoRoot '.env'
$adminEmail = Read-DotEnvValue -EnvFilePath $envPath -Key 'ADMIN_EMAIL'
$adminPassword = Read-DotEnvValue -EnvFilePath $envPath -Key 'ADMIN_PASSWORD'
if ([string]::IsNullOrWhiteSpace($adminEmail) -or [string]::IsNullOrWhiteSpace($adminPassword)) {
    throw 'ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env before running smoke-test.ps1'
}

$runTag = ([guid]::NewGuid().ToString('N')).Substring(0, 8)
$rng = New-Object System.Random
$custPhone = "9" + $rng.Next(100000000, 999999999).ToString()
$provPhone = "8" + $rng.Next(100000000, 999999999).ToString()
$custEmail = "smoke.cust.$runTag@example.com"
$provEmail = "smoke.prov.$runTag@example.com"
$pass1 = 'SmokePass123!'
$pass2 = 'SmokePass456!'
$tinyPngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
$pngBytes = [System.Convert]::FromBase64String($tinyPngBase64)

$state = @{
    adminToken        = $null
    custId            = $null
    custToken         = $null
    custRefresh       = $null
    provToken         = $null
    provProfileId     = $null
    serviceId         = $null
    addressId         = $null
    docId             = $null
    bookingId         = $null
    secondBookingId   = $null
}

try {
    Run-Check 'gateway-health' {
        $r = Invoke-RawHttp -Method 'GET' -Path '/actuator/health'
        Assert-True ($r.Status -eq 200) "Expected 200, got $($r.Status)"
        Assert-True ($r.Json.status -eq 'UP') "Expected UP, got $($r.Text)"
    }

    Run-Check 'forged-x-user-role-rejected' {
        $r = Invoke-RawHttp -Method 'GET' -Path '/api/admin/auth/users' -ExtraHeaders @{
            'X-User-Id'   = '00000000-0000-0000-0000-000000000001'
            'X-User-Role' = 'ADMIN'
        }
        Assert-True ($r.Status -eq 401) "Expected 401, got $($r.Status)"
    }

    Run-Check 'admin-login' {
        $r = Invoke-RawHttp -Method 'POST' -Path '/api/auth/login' -Body @{
            email    = $adminEmail
            password = $adminPassword
        }
        Assert-True ($r.Status -eq 200 -and -not [string]::IsNullOrWhiteSpace($r.Json.accessToken)) "Admin login failed: $($r.Status)"
        $state.adminToken = $r.Json.accessToken
    }
    $adminEmail = $null
    $adminPassword = $null

    Run-Check 'auth-register-login-refresh-reuse-logout' {
        $reg = Invoke-RawHttp -Method 'POST' -Path '/api/auth/register' -Body @{
            name     = 'Smoke Customer'
            email    = $custEmail
            phone    = $custPhone
            password = $pass1
            role     = 'CUSTOMER'
        }
        Assert-True ($reg.Status -eq 201) "Register expected 201, got $($reg.Status): $($reg.Text)"
        $state.custId = $reg.Json.user.id

        $ref1 = Invoke-RawHttp -Method 'POST' -Path '/api/auth/refresh' -Body @{ refreshToken = $reg.Json.refreshToken }
        Assert-True ($ref1.Status -eq 200) "Refresh expected 200, got $($ref1.Status)"

        $reuse = Invoke-RawHttp -Method 'POST' -Path '/api/auth/refresh' -Body @{ refreshToken = $reg.Json.refreshToken }
        Assert-True ($reuse.Status -eq 401) "Reused refresh token expected 401, got $($reuse.Status)"

        $login = Invoke-RawHttp -Method 'POST' -Path '/api/auth/login' -Body @{ email = $custEmail; password = $pass1 }
        Assert-True ($login.Status -eq 200) "Login after reuse expected 200, got $($login.Status)"

        $logout = Invoke-RawHttp -Method 'POST' -Path '/api/auth/logout' -Token $login.Json.accessToken -Body @{ refreshToken = $login.Json.refreshToken }
        Assert-True ($logout.Status -eq 204) "Logout expected 204, got $($logout.Status)"

        $afterLogout = Invoke-RawHttp -Method 'POST' -Path '/api/auth/refresh' -Body @{ refreshToken = $login.Json.refreshToken }
        Assert-True ($afterLogout.Status -eq 401) "Refresh after logout expected 401, got $($afterLogout.Status)"
    }

    Run-Check 'auth-change-password' {
        $login1 = Invoke-RawHttp -Method 'POST' -Path '/api/auth/login' -Body @{ email = $custEmail; password = $pass1 }
        Assert-True ($login1.Status -eq 200) "Login1 failed: $($login1.Status)"

        $chg = Invoke-RawHttp -Method 'POST' -Path '/api/auth/change-password' -Token $login1.Json.accessToken -Body @{
            currentPassword = $pass1
            newPassword     = $pass2
        }
        Assert-True ($chg.Status -eq 204) "Change password expected 204, got $($chg.Status)"

        $oldLogin = Invoke-RawHttp -Method 'POST' -Path '/api/auth/login' -Body @{ email = $custEmail; password = $pass1 }
        Assert-True ($oldLogin.Status -eq 401) "Old password should fail with 401, got $($oldLogin.Status)"

        $login2 = Invoke-RawHttp -Method 'POST' -Path '/api/auth/login' -Body @{ email = $custEmail; password = $pass2 }
        Assert-True ($login2.Status -eq 200) "New password login failed: $($login2.Status)"
        $state.custToken = $login2.Json.accessToken
        $state.custRefresh = $login2.Json.refreshToken
    }

    Run-Check 'standard-error-404-405-415' {
        $r404 = Invoke-RawHttp -Method 'GET' -Path '/api/catalog/services/00000000-0000-0000-0000-000000000000'
        Assert-True ($r404.Status -eq 404 -and $r404.Json.status -eq 404 -and -not [string]::IsNullOrWhiteSpace($r404.Json.message)) "404 check failed: $($r404.Status) $($r404.Text)"

        $r405 = Invoke-RawHttp -Method 'DELETE' -Path '/api/users/me' -Token $state.custToken
        Assert-True ($r405.Status -eq 405 -and $r405.Json.status -eq 405) "405 check failed: $($r405.Status) $($r405.Text)"

        $r415 = Invoke-RawHttp -Method 'POST' -Path '/api/auth/login' -RawBody 'plain' -ContentType 'text/plain'
        Assert-True ($r415.Status -eq 415 -and $r415.Json.status -eq 415) "415 check failed: $($r415.Status) $($r415.Text)"
    }

    Run-Check 'public-catalog' {
        $cats = Invoke-RawHttp -Method 'GET' -Path '/api/catalog/categories'
        Assert-True ($cats.Status -eq 200 -and @($cats.Json).Count -ge 1) "Categories failed: $($cats.Status)"
        $svcs = Invoke-RawHttp -Method 'GET' -Path '/api/catalog/services?page=0&size=20'
        Assert-True ($svcs.Status -eq 200 -and @($svcs.Json.content).Count -ge 1) "Services failed: $($svcs.Status)"
        $state.serviceId = $svcs.Json.content[0].id
    }

    Run-Check 'customer-profile-and-address' {
        $me = Invoke-RawHttp -Method 'GET' -Path '/api/users/me' -Token $state.custToken
        Assert-True ($me.Status -eq 200) "GET /api/users/me failed: $($me.Status)"

        $addr = Invoke-RawHttp -Method 'POST' -Path '/api/users/me/addresses' -Token $state.custToken -Body @{
            label     = 'Smoke Home'
            line1     = '100 Race Course Rd'
            line2     = 'Near Clock Tower'
            city      = 'Coimbatore'
            state     = 'Tamil Nadu'
            pincode   = '641018'
            isDefault = $true
        }
        Assert-True ($addr.Status -eq 201) "Create address expected 201, got $($addr.Status): $($addr.Text)"
        $state.addressId = $addr.Json.id
    }

    Run-Check 'provider-onboarding-storage-and-approval' {
        $reg = Invoke-RawHttp -Method 'POST' -Path '/api/auth/register' -Body @{
            name     = 'Smoke Provider'
            email    = $provEmail
            phone    = $provPhone
            password = $pass1
            role     = 'PROVIDER'
        }
        Assert-True ($reg.Status -eq 201) "Provider register expected 201, got $($reg.Status)"
        $state.provToken = $reg.Json.accessToken

        $prof = Invoke-RawHttp -Method 'POST' -Path '/api/provider/profile' -Token $state.provToken -Body @{
            displayName     = "Smoke Pro $runTag"
            bio             = 'Smoke test provider in Coimbatore'
            experienceYears = 3
            city            = 'Coimbatore'
            serviceRadiusKm = 15
        }
        Assert-True ($prof.Status -eq 201 -or $prof.Status -eq 200) "Provider profile failed: $($prof.Status)"
        $state.provProfileId = $prof.Json.id

        $svcs = Invoke-RawHttp -Method 'PUT' -Path '/api/provider/services' -Token $state.provToken -Body @{
            items = @(@{ serviceId = $state.serviceId; customPrice = 499 })
        }
        Assert-True ($svcs.Status -eq 200) "Provider services failed: $($svcs.Status)"

        $avail = Invoke-RawHttp -Method 'PUT' -Path '/api/provider/availability' -Token $state.provToken -Body @{
            slots = @(@{ dayOfWeek = 1; startTime = '09:00:00'; endTime = '18:00:00' })
        }
        Assert-True ($avail.Status -eq 200) "Provider availability failed: $($avail.Status)"

        $up = Invoke-MultipartUpload -Path '/api/provider/documents' -Token $state.provToken -Bytes $pngBytes -FileName 'id.png' -ContentType 'image/png' -Fields @{ docType = 'ID_PROOF' }
        Assert-True ($up.Status -eq 201 -or $up.Status -eq 200) "Doc upload failed: $($up.Status): $($up.Text)"
        $state.docId = $up.Json.id

        $dl = Invoke-RawHttp -Method 'GET' -Path "/api/provider/documents/$($state.docId)/file" -Token $state.provToken
        Assert-True ($dl.Status -eq 200 -and $dl.Bytes.Length -eq $pngBytes.Length) "Doc download failed: $($dl.Status)"

        $approve = Invoke-RawHttp -Method 'PATCH' -Path "/api/admin/providers/$($state.provProfileId)/verification" -Token $state.adminToken -Body @{
            status  = 'APPROVED'
            remarks = 'Smoke test approval'
        }
        Assert-True ($approve.Status -eq 200 -and $approve.Json.verificationStatus -eq 'APPROVED') "Approve failed: $($approve.Status): $($approve.Text)"

        $online = Invoke-RawHttp -Method 'PATCH' -Path '/api/provider/online' -Token $state.provToken -Body @{ online = $true }
        Assert-True ($online.Status -eq 200 -and $online.Json.online -eq $true) "Online toggle failed: $($online.Status)"

        $pub = Invoke-RawHttp -Method 'GET' -Path "/api/providers?city=Coimbatore&serviceId=$($state.serviceId)"
        Assert-True ($pub.Status -eq 200 -and @($pub.Json.content | Where-Object { $_.id -eq $state.provProfileId }).Count -eq 1) 'Approved provider missing from public list'
    }

    Run-Check 'booking-photo-accept-otp-complete' {
        $start = [DateTimeOffset]::UtcNow.AddDays(2).ToString('yyyy-MM-ddTHH:mm:ssZ')
        $bk = Invoke-RawHttp -Method 'POST' -Path '/api/bookings' -Token $state.custToken -Body @{
            serviceId      = $state.serviceId
            scheduledStart = $start
            addressId      = $state.addressId
            description    = 'Smoke test booking issue'
        }
        Assert-True ($bk.Status -eq 201) "Create booking failed: $($bk.Status): $($bk.Text)"
        $state.bookingId = $bk.Json.id
        $otp = $bk.Json.completionOtp

        $photo = Invoke-MultipartUpload -Path "/api/bookings/$($state.bookingId)/images" -Token $state.custToken -Bytes $pngBytes -FileName 'issue.png' -ContentType 'image/png'
        Assert-True ($photo.Status -eq 201 -or $photo.Status -eq 200) "Booking photo upload failed: $($photo.Status)"

        $delPhoto = Invoke-RawHttp -Method 'DELETE' -Path "/api/bookings/$($state.bookingId)/images/$($photo.Json.id)" -Token $state.custToken
        Assert-True ($delPhoto.Status -eq 204) "Booking photo delete expected 204, got $($delPhoto.Status)"

        $acc = Invoke-RawHttp -Method 'POST' -Path "/api/provider/bookings/$($state.bookingId)/accept" -Token $state.provToken
        Assert-True ($acc.Status -eq 200 -and $acc.Json.status -eq 'ACCEPTED') "Accept failed: $($acc.Status)"

        $otw = Invoke-RawHttp -Method 'POST' -Path "/api/provider/bookings/$($state.bookingId)/status" -Token $state.provToken -Body @{ status = 'PROVIDER_ON_THE_WAY' }
        Assert-True ($otw.Status -eq 200) "On-the-way failed: $($otw.Status)"

        $inp = Invoke-RawHttp -Method 'POST' -Path "/api/provider/bookings/$($state.bookingId)/status" -Token $state.provToken -Body @{ status = 'IN_PROGRESS' }
        Assert-True ($inp.Status -eq 200) "In-progress failed: $($inp.Status)"

        $comp = Invoke-RawHttp -Method 'POST' -Path "/api/provider/bookings/$($state.bookingId)/status" -Token $state.provToken -Body @{
            status = 'COMPLETED'
            otp    = $otp
            note   = 'Smoke completed'
        }
        Assert-True ($comp.Status -eq 200 -and $comp.Json.status -eq 'COMPLETED') "Complete failed: $($comp.Status): $($comp.Text)"
    }

    Run-Check 'invoice-and-review-and-rating' {
        $inv = Invoke-RawHttp -Method 'GET' -Path "/api/bookings/$($state.bookingId)/invoice" -Token $state.custToken
        Assert-True ($inv.Status -eq 200 -and $inv.Json.invoiceNumber -like 'HS-*') "Invoice check failed: $($inv.Status): $($inv.Text)"

        $rev = Invoke-RawHttp -Method 'POST' -Path "/api/bookings/$($state.bookingId)/review" -Token $state.custToken -Body @{
            rating  = 5
            comment = 'Great smoke service'
        }
        Assert-True ($rev.Status -eq 201) "Review expected 201, got $($rev.Status): $($rev.Text)"

        $pubProv = Invoke-RawHttp -Method 'GET' -Path "/api/providers/$($state.provProfileId)"
        Assert-True ($pubProv.Status -eq 200 -and $pubProv.Json.ratingCount -ge 1) "Rating update not reflected: $($pubProv.Text)"
    }

    Run-Check 'admin-bookings-assign-stats-and-earnings' {
        $start2 = [DateTimeOffset]::UtcNow.AddDays(4).ToString('yyyy-MM-ddTHH:mm:ssZ')
        $bk2 = Invoke-RawHttp -Method 'POST' -Path '/api/bookings' -Token $state.custToken -Body @{
            serviceId      = $state.serviceId
            scheduledStart = $start2
            addressId      = $state.addressId
            description    = 'Smoke test booking for admin assignment'
        }
        Assert-True ($bk2.Status -eq 201) "Create second booking failed: $($bk2.Status)"
        $state.secondBookingId = $bk2.Json.id

        $list = Invoke-RawHttp -Method 'GET' -Path '/api/admin/bookings?page=0&size=20' -Token $state.adminToken
        Assert-True ($list.Status -eq 200 -and @($list.Json.content).Count -ge 2) "Admin bookings list failed: $($list.Status)"

        $assign = Invoke-RawHttp -Method 'PATCH' -Path "/api/admin/bookings/$($state.secondBookingId)/assign" -Token $state.adminToken -Body @{
            providerId = $state.provProfileId
            reason     = 'Smoke assignment'
        }
        Assert-True ($assign.Status -eq 200 -and $assign.Json.status -eq 'ACCEPTED') "Admin assign failed: $($assign.Status): $($assign.Text)"

        $cancel = Invoke-RawHttp -Method 'POST' -Path "/api/admin/bookings/$($state.secondBookingId)/cancel" -Token $state.adminToken -Body @{
            reason = 'Smoke cleanup'
        }
        Assert-True ($cancel.Status -eq 200 -and $cancel.Json.status -eq 'CANCELLED') "Admin cancel failed: $($cancel.Status)"

        $bStats = Invoke-RawHttp -Method 'GET' -Path '/api/admin/stats/bookings' -Token $state.adminToken
        $pStats = Invoke-RawHttp -Method 'GET' -Path '/api/admin/providers/stats' -Token $state.adminToken
        $aStats = Invoke-RawHttp -Method 'GET' -Path '/api/admin/auth/stats' -Token $state.adminToken
        Assert-True ($bStats.Status -eq 200 -and $pStats.Status -eq 200 -and $aStats.Status -eq 200) 'Admin stats endpoints failed'

        $earn = Invoke-RawHttp -Method 'GET' -Path '/api/provider/earnings?groupBy=day' -Token $state.provToken
        Assert-True ($earn.Status -eq 200 -and $earn.Json.completedJobCount -ge 1) "Provider earnings failed: $($earn.Status): $($earn.Text)"
    }

    Run-Check 'admin-block-and-unblock-user' {
        $blk = Invoke-RawHttp -Method 'PATCH' -Path "/api/admin/auth/users/$($state.custId)/status" -Token $state.adminToken -Body @{
            status = 'BLOCKED'
            reason = 'Smoke block check'
        }
        Assert-True ($blk.Status -eq 200 -and $blk.Json.status -eq 'BLOCKED') "Block failed: $($blk.Status)"

        $blockedLogin = Invoke-RawHttp -Method 'POST' -Path '/api/auth/login' -Body @{ email = $custEmail; password = $pass2 }
        Assert-True ($blockedLogin.Status -eq 403 -or $blockedLogin.Status -eq 401) "Blocked login expected 403/401, got $($blockedLogin.Status)"

        $unblk = Invoke-RawHttp -Method 'PATCH' -Path "/api/admin/auth/users/$($state.custId)/status" -Token $state.adminToken -Body @{
            status = 'ACTIVE'
            reason = 'Smoke unblock cleanup'
        }
        Assert-True ($unblk.Status -eq 200 -and $unblk.Json.status -eq 'ACTIVE') "Unblock failed: $($unblk.Status)"
    }

    Run-Check 'rate-limit-429-with-forged-xff-check' {
        $rlEmail = "smoke.rl.$runTag@example.com"
        $hit429 = $false
        $hasRetryAfter = $false
        for ($i = 1; $i -le 15; $i++) {
            $resp = Invoke-RawHttp -Method 'POST' -Path '/api/auth/login' -Body @{
                email    = $rlEmail
                password = 'WrongPassword1!'
            } -ExtraHeaders @{
                'X-Forwarded-For' = "203.0.113.$i"
            }
            if ($resp.Status -eq 429) {
                $hit429 = $true
                $hasRetryAfter = $resp.Headers.ContainsKey('retry-after') -and ([int]$resp.Headers['retry-after'] -ge 1)
                Assert-True ($null -ne $resp.Json -and $resp.Json.status -eq 429) "429 response not in standard JSON format: $($resp.Text)"
                break
            }
        }
        Assert-True ($hit429 -and $hasRetryAfter) 'Expected HTTP 429 with Retry-After header within 15 attempts'
    }
}
finally {
    if ($null -ne $script:httpClient) { $script:httpClient.Dispose() }
    if ($null -ne $script:httpClientHandler) { $script:httpClientHandler.Dispose() }
}

Write-Host ''
Write-Host ("Smoke test summary: {0} passed, {1} failed" -f $script:passed, $script:failed)
if ($script:failed -gt 0) {
    exit 1
}
exit 0
