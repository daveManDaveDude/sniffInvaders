# Build sniffInvaders for Android TV

The TV edition is a native Java app for Android TV 12 and newer. It draws with Canvas, plays effects with SoundPool and stores personal bests and preferences in SharedPreferences. Only the online top ten needs internet access. See the [TV guide](../android-release/INSTALL.md) for pairing and controls.

## Windows toolchain

Run the commands below from the repository root in PowerShell. Set `JAVA_HOME` to a JDK 17 installation and `ANDROID_HOME` to the Android SDK directory. [env.ps1](env.ps1) reads these settings for each build and can also detect the existing shared toolchain on the development PC.

| Component | Tested configuration |
| --- | --- |
| JDK | Temurin 17 |
| Android SDK platform | `platforms;android-35` |
| Android build tools | `build-tools;35.0.0` |
| Platform tools | `platform-tools` with ADB |
| Emulator tests | `cmdline-tools;latest`, `emulator` and `system-images;android-31;android-tv;x86` |

### Compile from a clean clone

```powershell
npm.cmd test
npm.cmd run android -- -CompileOnly
```

[build.ps1](build.ps1) runs aapt2, javac, D8 and zipalign. The command prints the staging directory under `build/` containing the unsigned `aligned.apk`. Signing is required before installation. All graphics, fonts and sound files are included in the source tree.

### Signed builds

For an existing release identity, use `npm.cmd run android`. The script verifies the signature, ZIP alignment and audio assets and writes `android-release/sniffInvaders-TV.apk` and its SHA-256 checksum. The APK, checksum and private signing files stay outside Git.

For the first build of an independent installation, `npm.cmd run android -- -InitKey` creates a new identity if none exists. The private key and its Windows DPAPI-protected password are stored under the current user’s local app data. Keep secure backups. The protected password depends on that Windows user and machine.

Updates to an installed game require its existing package ID and signing key. Increase the version code and name in [AndroidManifest.xml](AndroidManifest.xml) before releasing an update. The [TV installer](install.ps1) checks the official certificate, model, API level and APK checksum. An independent signing identity cannot update the official installation.

## Controller input

[Gamepad.java](src/Gamepad.java) reads Android key and motion events. [PadState.java](src/PadState.java) combines buttons, hat axes, sticks and analogue triggers. [GameView.java](src/GameView.java) chooses manual fire for a controller start and auto-fire for a remote start. The TV handles Bluetooth pairing.

The browser loads [gamepad.js](../site/dist/client/gamepad.js) before [main.js](../site/dist/client/main.js). It reads the standard Gamepad API mapping while the page has focus. To reuse the adapters, see the [Android and browser examples](https://github.com/daveManDaveDude/amazingSniffioSisters/blob/main/GAMEPAD-KIT.md).

## Android TV emulator

With the signed APK ready, run `npm.cmd run emulator`. The script starts an isolated Android TV 12 device on port 5586, exercises the remote, checks audio decoding, compares the saved personal best after a cold start and stops the emulator. Screenshots are written to `build/tv-*.png`. Audio output is disabled.

The [emulator script](test-emulator.ps1) also sends gamepad events for starting, steering, firing with R2, pausing, changing fire mode and returning with Circle. Check `tv-controller.png`, `tv-controller-paused.png` and `tv-controller-auto.png` under `build/`. For a physical check, hold a direction and R2 together, disconnect the pad, then reconnect and resume with Options. Check that the fighter stops when both controls are released.

To test an upgrade, place the verified previous `sniffInvaders-TV-1.2.0.apk` under `build/` and run `npm.cmd run emulator -- -TestUpgrade`. This optional test checks the previous file’s digest and uses a fresh emulator. It compares the personal best in the high score table so a change in the online lead does not affect the result.

### Local leaderboard test

Keep `npm.cmd start` running in a separate terminal. With the signed game available for the standard checks, use the following commands.

```powershell
npm.cmd run android -- -ScoreFixture
npm.cmd run emulator -- -TestScores
```

The second package uses a separate ID, disposable key and a connection to the loopback score service via ADB. The test uses the TV keyboard to post and remove a sample entry and checks the display with a long name. The regular release always uses the public HTTPS service. Keep test submissions in the separate package.
