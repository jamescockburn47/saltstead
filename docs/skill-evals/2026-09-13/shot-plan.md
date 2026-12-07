# Saltstead — a captain’s decisions

The current local V2 build is the subject. This is an application of the three
installed skills, ahead of deciding how to discuss them publicly. No LinkedIn post,
game deployment, commit or public upload is part of this run.

## Film brief

An approximately one-minute, 1920×1080 landscape film at 30 frames per second.
Show the captain making decisions aboard an actual sailing ship, using the spaces
below deck, spending money on stores, and firing a real broadside. End with the
chosen home and command purpose. No complete campaign or first-prize completion claim.

The creator’s V2 brief is preserved verbatim in the linked living game plan. The
sequence and captions below are the agent’s editorial choices from observed features.

| Shot | Length | Action and consequence | Starting conditions |
|---|---:|---|---|
| A ship to command | 7 s | The actual pilot follows a checked sea route; position changes. | Brig, ten hands, starting sea position and camera arranged. |
| A captain’s place aboard | 7 s | Walk in the cabin, press E at the chart station, open papers. | Captain placed inside the doorway of a larger hull. |
| Hands have competing jobs | 10 s | Click Repair parties; ship keeps sailing, material falls and hull improves. | Damaged hull/rig, two tired and one wounded hand, 24 repair stores. |
| Prepare the next passage | 10 s | Buy next-leg stores at Port Royal; displayed money falls and food/water rise. | Return to the original home berth; 200 gold and low supplies arranged. |
| Bring the guns to bear | 8 s | Actual broadside, reload and target damage. | Hove-to opponent, range, bearing, hull and weather arranged; enemy movement paused. |
| Know your command | 8 s | Inspect actual pirate articles, designated home and career requirements. Orientation only: no progression is demonstrated. | The original chosen pirate home; larger hull is a recording fixture, not earned progress. |
| Saltstead | 6 s | Underway exterior and closing title. | Reuse a checked sea course, no release/public-site claim. |

## Rehearsal and recording

Existing project capture scripts supplied the game-loop stepping and camera methods.
The new adapter uses isolated guest-browser state and never connects to the owner’s
browser profile. Remote account/chat/feedback routes are unnecessary and blocked.
All starting grants, repositioning and disabled systems belong to the recording
context. They are neither normal player abilities nor proof of earned progression.

The first scout caught three adapter problems before a full shoot: a cabin doorway
obscured the chart table; a normal guest could not use a warden teleport to stage a
port; and the supplied 200 gold was less than a full-locker quote of 205. The corrected
route uses an unobstructed cabin position, the original home berth, and the affordable
next-leg/reserve purchase. The game’s access and price checks were preserved.

The four-second crew trial passed through the actual desk action and game loop:
ship moved 7.24 m, repair material 24 → 23.67, hull .65 → .65165.
The exact 1080p30 file passed duration and full-decode checks. Timed extracted frames
show the order selection and later carpenter report. This is a controlled mechanism
test, not proof of human comprehension or continuous-motion quality.

The existing offline method renders one frame at a time; output fps is not a measure
of real-time game performance. The game’s only sound is its procedural band. A separate
real-time WebAudio recording captures that band for the editorial soundtrack; it is
not synchronized combat or environmental effects. The four-second audio trial encoded
an Opus stream, decoded successfully and had measurable non-silent content. This host
cannot supply audio perception to the assistant, so listening remains an owner check.

## Repeat commands

With the existing local development server running, use:

```text
node scripts/capture-skill-demo.mjs scout
node scripts/capture-skill-demo.mjs trial 03
node scripts/capture-skill-demo.mjs audio 60
node scripts/capture-skill-demo.mjs capture
```

`SALTSTEAD_URL` chooses an existing local server. Each run creates a unique directory
under `media/skill-demo/`; `DEMO_RUN` may explicitly name a new run. The manifest binds
the actual source fingerprint, Git revision/dirty paths, entry choices, frames,
before/after consequences and exact shot filenames. Game updates must finish before
recording; a changed game-source fingerprint fails the shoot.

## Delivered film

The exact delivery is
`media/skill-demo/2026-09-13T07-46-25-524Z-capture/edit-2/saltstead-skills-demo.mp4`.
The adjacent `index.html` is the local player, and `edit-manifest.json` binds the
exact clips, game-source fingerprint, capture helpers, soundtrack and master hash.
The earlier `edit/` master is retained as a superseded draft.

The final 56.000-second film contains 1,680 frames, H.264/yuv420p at 1920×1080/30 fps,
and AAC 48 kHz stereo. `technical-check.json` records the installed skill inspector's
passing metadata and full-decode result. `audio-levels.log` records decoded soundtrack
mean −21.3 dBFS and peak −6.3 dBFS. These establish technical properties, not listening.

The full take used `2026-09-13T07-46-25-524Z-capture`. Only these clips were replaced:

- 04 and 06: `2026-09-13T07-51-46-423Z-capture`, to correct inherited scroll positions
  and clarify food/water purchase versus orientation. Food rose 15 → 33, water
  15 → 41.25 and gold 200 → 155; repair remained full at 24.
- 07: `2026-09-13T07-58-49-422Z-capture`, to shorten a closing caption that overlapped
  an ordinary game message in the first export.
- The band came from the separate real-time
  `2026-09-13T07-40-39-034Z-audio` run. Measured source levels justified gain 3.0
  with 1.5-second fades; no synchronized sound-effects claim is made.

The editor takes explicit directories and an optional JSON map of replacement shot
IDs to directories. `DEMO_EDIT` chooses a new output name and defaults to `edit`;
existing outputs are refused. The exact final assembly arguments were:

```json
{
  "command": "node scripts/edit-skill-demo.mjs",
  "video": "media/skill-demo/2026-09-13T07-46-25-524Z-capture",
  "audio": "media/skill-demo/2026-09-13T07-40-39-034Z-audio",
  "replacements": {
    "04-provisions": "media/skill-demo/2026-09-13T07-51-46-423Z-capture",
    "06-command": "media/skill-demo/2026-09-13T07-51-46-423Z-capture",
    "07-horizon": "media/skill-demo/2026-09-13T07-58-49-422Z-capture"
  },
  "DEMO_EDIT": "edit-2"
}
```

Original takes, earlier exports and helper snapshots remain available. New captures
also verify that recording helpers stayed unchanged through the take. The editor
records mixed helper versions explicitly while requiring one game-source fingerprint.

Full-size first/middle/end capture frames, the exact-master contact sheet and timed
export frames were inspected for framing, text and visible consequences. The revised
closing frame was inspected from `edit-2/closing-check.jpg` at 55.9 seconds. The local
player loaded the exact 56-second video and advanced playback in a fresh browser;
see `artifact-check.json`. This is sampled visual and integration evidence. Continuous
motion, sound quality, pacing and human enjoyment remain unassessed.
