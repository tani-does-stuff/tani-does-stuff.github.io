# Time of day: the corridor follows the clock (built December 2026)

The site's corridor (the 3D night-market walkway on the main page) changes with the visitor's local time:
morning deliveries, a bright lunch rush, lanterns coming on at dusk, the busy night it has now, last orders,
and closing time. Visual mock-ups of every phase are in the sketchbook (`ideas/sketchbook.html`, section
"Time of day").

## Built

All six phases, the skylights, the props, the lamps switching on at dusk, "your stall stays lit" at closing,
greetings on the About board, `?time=0130`, and a clock in the top bar with a panel: a time slider, Follow my
clock, Keep it night, and holiday decorations (on/off, plus a picker to preview each). Holidays, on top of any
phase (when two overlap, the first in this list wins):

| Holiday | When | Decorations |
|---|---|---|
| New Year's Eve | 31 Dec – 1 Jan | gold and silver streamers, fireworks bursting under the skylights |
| April Fools' Day | 1 Apr | every stall sign hangs upside down |
| Valentine's Day | 13–14 Feb | pink and red hearts turning under the roof |
| Carnaval | the Saturday to Tuesday before Ash Wednesday (from the Easter date) | confetti and red-yellow-green streamers |
| Lunar New Year | the first 8 days (dates table 2026–2032) | swaying red paper lanterns, a red haze |
| Easter | Good Friday to Easter Monday (computed) | pastel eggs on the counters and from the roof |
| Diwali | 2 days either side (dates table 2026–2032) | flickering oil lamps on the counters, marigold strings, a warm haze |
| Sint-Maarten | 10–11 Nov | children's paper lanterns on sticks, bobbing |
| Pride Month | June | rainbow bunting |
| Halloween | 24–31 Oct | glowing pumpkins, a purple haze |
| Winter lights | 1 Dec – 6 Jan | coloured bulbs, a tree, snow |

No royal or national-pride holidays (King's Day was removed). The Lunar New Year and Diwali tables need
extending after 2032; without a row, those two simply don't show.

## Ground rules

1. **Never closed, never hidden.** This is a portfolio: most visitors (recruiters, colleagues) come in office
   hours. Every stall's board, link and form works in every phase. The phases change mood, never access.
2. **Night is the signature.** The current look stays the default: it's used whenever the clock is unknown,
   and it's the "Evening" phase.
3. **Light changes, not layout.** Phases change colours, light, fog and a few props. Text on the boards keeps
   exactly the same contrast, so nothing gets harder to read.
4. **No location.** The time comes from the device clock only. No geolocation, no network calls.
5. **Calm.** A phase change while you're looking fades over about 2 seconds; with reduced motion it switches
   instantly and nothing flickers.

## The six phases

Times are local. Dusk moves with the season (see "Dusk follows the year"); the others are fixed.

| Phase | Local time | Mood | In the 3D corridor | Props | On the boards (2D) |
|---|---|---|---|---|---|
| **Deliveries** | 06:00–11:00 | cool, waking up | pale blue-grey light from roof windows, light fog, stall lamps off but signs lit | crates and a sack trolley at the entrance, steam from a kettle at the first stall, left-wall shutters halfway up | "Good morning" in the About header |
| **Lunch rush** | 11:00–dusk | bright, busy | warm daylight through skylights, shortest fog, stall lamps soft | stools out, a menu chalkboard by the counters | none (the plainest phase) |
| **Lights on** | dusk–20:00 | golden, a little magic | orange-pink sky in the skylights; on arrival the stall lamps switch on one by one down the corridor (once per visit) | strings of bulbs along the ceiling | none |
| **Evening** | 20:00–00:00 | the current look | as now: dark green fog, warm stall lights, flickering tube light | as now | none |
| **Last orders** | 00:00–03:00 | late, intimate | lights lower, fog closer, neon a bit stronger; the arcade stall is the brightest place | the bar cat asleep on a counter, half the left-wall shutters down | "Still up?" in the About header |
| **Closing time** | 03:00–06:00 | quiet, playful | most lamps off; the stall you're at stays fully lit (it follows you as you walk) | a mop and bucket, chairs on tables, a "Closing up, but come on in" sign | "We're closing, but stay as long as you like" |

## Dusk follows the year

Dusk (the start of "Lights on") is earlier in winter and later in summer, worked out from the month only, for
around 52°N (the Netherlands):

    dusk = 19:00 + 2:30 × cos(2π × (day of year − 172) / 365)   → about 16:30 in late December, 21:30 in late June

"Lunch rush" ends at dusk, and "Lights on" lasts until 20:00 or until 1 hour after dusk, whichever is later.
Visitors in other countries get the same curve: close enough, and it needs no location.

## What changes, exactly

The corridor today: background `#050806`, fog `#0a120d` from 6 to 40 m, ambient light `#4d6a58` at 0.65,
one flickering tube light, one warm point light per stall, and the arcade's two neon lights.

| Setting | Deliveries | Lunch rush | Lights on | Evening (now) | Last orders | Closing |
|---|---|---|---|---|---|---|
| Background / fog colour | `#9fb4c0` | `#d8d0b8` | `#4a2a3a` | `#050806` / `#0a120d` | `#05060a` | `#030405` |
| Fog near–far (m) | 10–50 | 14–70 | 8–45 | 6–40 | 5–30 | 4–24 |
| Ambient | `#c8d4e0` 0.9 | `#fff0d0` 1.1 | `#d08a7a` 0.7 | `#4d6a58` 0.65 | `#3a4a6a` 0.5 | `#2a3040` 0.4 |
| Stall lights | 0.3 | 0.6 | 0 → 1.7 (switching on) | 1.7 | 1.2 | 0 except yours (1.7) |
| Tube light | off | off | on | flicker | flicker more | off |
| Skylights (new) | pale blue | warm white | orange-pink | dark | dark | dark |

The roof gets a row of skylight panes (one emissive strip per 9 m): they carry the time of day, and at night
they're just dark glass. Props are a few small meshes per phase, added and removed when the phase changes.

## Controls

- **A clock in the dock** (next to the stall directory) shows the phase's icon and the local time.
  Tapping it opens a small dial: drag around it to preview any time ("pretend it's 01:30"), or switch
  "Follow my clock" back on. The choice is kept on the device.
- **A link can set it:** `?time=0130` opens the site at that time (also how screenshots and tests are made).
- **"Keep it night":** one switch for people who just want the classic look.

## The rest of the site

- **Boards (2D):** only the small greetings above change. Colours, sizes and contrast stay the same.
- **Arcade cabinets:** optional and later: each cabinet page could tint its marquee glow by phase (dawn blue,
  dusk pink). The games themselves don't change (Rooftop Tag is always night).
- **Seasons** (December lights, New Year's fireworks, Lunar New Year lanterns, Diwali lamps) are a separate layer on top of any
  phase, planned after this.

## Performance and accessibility

- No new lights; phases only change colours and intensities of the ones there are, plus a few props.
- A phase is worked out at load and re-checked once a minute; the 3D scene only re-colours when it changes.
- Reduced motion: no fades, no switching-on sequence, no flicker.
- The skylights and props are decoration: no text in them, nothing to read or click.

## Build plan

| Step | What | Size |
|---|---|---|
| 1 | `phase(now)` with the dusk curve, `?time=` override, a test that checks every hour of a few dates | S |
| 2 | Corridor re-colouring: background, fog, ambient, stall lights, tube light, with the 2-second fade | S |
| 3 | Skylights in the roof | S |
| 4 | Props per phase (crates, kettle steam, stools, bulbs, cat, mop) and the "your stall stays lit" closing rule | M |
| 5 | The "lights switch on one by one" moment at dusk | S |
| 6 | The clock and dial in the dock, "Follow my clock" and "Keep it night", saved on the device | M |
| 7 | Greetings on the About board; screenshots of every phase at laptop and phone size | S |

Steps 1–3 already give the whole effect; 4–7 add the charm.

## Decisions taken in this draft

- Daytime phases look **open and bright**, not closed (portfolio visitors come by day).
- Unknown clock or "Keep it night" = **Evening**, today's look.
- Dusk uses **the month, not location**.
- The dial **previews** a time; it never changes what's on the boards.
