<#
.SYNOPSIS
    Verifies all 5 HomeServe backend services fail fast when SPRING_PROFILES_ACTIVE=prod without secrets.

.DESCRIPTION
    Compatible with Windows PowerShell 5.1.
    Runs each service JAR with SPRING_PROFILES_ACTIVE=prod after clearing secret and prod-required
    environment variables, verifies non-zero exit with a missing-placeholder error, and prints the
    required production environment variables per service.

.PARAMETER SkipBuild
    Skip building the JAR with Maven if target/*.jar is missing or outdated.
#>
[CmdletBinding()]
param(
    [switch]$SkipBuild
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot

$services = @(
    @{
        Name = 'gateway'
        Path = Join-Path $repoRoot 'backend\gateway'
        RequiredVars = @('AUTH_SERVICE_URL', 'USER_SERVICE_URL', 'CATALOG_SERVICE_URL', 'BOOKING_SERVICE_URL', 'ALLOWED_ORIGINS', 'JWT_SECRET')
    },
    @{
        Name = 'auth-service'
        Path = Join-Path $repoRoot 'backend\auth-service'
        RequiredVars = @('POSTGRES_PASSWORD', 'JWT_SECRET', 'INTERNAL_API_KEY', 'ADMIN_EMAIL', 'ADMIN_PASSWORD')
    },
    @{
        Name = 'user-service'
        Path = Join-Path $repoRoot 'backend\user-service'
        RequiredVars = @('POSTGRES_PASSWORD', 'JWT_SECRET', 'INTERNAL_API_KEY', 'CATALOG_SERVICE_URL', 'STORAGE_ENDPOINT', 'STORAGE_BUCKET', 'STORAGE_ACCESS_KEY', 'STORAGE_SECRET_KEY')
    },
    @{
        Name = 'catalog-service'
        Path = Join-Path $repoRoot 'backend\catalog-service'
        RequiredVars = @('POSTGRES_PASSWORD', 'JWT_SECRET', 'INTERNAL_API_KEY')
    },
    @{
        Name = 'booking-service'
        Path = Join-Path $repoRoot 'backend\booking-service'
        RequiredVars = @('POSTGRES_PASSWORD', 'JWT_SECRET', 'INTERNAL_API_KEY', 'OTP_SECRET', 'CATALOG_SERVICE_URL', 'USER_SERVICE_URL', 'AUTH_SERVICE_URL', 'STORAGE_ENDPOINT', 'STORAGE_BUCKET', 'STORAGE_ACCESS_KEY', 'STORAGE_SECRET_KEY')
    }
)

$varsToClear = @(
    'POSTGRES_PASSWORD', 'JWT_SECRET', 'OTP_SECRET', 'INTERNAL_API_KEY',
    'ADMIN_EMAIL', 'ADMIN_PASSWORD',
    'STORAGE_ENDPOINT', 'STORAGE_BUCKET', 'STORAGE_ACCESS_KEY', 'STORAGE_SECRET_KEY',
    'AUTH_SERVICE_URL', 'USER_SERVICE_URL', 'CATALOG_SERVICE_URL', 'BOOKING_SERVICE_URL',
    'ALLOWED_ORIGINS', 'SPRING_DATASOURCE_PASSWORD', 'APP_JWT_SECRET', 'APP_BOOKING_OTP_SECRET'
)

$failed = $false

foreach ($svc in $services) {
    $svcDir = $svc.Path
    $targetDir = Join-Path $svcDir 'target'
    $jar = $null
    if (Test-Path -LiteralPath $targetDir) {
        $jar = Get-ChildItem -LiteralPath $targetDir -Filter '*.jar' | Where-Object { $_.Name -notlike '*.original' } | Select-Object -First 1
    }

    if ((-not $SkipBuild) -and ($null -eq $jar)) {
        Write-Host "[BUILD] $($svc.Name) packaging JAR..."
        Push-Location $svcDir
        try {
            & .\mvnw.cmd -q package -DskipTests -B
            if ($LASTEXITCODE -ne 0) {
                throw "Maven package failed for $($svc.Name)"
            }
        } finally {
            Pop-Location
        }
        $jar = Get-ChildItem -LiteralPath $targetDir -Filter '*.jar' | Where-Object { $_.Name -notlike '*.original' } | Select-Object -First 1
    }

    if ($null -eq $jar) {
        Write-Host "[FAIL] $($svc.Name): executable JAR not found in $targetDir"
        $failed = $true
        continue
    }

    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = 'java'
    $psi.Arguments = "-jar `"$($jar.FullName)`""
    $psi.WorkingDirectory = $svcDir
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true

    foreach ($v in $varsToClear) {
        $null = $psi.EnvironmentVariables.Remove($v)
    }
    $psi.EnvironmentVariables['SPRING_PROFILES_ACTIVE'] = 'prod'

    $proc = New-Object System.Diagnostics.Process
    $proc.StartInfo = $psi
    $null = $proc.Start()

    $stdoutTask = $proc.StandardOutput.ReadToEndAsync()
    $stderrTask = $proc.StandardError.ReadToEndAsync()

    $exited = $proc.WaitForExit(30000)
    if (-not $exited) {
        $proc.Kill()
        Write-Host "[FAIL] $($svc.Name): did not fail fast within 30s in prod profile without secrets"
        $failed = $true
        continue
    }

    $combined = ($stdoutTask.Result + "`n" + $stderrTask.Result)
    if ($proc.ExitCode -eq 0) {
        Write-Host "[FAIL] $($svc.Name): exited with code 0 unexpectedly"
        $failed = $true
        continue
    }

    $prodMissingMatch = [regex]::Match($combined, 'Missing required production environment variable\(s\):\s*([^\r\n]+)')
    $placeholderMatch = [regex]::Match($combined, 'Could not resolve placeholder ''([^'']+)''')
    if ($prodMissingMatch.Success) {
        Write-Host "[PASS] $($svc.Name): failed fast (exit $($proc.ExitCode)) missing variable(s): $($prodMissingMatch.Groups[1].Value)"
    } elseif ($placeholderMatch.Success) {
        Write-Host "[PASS] $($svc.Name): failed fast (exit $($proc.ExitCode)) missing variable '$($placeholderMatch.Groups[1].Value)'"
    } elseif ($combined -match 'PlaceholderResolutionException|APPLICATION FAILED TO START') {
        Write-Host "[PASS] $($svc.Name): failed fast (exit $($proc.ExitCode)) on missing prod configuration"
    } else {
        Write-Host "[FAIL] $($svc.Name): exited $($proc.ExitCode) without clear missing-variable message"
        $failed = $true
    }
}

Write-Host ''
Write-Host 'Required production environment variables per service (no defaults in application-prod.yml):'
foreach ($svc in $services) {
    Write-Host ("- {0}: {1}" -f $svc.Name, ($svc.RequiredVars -join ', '))
}

if ($failed) {
    exit 1
}
exit 0
