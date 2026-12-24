# Rewind TV

A browser player for archived television with a lightweight WebSocket server for the optional phone remote. The channel guide, remote, menus and sound effects run in your browser. Video streams directly from the [Internet Archive](https://archive.org/).

## Launch locally

Unzip the project and open `index.html` in a current browser. Click the TV picture to begin playback. For a TV and phone on the same trusted home Wi-Fi, install Node.js 22 or newer and run these commands in the unzipped folder.

```sh
npm ci
npm start
```

Open the same printed LAN address on both devices. This optional server binds to the local network over plain HTTP. Stop it with Ctrl+C. Use the HTTPS deployment for internet access.

Use **TV Input** to play a video from your device. The file stays local and remains available until you close or reload the tab.

## Deploy from GitHub to Vercel

1. Create a GitHub repository and upload the **contents of the extracted project folder**. Check that `index.html`, `vercel.json`, `catalog.js`, `styles.css`, the other scripts, `package.json`, `package-lock.json`, `api/`, `channels.csv` and `assets/` sit together at the repository root.
2. In [Vercel](https://vercel.com/new), import the GitHub repository.
3. Use the following project settings and click **Deploy**. The included `vercel.json` serves the player from the root folder. Leave Fluid compute enabled for the WebSocket function.

| Setting | Value |
| --- | --- |
| Root Directory | Repository root (`.`) |
| Framework Preset | Other |
| Build Command | Leave empty |
| Output Directory | `.` |
| Install Command | Automatic, with the override off |
| Environment Variables | None |

If you put the project in a subfolder, select the folder containing `index.html` as the Root Directory. After deployment, test a tape and a seek on the published URL. Push edits to the connected production branch to update the site.

## Use your phone as the remote

1. On the TV browser, play a tape once to enable audio. Choose **Pair phone** by the remote. On a small screen, choose **Use this device as TV** if needed.
2. Scan the QR code with the camera on your phone. Alternatively, open the same deployed URL on the phone, choose **Pair phone** and enter the eight-digit TV code. The code expires after five minutes.
3. Match the four digits on both displays, then select **Allow** on the TV. Keep the TV page open. On a private site both devices need access to the site.
4. Tap **TV Listings** on the phone to search while the tape keeps running. Choose a tape to send it to the TV or use **Surf these channels** for a filtered lineup. Use **123** to enter a channel number and **Arrows** to return to menu navigation. You can also drag the green slider.
5. Tap **Disconnect** on the remote, or **Phone linked → Disconnect phone** on the TV. If the phone has slept or either tab was reloaded, pair again. Some browsers require the first play or true full-screen activation to happen on the TV. Screen can still hide the TV cabinet.

### Connection details

- The ZIP uses `api/room.js` on the same host for control messages. Media streams directly to the TV. Pairing uses temporary rooms in memory. A restart or function timeout can trigger a reconnect. [Vercel WebSockets](https://vercel.com/docs/functions/websockets) can route clients to separate instances.
- The player also starts [PeerJS](https://peerjs.com/server/getting-started) discovery for direct WebRTC fallback. This uses the public PeerServer and the network traversal services configured by PeerJS. No API keys are needed. Temporary connection IDs and network addresses are involved in discovery. Direct pairing can fail on networks that block WebRTC. Try the same home Wi-Fi and the included Node server if it times out.
- The single-file edition uses WebRTC between devices and a browser channel for two tabs in one profile. For pairing, use a hosted URL. The dedicated WebSocket relay is included only in the project ZIP. QR codes are generated on the device.
- Only approve a phone you recognize. An approved controller can operate the player menus and alter DVR settings. A phone cannot enter a parental PIN remotely. Use private deployment access if you want to restrict the site itself.
- Run `npm ci` and `npm test` for the relay and simulated client tests. The TV and phone should be running the same catalog version.

## Find a show

Press **B**, search for a show such as *Modern Marvels*, then choose a tape. Filter by network, genre, year, commercials, duration or favorites. **Surf these channels** limits channel changes to the current results. Search for `#03` to find an exact channel number.

Press **G** for the on-screen program guide. Move right to browse chapters and press **Enter** to start at a selected chapter. Select **Info** for recording details and the original archive page.

| Keyboard | Action |
| --- | --- |
| Space | Play or pause |
| ↑ / ↓ | Change channels during playback |
| Number keys | Tune directly during playback |
| ← / → | Rewind or fast-forward. Press repeatedly for faster scans and press Play to resume |
| R / S / A | Replay the previous eight seconds, slow motion, advance |
| T / N / L | TiVo Central, Now Playing, return to playback |
| B / G / `/` | Full channel browser, program guide, title search |
| I / X | Program information, random tape |
| F / M / + / − | Full screen, mute, volume up or down |
| Arrow keys / Enter / Esc | Navigate menus, select, go back |

Drag the green bar to seek. In **TiVo Central → Messages & Setup → Settings**, adjust picture size, scan lines, sound effects, channel filters and playback behavior.

## Add a recording

`catalog.js` is the live channel list. `channels.csv` is a spreadsheet-friendly reference with dates, durations, commercial indicators, archive item links and chapter times. Editing the CSV alone leaves the player unchanged.

1. Find a publicly playable MP4 on an Internet Archive item page. Use the identifier following `/details/` and the exact filename from the file list. Preserve spaces, capitalization and any subfolder paths. The player encodes the filename for you.
2. In `catalog.js`, add a comma after the final object in `const tapes = [ … ];`. Append your object immediately before the closing `];`. Replace the example values below.
3. Add a matching row to `channels.csv` if you want the downloadable list to stay current. Reload the site, find your entry with **B**, and test playback and chapter jumps.

```json
{
  "id": "archive-item-identifier",
  "file": "Exact recording filename.mp4",
  "seconds": 3600,
  "series": "Example series",
  "title": "Episode title",
  "station": "Station name",
  "category": "Documentary",
  "date": "2003-05-18",
  "town": "",
  "note": "A brief description of the broadcast and any missing material.",
  "ads": false,
  "cue": 120,
  "chapters": [[0, "Start of tape"], [120, "Episode begins"]],
  "art": "https://archive.org/services/img/archive-item-identifier"
}
```

Channel numbering starts at **03** and follows array order. Append new entries to preserve saved positions and ratings. Set `seconds` to the entire recording duration. Use seconds from the start of the file for `cue` and each chapter. Keep chapters in ascending order. Set `cue` to zero to start at the beginning. Use a year or year and month if the exact recording date is unknown. A local image in `assets/covers/` also works for `art`. The optional `mirror` field points to an alternate HTTPS playback URL for the same file.

## What the DVR saves

- **Live TV** returns to the selected archive recording. Channel numbers are shortcuts to tapes. Several tapes may come from the same station.
- **Record** and **Season Pass** save references to catalog entries. Scheduled saves run while the player is open or when it next opens. No broadcast tuner or background recording service is connected.
- Playback positions, ratings, preferences and recording lists use browser storage. They stay with that browser profile and site address. Clearing site data removes them. The PIN only controls viewing in this browser.
- **With commercials** reflects the source description or recording notes. Some tapes are incomplete, combine several broadcasts or contain only part of an ad break. An unmarked entry may still have ads. Dates can reflect a tape label, broadcast or original episode year. Chapter times are approximate.
- Streaming requires internet access. Archive availability, file formats and buffering can affect playback and fast scans. If a tape stalls, try **Playback Options** or open the original item page.

## Sources and credits

- PeerJS 1.5.5 and QR Code Generator 1.4.4 are bundled in `phone-libs.js` with MIT license notices. The server uses [ws](https://github.com/websockets/ws).

- [TiVo Series2 Viewer’s Guide](https://manuals.plus/wp-content/sideloads/tivo-series-2-viewer-s-guide-optimized.pdf) for the menu, remote and playback references. This is an independent browser simulation.
- [Fast-forward recording by cognito perceptu](https://freesound.org/people/cognito%20perceptu/sounds/19044/), trimmed and filtered for the speed buttons.
- [TiVo button sound recordings](https://interglacial.com/~sburke/pub/sound/Tivo_sounds/).
- Caveat handwriting font, with its license in [assets/OFL.txt](assets/OFL.txt).
- Recording and preview sources are linked per entry in [channels.csv](channels.csv) and the program information screen. The repository contains the player and catalog. Broadcast videos remain on their source servers.
