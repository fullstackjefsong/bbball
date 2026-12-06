# BBBall

**Beaver Beach Volleyball. Big tails. Bigger rallies.**

An original, local-first browser game inspired by the simple movement and
domed-player feel of Slime Volleyball. It does not copy that game's code,
art, sound or exact physics parameters. All beavers, arenas and music are
created for BBBall. No accounts, ads, telemetry, CDN or internet dependency.

## Download & install (Windows)

**[⬇ Download BBBall-Setup.exe](https://github.com/fullstackjefsong/bbball/releases/latest/download/BBBall-Setup.exe)**
(Windows 10/11, about 260 KB, no admin rights needed)

1. Run `BBBall-Setup.exe` and click **Install**. The exe isn't code-signed,
   so Windows SmartScreen may warn you: choose **More info → Run anyway**.
2. Launch **BBBall** from the Start menu or desktop. It opens in your
   default browser. A beaver icon in the system tray lets you reopen or quit it.
3. To uninstall, go to **Settings → Apps → Installed apps → BBBall**.

The installer puts one file in `%LOCALAPPDATA%\Programs\BBBall`. That file
holds the whole game and serves it only to your own computer
(`http://127.0.0.1:41739`). It needs no internet connection.
Silent install: `BBBall-Setup.exe /S`.

### Build the installer yourself

On Windows, run `.\installer\build.ps1`. It uses the C# compiler that ships
with Windows (.NET Framework 4.x) and writes `dist\BBBall-Setup.exe`.
Tagged pushes (`v*`) build it in GitHub Actions and attach it to a release.

## Play from source

Requires Node.js 20 or newer. No dependencies to install.

```powershell
git clone https://github.com/fullstackjefsong/bbball.git
Set-Location bbball
npm start
```

Open **http://localhost:4173** in Edge, Chrome, Firefox or Safari. Keep the
terminal open. Alternatively, run `.\Start-BBBall.ps1` from PowerShell.
Use a local HTTP server; opening the HTML directly as a file will not work.
The server binds only to your own computer and only serves game assets.

## Install and play offline

1. Open the game once using the local server and let the page finish loading.
2. In Edge or Chrome, use **Install game** when offered, or the browser's
   **Apps / Install this site as an app** menu. Browser install UI varies;
   on iOS use Safari's **Share / Add to Home Screen** on a supported hosted
   HTTPS deployment. Firefox can play and cache offline but does not offer
   the same desktop install UI.
3. Launch BBBall from your installed apps. After its first successful load,
   the full game and soundtrack are cached, so the server and internet are
   no longer needed. Reloading the same localhost URL also works offline.

This browser install is a PWA, separate from the Windows installer above. Installation and settings are tied
to the browser profile and origin, including the port. Clearing site data
removes offline files and settings. Use `PORT` to change the server port:
`$env:PORT = '4174'; npm start`.

## Controls & rules

| Action | Player 1 (left) | Player 2 (right) |
| --- | --- | --- |
| Move | A / D (arrows also work in 1-player) | Left / Right arrows |
| Jump | W (Up arrow also works in 1-player) | Up arrow |
| Pause / resume | P or Escape | P or Escape |

On-screen **TOUCH / JUMP** buttons appear only on touch-capable devices and
support simultaneous touch, including two-player play. They are gameplay
buttons, not key-binding controls. On desktop, each player's keys are shown
under their name on the scoreboard (and in the footer).
Hold jump to jump again on landing. Each player stays on their own half.
The ball bounces off side walls and the ceiling. Contact with the sand
awards the other side a point. Matches are **first to 5** by default;
Settings > Match length also offers first to 3, or first to 11 with
**win by 2** (no score cap). The point winner serves next: the ball rests on
the front of their head until they tap any of their keys (A/D/W or ←/→/↑).
The ref blows the whistle and the ball is tossed straight up, then drops back
onto the server, who sends it over the net like a real volleyball serve
(move while it's in the air to aim). An idle server auto-tosses
after 4 seconds, and the CPU tosses on its own. Multiple touches are
allowed; this is arcade volleyball, not regulation volleyball.

**Secret move: the Knuckle-Beaver.** Tap jump three times within about
0.6 seconds. A ✦ sparkle appears over your beaver, and if you touch the ball
in the next second, it wobbles on a randomized path until it wears off
(~1.3 s) or touches a beaver, the net or the sand. Holding jump doesn't
count, and the CPU never uses it. Untick Settings > Secret move for pure
physics.

- **1 player:** you play the left beaver; the predictive computer opponent
  plays the right. Pick its level in Settings: 1 Baby Beaver, 2 Weekend Beaver,
  3 Busy Beaver (default), 4 Eager Beaver, 5 Hardcore Beaver. Levels 1 and 2
  misjudge some incoming balls (about 40% and 20% of the time) and let them
  drop. **2 players:** share one keyboard or touchscreen.
- **Customize beavers & beach:** opens live previews using the actual kawaii
  character renderer, plus six clickable arena thumbnails: Dial-Up Dunes,
  Dot-Com Cove, Food Court Coast, Boys & Girls Club, School Beach Volleyball
  Pit and Mall Parking Lot.
  Each player can be **Boy** or **Girl**, with a separate eight-outfit wardrobe:
  Boy: swim shorts, surf shirt, neon windbreaker, denim overalls, grunge
  flannel + beanie, XXXL jersey, boy-band tank + frosted tips, rave-kid JNCOs.
  Girl: bikini, sporty one-piece, denim dress, roller-girl jacket, yellow
  plaid set, velour tracksuit, babydoll dress + butterfly clips, crop top +
  space buns.
  Switching character resets an incompatible outfit to that wardrobe's
  beach default. Appearance does not change controls or physics. Existing
  saved bikini/shorts preferences migrate into the corresponding wardrobe.
- **Run speed:** Settings > Beaver run speed offers 80%, 90%, 100% (default),
  115%, 130%, 150%, 175% and 200%. It applies to both beavers, including the CPU.
- **Install button:** the header's "Install game" offer (browser app install)
  only appears when the browser offers it. It is hidden inside the Windows
  app (which is already installed) and when BBBall already runs as an
  installed browser app.
- **Banter:** point quips depend on the matchup: Boy vs Boy gets bro sports
  talk, Boy vs Girl gets cheesy 90s flirting, Girl vs Girl gets late-90s
  girl talk. Character choice uses two Boy/Girl picker cards with previews.
  Banter stays up for the Settings > Point banter pause (3, 6 default, or 10
  seconds). Pressing any move/jump key (or tapping the court) dismisses it
  immediately.
- **Look & feel:** "Totally '99" Win98/neon is the default. "Back to the
  Future" switches the UI, ball and arena colours to a modern pastel look and
  relabels the characters "He/Him/Them Beaver" and "She/Her/Them Beaver".
  Pick it at the top of Settings, or flip eras anytime with the
  ⚡ BACK TO THE FUTURE / ⏪ BACK TO 1999 button in the header.
- **Branding:** the main page displays the provided SONG Labs seal, resized
  locally from the user's original logo rather than loading the large asset.
- **Music:** initially off. Tap the music-note button to enable the quiet
  soundtrack. Three original MIDI-style Web Audio
  synth arrangements are generated locally (not downloaded MIDI files).
  Volume is limited to a non-intrusive 50%.
- **Game sounds:** on by default and unlocked by starting a match, independently
  of music. Boing jumps, sandy landings, ball pops, spike whips, serve whistles,
  clean-return chimes, rubbery net failures, comic misses and win jingles.
  A clean return is cued only after a contacted ball clears the net; net
  collisions get different feedback. Mute game sounds in Settings.
- **Fullscreen:** use the fullscreen button, or your browser's F11 key.
  Arbitrary resizing and portrait/landscape orientations preserve the
  fixed court geometry. Letterboxing is intentional; physics never change
  with window size or pixel density.
- Switching tabs, losing window focus or opening settings pauses a match.
  Resume explicitly after returning. Music pauses too. Settings persist
  locally; music requires a fresh user gesture on each launch.

## Development & verification

```powershell
npm test
npm run check
```

Canvas rendering is separate from a deterministic 120 Hz simulation; each
frame draws a blend of the last two simulation steps, so motion stays smooth
on 60, 120 or 144 Hz displays.
Movement is immediate, gravity and jump trajectories are fixed, and
relative-travel substeps prevent fast ball contacts tunneling through the
net or players. Controls are tuned to feel fluid: when both directions are
held, the most recently pressed one wins (rolling from ← to → never stalls);
a key tap is latched until the simulation reads it, so taps shorter than a
frame still count; and a jump tapped up to 0.1 s before landing fires on
touchdown. Dome contact angle and player momentum determine returns;
stand slightly to the outside of the ball to send it toward the other side,
or jump to spike. AI predicts wall-reflected landings rather than teleporting.
Frame catch-up is bounded to avoid large simulation jumps after a stall.
Version 1.7.2 shrinks beavers again to a 48 unit radius (from 70 in 1.6),
leaving roughly a third more open sand per side, with the same 1150 jump
launch (about 206 units of reach).
Version 1.3 tunes movement to 418 units/second run speed, 1120 jump launch
and 3200 gravity (about 196 units of reach, 0.70 s airtime) with livelier
ball gravity. Version 1.1 increased jump launch speed from 665 to 960 court units/second
(44% faster), with matched gravity. Reach remains approximately 145 units,
but the apex arrives in approximately 0.30 seconds and the full jump in
0.62 seconds, rather than the previous 0.44/0.89 seconds. Tests enforce
rise within 100ms, apex timing, reach, landing and held-jump retriggering.

No build step. Edit the JavaScript/CSS and reload. **When deploying a new
version, increment `CACHE` in `sw.js`** so installed clients replace their
offline assets. If testing edits against an already cached version, clear
site data or unregister the worker in DevTools first.
