<#
.SYNOPSIS
    Seeds idempotent demo customer and provider accounts through the HomeServe gateway.

.DESCRIPTION
    Compatible with Windows PowerShell 5.1.
    Reads ADMIN_EMAIL and ADMIN_PASSWORD from the repository .env file without printing them.
    Refuses to run against a non-localhost URL unless -Force is passed.

.PARAMETER BaseUrl
    Gateway base URL. Defaults to http://localhost:8080.

.PARAMETER Force
    Required to allow running against a non-localhost BaseUrl.

.PARAMETER WithBookings
    When set, idempotently creates sample addresses and bookings (one completed & reviewed, one requested) for customer1.
#>
[CmdletBinding()]
param(
    [string]$BaseUrl = 'http://localhost:8080',
    [switch]$Force,
    [switch]$WithBookings
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Net.Http

$demoPassword = 'DemoPass123!'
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
    param(
        [string]$EnvFilePath,
        [string]$Key
    )

    if (-not (Test-Path -LiteralPath $EnvFilePath)) {
        throw "Missing .env file at $EnvFilePath"
    }

    foreach ($rawLine in [System.IO.File]::ReadAllLines($EnvFilePath)) {
        $line = $rawLine.Trim()
        if ([string]::IsNullOrWhiteSpace($line) -or $line.StartsWith('#')) {
            continue
        }
        $eqIndex = $line.IndexOf('=')
        if ($eqIndex -lt 1) {
            continue
        }
        $name = $line.Substring(0, $eqIndex).Trim()
        if ($name -eq $Key) {
            $value = $line.Substring($eqIndex + 1).Trim()
            if (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'"))) {
                if ($value.Length -ge 2) {
                    $value = $value.Substring(1, $value.Length - 2)
                }
            }
            return $value
        }
    }

    return $null
}

function Get-HttpStatusCode {
    param($ErrorRecord)

    $response = $ErrorRecord.Exception.Response
    if ($null -ne $response -and $null -ne $response.StatusCode) {
        return [int]$response.StatusCode
    }
    return 0
}

function Invoke-ApiJson {
    param(
        [string]$Method,
        [string]$Path,
        [string]$Token = $null,
        $Body = $null
    )

    $headers = @{}
    if (-not [string]::IsNullOrWhiteSpace($Token)) {
        $headers['Authorization'] = "Bearer $Token"
    }

    $params = @{
        Method      = $Method
        Uri         = "$base$Path"
        Headers     = $headers
        ContentType = 'application/json'
    }

    if ($null -ne $Body) {
        $params['Body'] = ($Body | ConvertTo-Json -Depth 10 -Compress)
    }

    return Invoke-RestMethod @params
}

function Ensure-AccountToken {
    param(
        [string]$Name,
        [string]$Email,
        [string]$Phone,
        [string]$Password,
        [string]$Role
    )

    $registered = $false
    try {
        $regBody = @{
            name     = $Name
            email    = $Email
            phone    = $Phone
            password = $Password
            role     = $Role
        }
        $auth = Invoke-ApiJson -Method 'POST' -Path '/api/auth/register' -Body $regBody
        Write-Host "Created $Role account: $Email"
        $registered = $true
        return $auth.accessToken
    }
    catch {
        $status = Get-HttpStatusCode $_
        if ($status -ne 409) {
            throw
        }
        Write-Host "Account already exists, skipping registration: $Email"
    }

    if (-not $registered) {
        $loginBody = @{
            email    = $Email
            password = $Password
        }
        $auth = Invoke-ApiJson -Method 'POST' -Path '/api/auth/login' -Body $loginBody
        return $auth.accessToken
    }
}

function Upload-DemoPngDocument {
    param(
        [string]$Token,
        [string]$DocType,
        [string]$FileName
    )

    $tinyPngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    $pngBytes = [System.Convert]::FromBase64String($tinyPngBase64)

    $handler = New-Object System.Net.Http.HttpClientHandler
    $client = New-Object System.Net.Http.HttpClient($handler)
    try {
        $client.DefaultRequestHeaders.Authorization = New-Object System.Net.Http.Headers.AuthenticationHeaderValue('Bearer', $Token)
        $multipart = New-Object System.Net.Http.MultipartFormDataContent
        $docTypeContent = New-Object System.Net.Http.StringContent($DocType)
        $multipart.Add($docTypeContent, 'docType')

        $fileContent = New-Object System.Net.Http.ByteArrayContent (, $pngBytes)
        $fileContent.Headers.ContentType = [System.Net.Http.Headers.MediaTypeHeaderValue]::Parse('image/png')
        $multipart.Add($fileContent, 'file', $FileName)

        $response = $client.PostAsync("$base/api/provider/documents", $multipart).GetAwaiter().GetResult()
        $responseBody = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        if (-not $response.IsSuccessStatusCode) {
            throw "Document upload failed with HTTP $([int]$response.StatusCode): $responseBody"
        }
        return ($responseBody | ConvertFrom-Json)
    }
    finally {
        $client.Dispose()
        $handler.Dispose()
    }
}

$repoRoot = Split-Path -Parent $PSScriptRoot
$envPath = Join-Path $repoRoot '.env'

$adminEmail = Read-DotEnvValue -EnvFilePath $envPath -Key 'ADMIN_EMAIL'
$adminPassword = Read-DotEnvValue -EnvFilePath $envPath -Key 'ADMIN_PASSWORD'
if ([string]::IsNullOrWhiteSpace($adminEmail) -or [string]::IsNullOrWhiteSpace($adminPassword)) {
    throw 'ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env before running this script.'
}

Write-Host "Signing in as seeded admin against $base..."
$adminAuth = Invoke-ApiJson -Method 'POST' -Path '/api/auth/login' -Body @{
    email    = $adminEmail
    password = $adminPassword
}
$adminToken = $adminAuth.accessToken
$adminPassword = $null
$adminEmail = $null

Write-Host 'Loading catalog services...'
$catalogPage = Invoke-ApiJson -Method 'GET' -Path '/api/catalog/services?page=0&size=20'
$catalogServices = @($catalogPage.content)
if ($catalogServices.Count -lt 2) {
    throw "Expected at least 2 active catalog services to seed providers, found $($catalogServices.Count)."
}

$customers = @(
    @{
        Name  = 'Asha Nair'
        Email = 'customer1@example.com'
        Phone = '9000000001'
    },
    @{
        Name  = 'Vikram Rao'
        Email = 'customer2@example.com'
        Phone = '9000000002'
    }
)

foreach ($customer in $customers) {
    $customerToken = Ensure-AccountToken `
        -Name $customer.Name `
        -Email $customer.Email `
        -Phone $customer.Phone `
        -Password $demoPassword `
        -Role 'CUSTOMER'
    [void](Invoke-ApiJson -Method 'GET' -Path '/api/users/me' -Token $customerToken)
}

$p1Count = [Math]::Min(3, $catalogServices.Count)
$p1Services = @()
for ($i = 0; $i -lt $p1Count; $i++) {
    $p1Services += @{
        serviceId   = $catalogServices[$i].id
        customPrice = $catalogServices[$i].basePrice
    }
}

$p2Services = @()
$p2Start = if ($catalogServices.Count -gt 2) { 1 } else { 0 }
for ($i = $p2Start; $i -lt $catalogServices.Count -and $p2Services.Count -lt 3; $i++) {
    $p2Services += @{
        serviceId   = $catalogServices[$i].id
        customPrice = $catalogServices[$i].basePrice
    }
}
if ($p2Services.Count -lt 2) {
    $p2Services = $p1Services
}

$weeklySlots = @(1, 2, 3, 4, 5, 6) | ForEach-Object {
    @{
        dayOfWeek = $_
        startTime = '09:00:00'
        endTime   = '18:00:00'
    }
}

$providers = @(
    @{
        Name            = 'Karthik Sundaram'
        Email           = 'provider1@example.com'
        Phone           = '9000000003'
        DisplayName     = 'Karthik Home Care'
        Bio             = 'Experienced home repair and appliance maintenance specialist in Coimbatore.'
        ExperienceYears = 5
        Services        = $p1Services
        DocFileName     = 'karthik-id-proof.png'
    },
    @{
        Name            = 'Meena Krishnan'
        Email           = 'provider2@example.com'
        Phone           = '9000000004'
        DisplayName     = 'Meena Sparkle Services'
        Bio             = 'Reliable deep cleaning and home upkeep specialist serving Coimbatore.'
        ExperienceYears = 4
        Services        = $p2Services
        DocFileName     = 'meena-id-proof.png'
    }
)

foreach ($provider in $providers) {
    $providerToken = Ensure-AccountToken `
        -Name $provider.Name `
        -Email $provider.Email `
        -Phone $provider.Phone `
        -Password $demoPassword `
        -Role 'PROVIDER'

    $profile = $null
    try {
        $profile = Invoke-ApiJson -Method 'GET' -Path '/api/provider/profile' -Token $providerToken
    }
    catch {
        $status = Get-HttpStatusCode $_
        if ($status -ne 404) {
            throw
        }
    }

    if ($null -eq $profile) {
        $profile = Invoke-ApiJson -Method 'POST' -Path '/api/provider/profile' -Token $providerToken -Body @{
            displayName     = $provider.DisplayName
            bio             = $provider.Bio
            experienceYears = $provider.ExperienceYears
            city            = 'Coimbatore'
            serviceRadiusKm = 15
        }
        Write-Host "Created provider profile for $($provider.Email)"
    }

    if ($profile.verificationStatus -ne 'APPROVED') {
        $existingServices = @($profile.services | Where-Object { $null -ne $_ })
        if ($existingServices.Count -lt 2) {
            [void](Invoke-ApiJson -Method 'PUT' -Path '/api/provider/services' -Token $providerToken -Body @{
                items = $provider.Services
            })
        }

        $existingSlots = @($profile.availability | Where-Object { $null -ne $_ })
        if ($existingSlots.Count -eq 0) {
            [void](Invoke-ApiJson -Method 'PUT' -Path '/api/provider/availability' -Token $providerToken -Body @{
                slots = $weeklySlots
            })
        }

        $docsRaw = Invoke-ApiJson -Method 'GET' -Path '/api/provider/documents' -Token $providerToken
        $docs = @($docsRaw | Where-Object { $null -ne $_ })
        $hasIdProof = @($docs | Where-Object { $_.docType -eq 'ID_PROOF' }).Count -gt 0
        if (-not $hasIdProof) {
            [void](Upload-DemoPngDocument -Token $providerToken -DocType 'ID_PROOF' -FileName $provider.DocFileName)
        }

        if ($profile.verificationStatus -eq 'REJECTED') {
            $profile = Invoke-ApiJson -Method 'POST' -Path '/api/provider/verification/resubmit' -Token $providerToken
        }

        $profile = Invoke-ApiJson -Method 'PATCH' -Path "/api/admin/providers/$($profile.id)/verification" -Token $adminToken -Body @{
            status  = 'APPROVED'
            remarks = 'Approved by demo seed script'
        }
        Write-Host "Approved provider profile: $($provider.Email)"
    }

    if (-not $profile.online) {
        [void](Invoke-ApiJson -Method 'PATCH' -Path '/api/provider/online' -Token $providerToken -Body @{
            online = $true
        })
        Write-Host "Set provider online: $($provider.Email)"
    }
}

if ($WithBookings) {
    $customer1Auth = Invoke-ApiJson -Method 'POST' -Path '/api/auth/login' -Body @{
        email    = 'customer1@example.com'
        password = $demoPassword
    }
    $customer1Token = $customer1Auth.accessToken

    $provider1Auth = Invoke-ApiJson -Method 'POST' -Path '/api/auth/login' -Body @{
        email    = 'provider1@example.com'
        password = $demoPassword
    }
    $provider1Token = $provider1Auth.accessToken

    $existingAddressesRaw = Invoke-ApiJson -Method 'GET' -Path '/api/users/me/addresses' -Token $customer1Token
    $existingAddresses = @($existingAddressesRaw | Where-Object { $null -ne $_ })
    $coimbatoreAddr = $existingAddresses | Where-Object { $_.city -eq 'Coimbatore' } | Select-Object -First 1
    if ($null -eq $coimbatoreAddr) {
        $coimbatoreAddr = Invoke-ApiJson -Method 'POST' -Path '/api/users/me/addresses' -Token $customer1Token -Body @{
            label     = 'Home'
            line1     = '12 RS Puram'
            line2     = 'Near Brookefields'
            city      = 'Coimbatore'
            state     = 'Tamil Nadu'
            pincode   = '641002'
            isDefault = $true
        }
        Write-Host 'Created sample Coimbatore address for customer1@example.com'
    }

    $myBookingsPage = Invoke-ApiJson -Method 'GET' -Path '/api/bookings/my?page=0&size=20' -Token $customer1Token
    $existingBookings = @($myBookingsPage.content | Where-Object { $null -ne $_ })

    $hasCompleted = @($existingBookings | Where-Object { $_.status -eq 'COMPLETED' }).Count -gt 0
    if (-not $hasCompleted) {
        $completedStart = [DateTimeOffset]::UtcNow.AddDays(1).ToString('yyyy-MM-ddTHH:mm:ssZ')
        $doneBooking = Invoke-ApiJson -Method 'POST' -Path '/api/bookings' -Token $customer1Token -Body @{
            serviceId      = $catalogServices[0].id
            scheduledStart = $completedStart
            addressId      = $coimbatoreAddr.id
            description    = 'Demo completed service inspection and cleanup'
        }
        $otp = $doneBooking.completionOtp
        [void](Invoke-ApiJson -Method 'POST' -Path "/api/provider/bookings/$($doneBooking.id)/accept" -Token $provider1Token)
        [void](Invoke-ApiJson -Method 'POST' -Path "/api/provider/bookings/$($doneBooking.id)/status" -Token $provider1Token -Body @{
            status = 'PROVIDER_ON_THE_WAY'
        })
        [void](Invoke-ApiJson -Method 'POST' -Path "/api/provider/bookings/$($doneBooking.id)/status" -Token $provider1Token -Body @{
            status = 'IN_PROGRESS'
        })
        [void](Invoke-ApiJson -Method 'POST' -Path "/api/provider/bookings/$($doneBooking.id)/status" -Token $provider1Token -Body @{
            status = 'COMPLETED'
            otp    = $otp
            note   = 'Demo job completed cleanly'
        })
        [void](Invoke-ApiJson -Method 'POST' -Path "/api/bookings/$($doneBooking.id)/review" -Token $customer1Token -Body @{
            rating  = 5
            comment = 'Punctual and thorough service!'
        })
        Write-Host "Seeded completed and reviewed demo booking: $($doneBooking.id)"
    }
    else {
        Write-Host 'Completed demo booking already exists, skipping.'
    }

    $hasRequested = @($existingBookings | Where-Object { $_.status -eq 'REQUESTED' }).Count -gt 0
    if (-not $hasRequested) {
        $openStart = [DateTimeOffset]::UtcNow.AddDays(3).ToString('yyyy-MM-ddTHH:mm:ssZ')
        $openBooking = Invoke-ApiJson -Method 'POST' -Path '/api/bookings' -Token $customer1Token -Body @{
            serviceId      = $catalogServices[0].id
            scheduledStart = $openStart
            addressId      = $coimbatoreAddr.id
            description    = 'Demo pending booking request ready for provider accept'
        }
        Write-Host "Seeded open REQUESTED demo booking: $($openBooking.id)"
    }
    else {
        Write-Host 'Open REQUESTED demo booking already exists, skipping.'
    }
}

Write-Host ''
Write-Host 'Seeded demo accounts:'
$summary = @(
    [pscustomobject]@{ Role = 'CUSTOMER'; Email = 'customer1@example.com'; Phone = '9000000001'; Password = $demoPassword },
    [pscustomobject]@{ Role = 'CUSTOMER'; Email = 'customer2@example.com'; Phone = '9000000002'; Password = $demoPassword },
    [pscustomobject]@{ Role = 'PROVIDER'; Email = 'provider1@example.com'; Phone = '9000000003'; Password = $demoPassword },
    [pscustomobject]@{ Role = 'PROVIDER'; Email = 'provider2@example.com'; Phone = '9000000004'; Password = $demoPassword }
)
$summary | Format-Table -AutoSize
