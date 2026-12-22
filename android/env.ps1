# Dot-source this file for this PowerShell session only.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$shared = Join-Path $env:USERPROFILE 'AppData\Local\beSinffaJewled\toolchain'
if (!$env:JAVA_HOME) {
    $jdk = Get-ChildItem -LiteralPath $shared -Directory -Filter 'jdk-17*' |
        Sort-Object LastWriteTime -Descending | Select-Object -First 1
    $env:JAVA_HOME = $jdk.FullName
}
if (!$env:ANDROID_HOME) { $env:ANDROID_HOME = Join-Path $shared 'sdk' }
$tools = Join-Path $env:ANDROID_HOME 'build-tools\35.0.0'
$platform = Join-Path $env:ANDROID_HOME 'platforms\android-35\android.jar'
$adb = Join-Path $env:ANDROID_HOME 'platform-tools\adb.exe'
$signer = Join-Path $tools 'lib\apksigner.jar'
$java = Join-Path $env:JAVA_HOME 'bin\java.exe'
$javac = Join-Path $env:JAVA_HOME 'bin\javac.exe'
$env:Path = "$env:JAVA_HOME\bin;$tools;$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\cmdline-tools\latest\bin;$env:Path"
foreach ($file in $java,$javac,$platform,$adb,$signer,"$tools\aapt2.exe","$tools\zipalign.exe","$tools\lib\d8.jar") {
    if (!(Test-Path -LiteralPath $file)) { throw "Missing $file. Set JAVA_HOME and ANDROID_HOME as described in README.md." }
}
$packageName = 'uk.co.davemandave.sniffinvaders.tv'
$release = Join-Path $root 'android-release'
$apk = Join-Path $release 'sniffInvaders-TV.apk'
function Assert-ToolSuccess([string]$Activity) {
    if ($LASTEXITCODE -ne 0) { throw "$Activity failed with code $LASTEXITCODE." }
}
