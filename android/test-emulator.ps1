# The test installs only on this project's dedicated local, headless TV emulator.
[CmdletBinding()]
param([switch]$TestUpgrade,[switch]$TestScores)
. "$PSScriptRoot\env.ps1"
Add-Type -AssemblyName System.Drawing
$build = Join-Path $root 'build'
$avd = 'SniffInvadersTV12'
if ($TestUpgrade) { $avd = 'SniffUpgrade' + [Guid]::NewGuid().ToString('N').Substring(0,8) }
$serial = 'emulator-5586'
$env:ANDROID_AVD_HOME = Join-Path $build 'avd'
New-Item -ItemType Directory -Path $env:ANDROID_AVD_HOME -Force | Out-Null
if (!(Test-Path -LiteralPath "$env:ANDROID_AVD_HOME\$avd.ini")) {
    'no' | & "$env:ANDROID_HOME\cmdline-tools\latest\bin\avdmanager.bat" create avd -n $avd -k 'system-images;android-31;android-tv;x86' -d tv_1080p
    Assert-ToolSuccess 'AVD creation'
}
& $adb start-server
Assert-ToolSuccess 'ADB startup'
if (& $adb devices | Select-String "^$serial\s") { throw 'Emulator port 5586 already in use.' }
function Save-GameScreen([string]$Name) {
    & $adb -s $serial shell screencap -p /data/local/tmp/sniffinvaders.png
    Assert-ToolSuccess 'Screen capture'
    & $adb -s $serial pull /data/local/tmp/sniffinvaders.png "$build\tv-$Name.png"
    Assert-ToolSuccess 'Screen copy'
}
function Open-Game {
    & $adb -s $serial shell am start -W -n "$packageName/.GameActivity"
    Assert-ToolSuccess 'App launch'
    Start-Sleep -Seconds 3
    if (!(& $adb -s $serial shell dumpsys activity activities | Select-String "mResumedActivity.*$packageName/.GameActivity")) {
        & $adb -s $serial logcat -d -s AndroidRuntime:E | Select-Object -Last 22
        throw 'Game activity was not resumed.'
    }
}
function Test-Game {
    $gamePid = & $adb -s $serial shell pidof -s $packageName
    if (!$gamePid) { throw 'Game process stopped.' }
    $errors = & $adb -s $serial logcat -d "--pid=$gamePid" -s AndroidRuntime:E SoundPool:E sniffAudio:E
    if ($errors) { throw ($errors | Out-String) }
    if (!(& $adb -s $serial logcat -d "--pid=$gamePid" -s sniffAudio:I | Select-String 'Both sound sets loaded')) {
        throw 'The emulator did not confirm decoding all 32 clips.'
    }
}
function Send-TVKeys([int[]]$Codes) {
    & $adb -s $serial shell input keyevent $Codes
    Assert-ToolSuccess 'Remote input'
}
# Compare the fixed HUD pixels to catch missed taps, stuck triggers and save regressions.
function Get-ScorePixels([string]$Name,[int]$X=632,[int]$Y=84,[int]$Height=42) {
    $bitmap = [Drawing.Bitmap]::FromFile("$build\tv-$Name.png")
    try {
        if ($bitmap.Width -ne 1920 -or $bitmap.Height -ne 1080) { throw 'Expected 1080p TV image.' }
        $pixels = [Text.StringBuilder]::new()
        for ($line=$Y; $line -lt ($Y+$Height); $line+=2) {
            for ($i=$X; $i -lt ($X+176); $i+=2) {
                [void]$pixels.Append([int]($bitmap.GetPixel($i,$line).G -gt 110))
            }
        }
        return $pixels.ToString()
    } finally { $bitmap.Dispose() }
}
$flags = "-avd $avd -port 5586 -no-window -no-audio -no-snapshot -no-boot-anim -gpu swiftshader_indirect -no-metrics"
$emulator = Start-Process -FilePath "$env:ANDROID_HOME\emulator\emulator.exe" -ArgumentList $flags -WindowStyle Hidden -PassThru -RedirectStandardOutput "$build\emulator.log" -RedirectStandardError "$build\emulator-errors.log"
$owned = $false
try {
    $booted = $false
    for ($i=0; $i -lt 90; $i++) {
        Start-Sleep -Seconds 2
        if ($emulator.HasExited) { throw 'Emulator stopped. See build/emulator.log.' }
        if (!(& $adb devices | Select-String "^$serial\s+device\s*$")) { continue }
        if (!$owned) {
            if ((& $adb -s $serial emu avd name | Select-Object -First 1).Trim() -cne $avd) { throw 'Wrong emulator.' }
            $owned = $true
        }
        if ((& $adb -s $serial shell getprop sys.boot_completed) -eq '1') { $booted = $true; break }
    }
    if (!$booted) { throw 'Boot timed out.' }
    if ((& $adb -s $serial shell getprop ro.build.version.sdk) -ne '31') { throw 'Expected API 31.' }
    Write-Host 'Android TV 12 emulator ready'
    if ($TestUpgrade) {
        $previous = Join-Path $build 'sniffInvaders-TV-1.2.0.apk'
        if ((Get-FileHash $previous).Hash -ne 'bc6b917532b69c02aa4140e1401a63d2d07d99f2835a91c8d36d152201608f36') { throw 'Expected the verified 1.2 release.' }
        & $adb -s $serial install -r $previous
        Assert-ToolSuccess 'Installing v1 on the test device'
        Open-Game
        Send-TVKeys @(23,23)
        Start-Sleep -Seconds 2
        Send-TVKeys @(4,4)
        Start-Sleep -Seconds 1
        Save-GameScreen 'prior'
        Send-TVKeys @(21)
        Start-Sleep -Milliseconds 700
        Save-GameScreen 'prior-best'
        Send-TVKeys @(4)
    }
    & $adb -s $serial install -r $apk
    Assert-ToolSuccess 'APK installation'
    Open-Game
    Save-GameScreen 'start'
    Test-Game
    Send-TVKeys @(22)
    Start-Sleep -Milliseconds 850
    Save-GameScreen 'online'
    Send-TVKeys @(4)
    Start-Sleep -Milliseconds 400
    # The top banner may change remotely. Compare the local best on the leaderboard.
    if ($TestUpgrade -and (Get-ScorePixels 'prior-best' 960 224 30) -ne (Get-ScorePixels 'online' 960 224 30)) { throw 'Upgrade lost the local best.' }
    Send-TVKeys @(23)
    Start-Sleep -Seconds 2
    Save-GameScreen 'default'
    $zero = Get-ScorePixels 'start'
    if ((Get-ScorePixels 'default') -eq $zero) {throw 'Auto-fire did not score after starting with OK.'}
    Send-TVKeys @(4)
    Start-Sleep -Milliseconds 600
    Save-GameScreen 'auto'
    Send-TVKeys @(22)
    Start-Sleep -Milliseconds 500
    Save-GameScreen 'pause'
    Send-TVKeys @(23)
    Start-Sleep -Seconds 1
    Save-GameScreen 'manual'
    Start-Sleep -Seconds 1
    Save-GameScreen 'released'
    if ((Get-ScorePixels 'released') -ne (Get-ScorePixels 'manual')) {throw 'Unexpected auto-fire in Manual mode.'}
    foreach ($code in 85,23,126,183) {
        Send-TVKeys @($code)
        Start-Sleep -Milliseconds 110
        Save-GameScreen "fire-$code"
        Start-Sleep -Milliseconds 800
    }
    Send-TVKeys @(4,4)
    Start-Sleep -Milliseconds 400
    Send-TVKeys @(23)
    for ($i=0; $i -lt 4; $i++) {
        Send-TVKeys @(22)
        Start-Sleep -Milliseconds 115
    }
    Start-Sleep -Milliseconds 900
    Save-GameScreen 'resume'
    Send-TVKeys @(19)
    Start-Sleep -Milliseconds 500
    Save-GameScreen 'retro'
    Send-TVKeys @(4,4,20)
    Start-Sleep -Milliseconds 700
    Save-GameScreen 'saved'
    Send-TVKeys @(21)
    Start-Sleep -Milliseconds 600
    Save-GameScreen 'saved-best'
    Send-TVKeys @(4)
    Test-Game
    Send-TVKeys @(4)
    Start-Sleep -Seconds 2
    if (& $adb -s $serial shell dumpsys activity activities | Select-String "mResumedActivity.*$packageName/.GameActivity") {
        throw 'Back did not close activity.'
    }
    & $adb -s $serial shell am force-stop $packageName
    Open-Game
    Save-GameScreen 'cold'
    Send-TVKeys @(21)
    Start-Sleep -Milliseconds 600
    Save-GameScreen 'cold-best'
    if ((Get-ScorePixels 'saved-best' 960 224 30) -ne (Get-ScorePixels 'cold-best' 960 224 30)) { throw 'The cold start lost the local best.' }
    Send-TVKeys @(4)
    Send-TVKeys @(19,20)
    Start-Sleep -Seconds 1
    Test-Game
    Write-Host 'Remote, audio decode and high score checks passed.'
    # The emulator uses the gamepad input source. Do not submit any scores.
    & $adb -s $serial shell input gamepad keyevent 96
    Assert-ToolSuccess 'Cross to launch'
    Start-Sleep -Milliseconds 600
    & $adb -s $serial shell input gamepad keyevent --longpress 22
    & $adb -s $serial shell input gamepad keyevent 105
    Assert-ToolSuccess 'R2 to shoot'
    Save-GameScreen 'controller'
    & $adb -s $serial shell input gamepad keyevent 108
    Start-Sleep -Milliseconds 300
    Save-GameScreen 'controller-paused'
    & $adb -s $serial shell input gamepad keyevent 21
    & $adb -s $serial shell input gamepad keyevent 108
    Start-Sleep -Milliseconds 350
    Save-GameScreen 'controller-auto'
    & $adb -s $serial shell input gamepad keyevent 97
    Start-Sleep -Milliseconds 250
    & $adb -s $serial shell input gamepad keyevent 97
    Assert-ToolSuccess 'Circle to return'
    Start-Sleep -Milliseconds 350
    Test-Game
    if ($TestScores) {
        $api = 'http://127.0.0.1:4763/api/scores'
        $before = (Invoke-RestMethod -Uri $api).scores
        if ($before.Count -ge 10) { throw 'Start with a fresh test table.' }
        $packageName = "$packageName.fixture"
        $fixture = Join-Path $build 'scores-fixture.apk'
        $info = & "$tools\aapt2.exe" dump badging $fixture | Select-String '^package:'
        if ("$info" -notmatch "^package: name='$([regex]::Escape($packageName))'") { throw 'Expected the test package.' }
        & $adb -s $serial reverse tcp:4763 tcp:4763
        Assert-ToolSuccess 'Local score service connection'
        & $adb -s $serial install -t -r $fixture
        Assert-ToolSuccess 'Score fixture installation'
        Open-Game
        Save-GameScreen 'leader'
        Send-TVKeys @(19)
        Start-Sleep -Milliseconds 500
        Save-GameScreen 'leader-retro'
        Send-TVKeys @(19)
        Send-TVKeys @(21)
        Start-Sleep -Seconds 1
        Save-GameScreen 'fixture-list'
        Send-TVKeys @(4,23)
        Start-Sleep -Milliseconds 450
        Save-GameScreen 'leader-playing'
        Start-Sleep -Milliseconds 900
        Send-TVKeys @(4,22,23)
        # Let the round finish naturally with a few points. The TV keyboard
        # highlights A in bright cyan when it is ready to take a name.
        $shown = $false
        for ($i=0; $i -lt 36; $i++) {
            Start-Sleep -Seconds 3
            Save-GameScreen 'keyboard'
            $capture = [Drawing.Bitmap]::FromFile("$build\tv-keyboard.png")
            try { $color = $capture.GetPixel(523,434) } finally { $capture.Dispose() }
            if ($color.G -gt 226 -and $color.B -gt 210 -and $color.R -lt 115) { $shown=$true; break }
        }
        if (!$shown) {throw 'Expected an automatic name prompt.'}
        # A C E then up to the editing row, across to Post score.
        Send-TVKeys @(23,22,22,23,22,22,23,19,22)
        Start-Sleep -Milliseconds 400
        Save-GameScreen 'name'
        Send-TVKeys @(23)
        Start-Sleep -Seconds 2
        Save-GameScreen 'posted'
        $after = (Invoke-RestMethod -Uri $api).scores
        if ($after.Count -ne $before.Count+1 -or !($after | Where-Object { $_.name -eq 'ACE' -and $_.score -gt 0 })) {throw 'Local TV post failed.'}
        Send-TVKeys @(4)
        Start-Sleep -Milliseconds 500
        Save-GameScreen 'leader-posted'
        Send-TVKeys @(21)
        Start-Sleep -Milliseconds 600
        Send-TVKeys @(22,23,23)
        Start-Sleep -Seconds 1
        Save-GameScreen 'removed'
        if ((Invoke-RestMethod -Uri $api).scores.Count -ne $before.Count) {throw 'Local TV withdrawal failed.'}
        Send-TVKeys @(4,4)
        Start-Sleep -Milliseconds 500
        Save-GameScreen 'leader-restored'
        # With no earlier posts the banner falls back to the newly earned TV best.
        if ($before.Count -gt 0 -and (Get-ScorePixels 'leader' 890) -ne (Get-ScorePixels 'leader-restored' 890)) { throw 'The previous leader did not return.' }
        # Exercise a full-length TV name against only the loopback fixture.
        $sample = @{ key=[Guid]::NewGuid().ToString('N'); name='WWWWWWWWWWWWWWWW'; score=999999990 }
        try {
            Invoke-RestMethod -Uri $api -Method Post -MaximumRedirection 0 -ContentType 'application/json' -Body ($sample | ConvertTo-Json) | Out-Null
            Send-TVKeys @(21)
            Start-Sleep -Milliseconds 650
            Send-TVKeys @(4)
            Start-Sleep -Milliseconds 500
            Save-GameScreen 'leader-long'
        } finally {
            Invoke-RestMethod -Uri $api -Method Post -MaximumRedirection 0 -ContentType 'application/json' -Body (@{ key=$sample.key; remove=$true } | ConvertTo-Json) | Out-Null
        }
        Test-Game
        Write-Host 'TV saw the local table, prompted for a name and posted and withdrew ACE.'
    }
} finally {
    if ($owned) { & $adb -s $serial emu kill }
}
