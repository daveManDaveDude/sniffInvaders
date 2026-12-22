# sniffInvaders for Sony BRAVIA

**Version 1.2.1** · Android TV 12 or newer · [Build and test guide](../android/BUILD.md)

Open **Apps** on your TV and choose **sniffInvaders**. The tile shows a pink, purple and green trio above the title. The app runs offline, with the artwork and sound effects stored on the TV.

## Sony remote

Press **OK** to start. **Auto-fire is on** for every new game. Steer with Left and Right. Shots stop behind shields and start again when the cannon has a clear line of fire.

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

## Installing an official build from Windows

The signed release build writes `sniffInvaders-TV.apk` and `sniffInvaders-TV.apk.sha256` in this folder. Both are local build outputs. The installer expects the original signing identity.

Exit sniffInvaders before updating. The supplied installer checks the model, TV support, Android API level, signature and APK hash. It verifies the installed file and TV launcher entry without opening the app. Run from the project folder with an already authorised ADB connection and the exact model from the TV's About screen.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\android\install.ps1 -Address (Read-Host 'TV IPv4 address') -ExpectedModel (Read-Host 'TV model')
```

For updates keep the app installed, use the original signing key and increment the version code. Clearing app data erases the personal best and local score removal receipt. The app ID is `uk.co.davemandave.sniffinvaders.tv`.
