<#
.SYNOPSIS
    Syncs canonical components from frontend/ui-kit into target frontend apps or checks parity.

.DESCRIPTION
    Compatible with Windows PowerShell 5.1 and PowerShell 7+ (including Linux CI runners).
    Copies frontend/ui-kit/* into each selected app's src/components/ui/ directory, or when
    -Check is passed, verifies zero drift using line-ending-normalized content hashes.

.PARAMETER Apps
    Target frontend app folders under frontend/. Defaults to @('customer-web') for UI Round 1.

.PARAMETER Check
    Verify that each target app's src/components/ui matches frontend/ui-kit without modifying files.
#>
[CmdletBinding()]
param(
    [string[]]$Apps = @('customer-web'),
    [switch]$Check
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$sourceDir = Join-Path $repoRoot 'frontend\ui-kit'
if (-not (Test-Path -LiteralPath $sourceDir)) {
    throw "UI kit source folder not found at $sourceDir"
}

function Get-NormalizedHash {
    param([string]$FilePath)
    $bytes = [System.IO.File]::ReadAllBytes($FilePath)
    $text = [System.Text.Encoding]::UTF8.GetString($bytes) -replace "`r`n", "`n"
    $normalizedBytes = [System.Text.Encoding]::UTF8.GetBytes($text)
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        return ([System.BitConverter]::ToString($sha.ComputeHash($normalizedBytes)) -replace '-', '').ToLowerInvariant()
    }
    finally {
        $sha.Dispose()
    }
}

$sourceFiles = Get-ChildItem -LiteralPath $sourceDir -Recurse -File | Sort-Object FullName
$driftFound = $false

foreach ($app in $Apps) {
    $targetDir = Join-Path $repoRoot ("frontend\{0}\src\components\ui" -f $app)
    if ($Check) {
        if (-not (Test-Path -LiteralPath $targetDir)) {
            Write-Host "[FAIL] Missing UI kit directory for ${app}: $targetDir"
            $driftFound = $true
            continue
        }

        $sourceRelMap = @{}
        foreach ($sf in $sourceFiles) {
            $rel = $sf.FullName.Substring($sourceDir.Length).TrimStart('\', '/') -replace '\\', '/'
            $sourceRelMap[$rel] = $sf.FullName
        }

        $targetFiles = Get-ChildItem -LiteralPath $targetDir -Recurse -File | Sort-Object FullName
        $targetRelMap = @{}
        foreach ($tf in $targetFiles) {
            $rel = $tf.FullName.Substring($targetDir.Length).TrimStart('\', '/') -replace '\\', '/'
            $targetRelMap[$rel] = $tf.FullName
        }

        foreach ($rel in $sourceRelMap.Keys) {
            if (-not $targetRelMap.ContainsKey($rel)) {
                Write-Host "[FAIL] ${app}: missing synced file src/components/ui/$rel"
                $driftFound = $true
            }
            elseif ((Get-NormalizedHash $sourceRelMap[$rel]) -ne (Get-NormalizedHash $targetRelMap[$rel])) {
                Write-Host "[FAIL] ${app}: drift detected in src/components/ui/$rel"
                $driftFound = $true
            }
        }

        foreach ($rel in $targetRelMap.Keys) {
            if (-not $sourceRelMap.ContainsKey($rel)) {
                Write-Host "[FAIL] ${app}: extra file not in frontend/ui-kit: src/components/ui/$rel"
                $driftFound = $true
            }
        }

        if (-not $driftFound) {
            Write-Host "[PASS] ${app}: src/components/ui matches frontend/ui-kit ($($sourceFiles.Count) files)"
        }
    }
    else {
        if (Test-Path -LiteralPath $targetDir) {
            Remove-Item -LiteralPath $targetDir -Recurse -Force
        }
        [void](New-Item -ItemType Directory -Path $targetDir -Force)

        foreach ($sf in $sourceFiles) {
            $rel = $sf.FullName.Substring($sourceDir.Length).TrimStart('\', '/')
            $dest = Join-Path $targetDir $rel
            $destParent = Split-Path -Parent $dest
            if (-not (Test-Path -LiteralPath $destParent)) {
                [void](New-Item -ItemType Directory -Path $destParent -Force)
            }
            Copy-Item -LiteralPath $sf.FullName -Destination $dest -Force
        }
        Write-Host "Synced $($sourceFiles.Count) files from frontend/ui-kit to frontend/$app/src/components/ui"
    }
}

if ($Check -and $driftFound) {
    Write-Host 'Run scripts/sync-ui-kit.ps1 and commit the updated files.'
    exit 1
}
exit 0
