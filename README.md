# sniffInvaders

[**Play in your browser**](https://sniffinvaders.davemandave.chatgpt.site) · [**Download Android TV APK (v1.2.1)**](https://github.com/daveManDaveDude/sniffInvaders/releases/download/v1.2.1/sniffInvaders-TV.apk) · [TV installation and controls](android-release/INSTALL.md) · [Build from source](android/BUILD.md)

Hold the line as the aliens march towards your fighter. Their four-beat rhythm speeds up as you thin out the formation. Shoot the gold courier for 150 points and a repair to your most damaged shield.

sniffInvaders is an original fixed-screen arcade shooter for the web and Android TV 12. Switch between Modern and Retro mid-game to change both the artwork and the sound effects. Both editions share one online top ten.

| Modern · [Stereo preview](previews/Modern.wav) | Retro · [Arcade preview](previews/Retro.wav) |
| --- | --- |
| ![Modern game on the Android TV emulator with a sample leader](android-release/Modern.png) | ![Retro game on the Android TV emulator with a sample leader](android-release/Retro.png) |

## Install on Android TV

**Version 1.3.0** is live in the browser and included in the [TV source](android/BUILD.md#signed-builds). It adds manual fire with Cross, R1 or R2, controller prompts on TV and automatic pause when the active controller disconnects. The download above is the earlier v1.2.1 build.

The signed [v1.2.1 release](https://github.com/daveManDaveDude/sniffInvaders/releases/tag/v1.2.1) supports **Android TV 12 or newer**. Download the APK above, copy it to your TV and open it with a file manager that supports APK installation. Choose **Install** for a new installation or **Update** to keep your personal best and settings.

[Step-by-step installation guide](android-release/INSTALL.md#install-from-the-release) · [SHA-256 checksum](https://github.com/daveManDaveDude/sniffInvaders/releases/download/v1.2.1/sniffInvaders-TV.apk.sha256)

## Play

### DualSense on TV 1.3.0 and the web

[Pair your controller with the TV](android-release/INSTALL.md#ps5-controller) or connect it to the device running your browser. In the browser, focus the game and press a button to activate the controller.

| Action | DualSense |
| --- | --- |
| Start and shoot | Press Cross to start with manual fire. Hold Cross, R1 or R2 to keep shooting. |
| Steer | Left stick or D-pad |
| Change style or mute | Square changes the graphics and effects. Triangle toggles sound. |
| Pause or resume | Options. On TV, press Left or Right while paused to change fire mode. |
| High scores | L1 from the title or pause screen. Move with the stick or D-pad and select with Cross. |
| Back | Circle pauses play, closes the scores or returns from pause to the title. |

If the controller disconnects, centre the stick, reconnect and press Options to resume.

### Keyboard, touch and TV remote

Start with three lives. Clear the formation before it reaches your fighter. Each 2,000 points earns another life, up to five. Both sides can chip away the shields. A well-timed shot can also intercept an incoming bolt.

| Action | Browser | Sony TV remote |
| --- | --- | --- |
| Start | Start game, Enter or Space | OK |
| Steer | Left / Right or A / D | Left / Right |
| Fire | Tap or hold Space | Automatic by default. Tap or hold OK or Play/Pause in Manual |
| Change graphics and sound | Modern / Retro or G | Up |
| Toggle sound | Speaker or M | Down |
| Pause or resume | P or Escape | Back to pause, OK to resume |
| High scores | Trophy or S | Left or Right at the title or Game Over |
| Return to title | Main screen in the pause menu | Back while paused |

**On TV**, auto-fire waits while a shield blocks your shot and resumes when you line up with a gap. To switch to Manual, press Back, choose the fire mode with Left or Right, then press OK. Starting with the remote turns on auto-fire.

**On a touchscreen**, drag across the playfield to steer and fire, or use the on-screen buttons. With a browser gamepad, use the left stick or D-pad, A to fire, X to change style and Start to pause. Press F for full screen in supported browsers.

### High scores

The header shows the online leader and their score. Until the first entry, it shows the best score on this device. The game checks for changes every minute during play. Open the table to refresh immediately.

At Game Over, any positive score qualifies while there are fewer than ten entries. After that you need to beat tenth place. Earlier entries win ties. Choose **Post score** to share a nickname of up to 16 characters, your points and the UTC date. Choose **Not now** or press Back to skip. You can still post your last qualifying finish from the table until another scoring run ends. **Remove mine** withdraws the latest entry posted from that device after confirmation.

Your personal best and preferences stay on your device. The game keeps working if the leaderboard is unavailable and shows the last downloaded standings. The public table accepts scores reported by the game without an account or a server replay.

## Run locally

Use Node.js 22.13 or newer. The game includes its assets and uses Node’s built-in SQLite for the local leaderboard. You can start playing immediately after cloning.

```sh
git clone https://github.com/daveManDaveDude/sniffInvaders.git
cd sniffInvaders
npm start
```

Open [127.0.0.1:4763](http://127.0.0.1:4763/). The preview binds to loopback and keeps its scores in memory. Ctrl+C stops the server and discards those test scores. The public leaderboard is separate.

### Run the tests

Install JDK 17 and set `JAVA_HOME` or make `java` and `javac` available on your path. From the repository root, run the following.

```sh
npm test
```

The suite checks game mechanics, auto-fire through damaged shields, audio, assets and leaderboard behaviour. It also runs five identical input sequences through JavaScript and Java and compares the results. The Android SDK is only needed for the TV build and emulator. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

## Project layout

| Directory | Contents |
| --- | --- |
| [site/dist/client](site/dist/client) | Browser source, Canvas renderer, Web Audio and assets shared with the TV |
| [android/src](android/src) | Native Java simulation, Canvas rendering, SoundPool, remote and controller input, and leaderboard |
| [site/dist/server](site/dist/server) | Worker serving the shared top ten at `/api/scores` |
| [site/drizzle](site/drizzle) | Ordered SQLite migrations for the hosted D1 database and local tests |
| [tests](tests) | Browser and service tests, Java replays and shield tests |
| [tools](tools) | Local server, build checks, sprite drawing and sound synthesis |

See the [controller implementation and test notes](android/BUILD.md#controller-input) for the browser and Android adapters.

The client and Worker files under `site/dist` are the editable source. The published game uses a D1 binding named `DB`. A local clone needs no hosting credentials. To package a separate deployment, configure the target Site’s own `site/.openai/hosting.json` with its project ID and `d1` set to `DB`. Run `npm --prefix site run check` to stage the manifest and migrations. Append new SQL files when changing the schema. The [TV client](android/src/ScoreService.java) uses the public game’s HTTPS endpoint. Use the [isolated emulator build](android/BUILD.md#local-leaderboard-test) for test submissions.

## Artwork and audio

[The art generator](tools/art.cjs) draws the ships, shields and logo. The [backdrop](art/horizon.png) was generated from the [art brief](art/README.md). [The sound generator](tools/sounds.cjs) synthesises 16 effects per mode, with 48 kHz stereo for Modern and 24 kHz mono for Retro. [Oxanium](https://github.com/sevmeyer/oxanium) is bundled under the [SIL Open Font License](site/dist/client/assets/OFL.txt).

Run `npm run sounds` to regenerate both sound sets and the short previews. Only the graphics generator needs Sharp. To rebuild the art and sound files together, run `npm ci` followed by `npm run generate`.
