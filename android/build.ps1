[CmdletBinding()]
param([switch]$InitKey, [switch]$CompileOnly, [switch]$ScoreFixture)
. "$PSScriptRoot\env.ps1"
Add-Type -AssemblyName System.Security
$build = Join-Path $root 'build'
$art = Join-Path $root 'site\dist\client\assets'
$stage = Join-Path $build ('stage-' + [Guid]::NewGuid().ToString('N'))
$drawables = Join-Path $stage 'res\drawable-xhdpi'
$assets = Join-Path $stage 'assets'
$classes = Join-Path $stage 'classes'
New-Item -ItemType Directory -Path $drawables,$assets,$classes,$release -Force | Out-Null
Copy-Item -LiteralPath "$art\icon.png","$PSScriptRoot\banner.png" -Destination $drawables
foreach ($name in 'space.webp','logo.png','Oxanium.ttf','OFL.txt','ships.png','pixels.png','barrier.png','blocks.png') {
    Copy-Item -LiteralPath "$art\$name" -Destination $assets
}
# Flatten the WAV paths. Windows aapt2 can store backslashes in nested asset names.
foreach ($name in 'start','hit','chip','fire','drop','bonus','fly','switch','life','clear','over','death','step0','step1','step2','step3') {
    Copy-Item -LiteralPath "$art\$name.wav" -Destination $assets
    Copy-Item -LiteralPath "$art\retro\$name.wav" -Destination "$assets\retro-$name.wav"
}
& "$tools\aapt2.exe" compile --dir "$stage\res" -o "$stage\resources.zip"
Assert-ToolSuccess 'Resource compilation'
$manifest = "$PSScriptRoot\AndroidManifest.xml"
$src = "$PSScriptRoot\src"
if ($ScoreFixture) {
    # Separate test-only package, ephemeral signing key and loopback data.
    # It cannot update the production game or contact the public scoreboard.
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    $stub = (Get-Content -LiteralPath $manifest -Raw).Replace($packageName,"$packageName.fixture").Replace('android:usesCleartextTraffic="false"','android:testOnly="true" android:usesCleartextTraffic="true"')
    $manifest = "$stage\AndroidManifest.xml"
    [IO.File]::WriteAllText($manifest,$stub,$utf8)
    $testSrc = New-Item -ItemType Directory -Path "$stage\fixture"
    foreach ($file in (Get-ChildItem -LiteralPath $src -Filter '*.java')) {
        $code = [IO.File]::ReadAllText($file.FullName).Replace($packageName,"$packageName.fixture").Replace('https://sniffinvaders.davemandave.chatgpt.site/api/scores','http://127.0.0.1:4763/api/scores')
        if ($code.Contains('chatgpt.site') -or ($file.Name -eq 'ScoreService.java' -and !$code.Contains('http://127.0.0.1:4763/api/scores'))) { throw 'Test server isolation failed.' }
        [IO.File]::WriteAllText((Join-Path $testSrc.FullName $file.Name),$code,$utf8)
    }
    $src = $testSrc.FullName
}
& "$tools\aapt2.exe" link -I $platform --manifest $manifest -A $assets -0 wav -o "$stage\base.apk" "$stage\resources.zip"
Assert-ToolSuccess 'Resource linking'
$sources = Get-ChildItem -LiteralPath $src -Filter '*.java' -File
& $javac -encoding UTF-8 --release 8 -classpath $platform -d $classes $sources.FullName
Assert-ToolSuccess 'Java compilation'
& "$env:JAVA_HOME\bin\jar.exe" cf "$stage\classes.jar" -C $classes .
Assert-ToolSuccess 'Class archive'
& $java -cp "$tools\lib\d8.jar" com.android.tools.r8.D8 --lib $platform --min-api 31 --release --output $stage "$stage\classes.jar"
Assert-ToolSuccess 'DEX compilation'
& "$env:JAVA_HOME\bin\jar.exe" uf "$stage\base.apk" -C $stage classes.dex
Assert-ToolSuccess 'APK assembly'
& "$tools\zipalign.exe" -f 4 "$stage\base.apk" "$stage\aligned.apk"
Assert-ToolSuccess 'APK alignment'
if ($CompileOnly) { Write-Host "Compiled unsigned build in $stage"; return }
if ($ScoreFixture) {
    & "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -keystore "$stage\fixture.p12" -storepass android -keypass android -alias fixture -keyalg RSA -validity 3 -dname 'CN=Emulator Fixture'
    Assert-ToolSuccess 'Emulator test key'
    & $java -jar $signer sign --ks "$stage\fixture.p12" --ks-pass pass:android --v4-signing-enabled false --out "$build\scores-fixture.apk" "$stage\aligned.apk"
    Assert-ToolSuccess 'Emulator fixture'
    Write-Host 'Built local test package in build/scores-fixture.apk'
    return
}

# Never reuse or read the other game's signing files. Use a separate per-user key.
$private = Join-Path $env:USERPROFILE 'AppData\Local\sniffInvaders\signing'
$store = Join-Path $private 'sniffInvaders-TV.p12'
$secret = Join-Path $private 'password.dpapi'
$scope = [Security.Cryptography.DataProtectionScope]::CurrentUser
try {
    if ($InitKey -and !(Test-Path -LiteralPath $store) -and !(Test-Path -LiteralPath $secret)) {
        New-Item -ItemType Directory -Force -Path $private | Out-Null
        $bytes = New-Object byte[] 32
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
        $rng.GetBytes($bytes)
        $rng.Dispose()
        $env:SNIFFINVADERS_PASS = [Convert]::ToBase64String($bytes)
        [IO.File]::WriteAllBytes($secret, [Security.Cryptography.ProtectedData]::Protect($bytes,$null,$scope))
        & "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -keystore $store -storetype PKCS12 -storepass:env SNIFFINVADERS_PASS -alias sniffinvaders-tv -keyalg RSA -keysize 3072 -validity 12000 -dname 'CN=sniffInvaders TV'
        Assert-ToolSuccess 'Key creation'
    }
    if (!(Test-Path -LiteralPath $store) -or !(Test-Path -LiteralPath $secret)) { throw 'Restore your signing identity. Use -InitKey only on first installation.' }
    $bytes = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($secret),$null,$scope)
    $env:SNIFFINVADERS_PASS = [Convert]::ToBase64String($bytes)
    & $java -jar $signer sign --ks $store --ks-key-alias sniffinvaders-tv --ks-pass env:SNIFFINVADERS_PASS --v4-signing-enabled false --out "$stage\signed.apk" "$stage\aligned.apk"
    Assert-ToolSuccess 'Signing'
} finally {
    $env:SNIFFINVADERS_PASS = $null
}
& $java -jar $signer verify --verbose --print-certs "$stage\signed.apk"
Assert-ToolSuccess 'Signature verification'
& "$tools\zipalign.exe" -c 4 "$stage\signed.apk"
Assert-ToolSuccess 'Alignment verification'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead("$stage\signed.apk")
try {
    foreach ($clip in (Get-ChildItem -LiteralPath $assets -File -Filter '*.wav')) {
        $entry = $zip.GetEntry("assets/$($clip.Name)")
        if (!$entry -or $entry.Length -ne $clip.Length -or $entry.CompressedLength -ne $entry.Length) {
            throw "Missing or compressed SoundPool sample $($clip.Name)."
        }
    }
} finally { $zip.Dispose() }
& "$tools\aapt2.exe" dump badging "$stage\signed.apk" | Select-String -Pattern 'package:|sdkVersion|targetSdkVersion|leanback|touchscreen|launchable-activity'
Assert-ToolSuccess 'Manifest check'
Copy-Item -LiteralPath "$stage\signed.apk" -Destination $apk
$digest = (Get-FileHash -LiteralPath $apk -Algorithm SHA256).Hash.ToLowerInvariant()
Set-Content -Encoding Ascii -LiteralPath "$apk.sha256" -Value "$digest  sniffInvaders-TV.apk"
Write-Host "Verified $apk SHA-256 $digest"
