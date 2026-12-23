# sniffInvaders for Sony BRAVIA

**[Download sniffInvaders-TV.apk](https://github.com/daveManDaveDude/sniffInvaders/releases/download/v1.2.1/sniffInvaders-TV.apk)** · [Release v1.2.1](https://github.com/daveManDaveDude/sniffInvaders/releases/tag/v1.2.1) · [SHA-256 checksum](https://github.com/daveManDaveDude/sniffInvaders/releases/download/v1.2.1/sniffInvaders-TV.apk.sha256)

## Install from the release

The download above is **v1.2.1**. For the DualSense controls below, use the **1.3.0** build from [the current source](../android/BUILD.md#signed-builds). An update must have the same signing identity as the installed app.

You need **Android TV 12 or newer**. The signed APK includes the game, graphics and sound effects. Only the online leaderboard needs an internet connection.

1. Download **sniffInvaders-TV.apk** from the link above. If you use the release page, find it under **Assets**. The source archives are for developers.
2. Transfer the APK to your TV, for example by copying it to a USB drive and plugging the drive into the TV.
3. Open the APK in a TV file manager that supports app installation. Choose **Install** for a new game or **Update** if you already have sniffInvaders. Keep the existing app installed to preserve your personal best and settings.
4. Open **Apps** and choose **sniffInvaders**. The tile shows a pink, purple and green trio above the title.

If you already have Android Platform Tools and one authorised TV connected by ADB, you can install or update directly from the download folder.

```sh
adb install -r sniffInvaders-TV.apk
```

To check a download on Windows, run `Get-FileHash .\sniffInvaders-TV.apk -Algorithm SHA256` in PowerShell from the download folder. Compare the result with the checksum on the release page.

## PS5 controller

Pair the DualSense directly with the TV. The game reads controls locally. No extra app, account or debugging connection is needed to play.

1. Update the controller on the PS5. Keep the existing PS5 pairing and choose a **free slot** for the TV. If the PS5 is the only pairing, it normally uses slot 1.
2. On the TV, open **Settings → Remotes & accessories → Pair accessory**. Unplug the controller. If the lights are on, hold PS until they go out.
3. If slot 2 is free, hold Circle, then hold PS as well for **over five seconds**. When the lights flash twice, release the buttons and confirm only that controller on the TV.
4. To switch later, turn on the destination device and hold **Circle + PS** for the TV in slot 2 or **Triangle + PS** for the PS5 in slot 1. Release at the blink after **about three seconds**. If your slots differ, use [Sony’s button chart](https://www.playstation.com/en-gb/support/hardware/pair-dualsense-controller-bluetooth/).

[Printable pairing and controls guide for all three games](https://github.com/daveManDaveDude/amazingSniffioSisters/blob/main/output/pdf/DualSense-on-BRAVIA.pdf)

Use the left stick or D-pad to steer. Start with Cross for manual fire. Hold Cross, R1 or R2 to keep shooting. Square changes graphics, Triangle toggles sound and Options pauses or resumes. Circle goes back. On TV, use Left or Right while paused to change fire mode. L1 opens the scores from the title or pause screen. The game pauses if the active controller disconnects. Centre the stick, reconnect and press Options to resume. You can also use the remote to resume with OK.

## Sony remote

Press **OK** to start. **Auto-fire is on** for games started with the remote. Steer with Left and Right. Shots stop behind shields and start again when the cannon has a clear line of fire.

| Button | What happens |
| --- | --- |
| Left or Right at the title or Game Over | Open the online high scores. |
| Left or Right during play | Tap to nudge the fighter or hold to move. |
| OK or Play/Pause in Manual | Tap for one shot or hold to keep firing. Play and Red also work on remotes with those buttons. |
| Up | Switch both graphics and sound between Modern and Retro. |
| Down | Toggle the sound effects. |
| Back | Pause a run. Press OK to resume, or Back again to return to the main screen. |
| Left or Right while paused | Choose Manual or Auto-fire, then press OK to resume. |
| Back on the main screen | Exit to Android TV. |

To switch to **Manual**, press Back, then Left or Right, then OK. Release OK and press again to fire. Manual shots can damage your own shields.

The four-beat march speeds up with the aliens. [Retro](../previews/Retro.wav) has short electronic pulses. [Modern](../previews/Modern.wav) adds deeper stereo impacts and directional effects.

Three lives start each run. Hit a golden courier for 150 points and a repair to your most damaged shield. Every 2,000 points earns another life, up to five.

Your personal best, graphics and sound preferences stay on this TV. A cold start returns to the main screen.

## Online top ten

The top of the screen shows the leader’s name and points. Long names appear above the score. The game checks for changes every minute while you play. Until the first public score is posted, the header shows your best on this TV.

The TV and [browser game](https://sniffinvaders.davemandave.chatgpt.site) share a single table. At Game Over a qualifying score opens the name screen. Choose letters or numbers with the arrows and press OK for each. Move up from the first row to reach **Space**, **Erase** or **Post score** quickly. **Back** skips posting.

Posting makes your chosen name, score and date public. Ties go to the earlier entry. Open the table to post your last qualifying finish later, refresh the rankings or remove your latest posted score. If you lose internet service you can keep playing. The table shows the last downloaded scores until it reconnects.

[On-screen keyboard](Name.png) · [Sample scores from the local test](High-scores.png)

[Modern with a sample leader](Modern.png) · [Retro with a sample leader](Retro.png) · [Fire mode on the pause screen](Auto-fire.png)

## Install with the repository scripts on Windows

For the [Windows build environment](../android/BUILD.md), put both release files in the repository’s `android-release` folder. Keep the original filenames `sniffInvaders-TV.apk` and `sniffInvaders-TV.apk.sha256`. The installer checks the signing identity and version against the checkout. Use the [v1.2.1 checkout](https://github.com/daveManDaveDude/sniffInvaders/tree/v1.2.1) for the download above. The installer on `main` expects 1.3.0 and skips TVs that are asleep or whose power state is unknown.

Exit sniffInvaders before updating. The supplied installer checks the model, TV support, Android API level, signature and APK hash. It verifies the installed file and TV launcher entry without opening the app. Run from the project folder with an already authorised ADB connection and the exact model from the TV's About screen.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\android\install.ps1 -Address (Read-Host 'TV IPv4 address') -ExpectedModel (Read-Host 'TV model')
```

For updates keep the app installed, use the original signing key and increment the version code. Clearing app data erases the personal best and local score removal receipt. The app ID is `uk.co.davemandave.sniffinvaders.tv`.
