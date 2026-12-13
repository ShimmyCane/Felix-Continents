# Learning through play: ideas for more gestures, movement, graphics and choices

Jimmy's note after testing: the interactive exhibits are the strength; keep going that way. This is a menu, not a plan. Nothing here is built yet. Each idea is one gesture, one idea, no timers, no losing (gentle mode stays on).

Size: S = under a day for one agent, M = a few days, L = a new toy.
Device notes (checked against what iPad Safari allows, not tested here): tap, drag, pinch, two-finger twist, press-and-hold and flick all work. Shake and tilt need `DeviceMotion`/`DeviceOrientation`, which on iPad asks the grown-up for permission once, so they must be optional with a touch fallback. The microphone is left out (privacy, permission). Vibration does not exist on iPad Safari. All sound stays synthesised in the browser; no network.

## A. Gestures worth using more

| Gesture | Where it fits | Why it teaches |
|---|---|---|
| Flick with momentum (spin the globe and let it coast) | Our Planet | feels like a real ball; S |
| Two-finger twist | Moving Land: twist a dial like a clock to run time backwards and forwards | time as a dial, not a slider; S |
| Two-finger pull apart | Moving Land: pull Pangaea apart, or squeeze two plates together | the force is felt, not read; M |
| Press and hold to build, release to let go | Shaky Ground volcano: pressure rises while held, release to erupt; or ridge: hold to grow a mountain | pressure that builds; S |
| Swipe to draw | Sun, Wind & Rain: draw wind arrows and watch clouds follow | child sets the cause; M |
| Rub / scrub | Land & Life: rub away the snow to find the tundra; wipe fog off a rainforest | discovery; S |
| Shake the iPad (optional) | Shaky Ground: shake it and the globe's blocks wobble | body moves, ground moves; M |
| Tilt the iPad (optional) | Weather: tilt to roll clouds or pour rain downhill (rivers) | gravity and slopes; M |

## B. Ideas by world

### Our Planet
1. **Sticker book.** Drag an animal sticker from a tray onto its continent (kiwi to Oceania, penguin to Antarctica). A wrong place bounces back kindly. Stickers stay on the globe on this device only. M
2. **Dig a hole.** Press and hold anywhere; a tunnel line goes through the middle and a pin appears on the opposite side ("you'd come out in the ocean!"). Great for ocean-versus-land sense. S
3. **Day and night.** Drag a little sun around the globe; the shadow edge follows; a tiny house tells you what time it is there. M
4. **Colour the ocean.** Tap an ocean name to fill it with its own colour and a sound. S

### Moving Land
5. **Fossil bridge.** Drag a matching fossil from one coast to the other (Mesosaurus in South America and Africa); a line joins them when the plates are back together. M
6. **Time dial.** Replace the slider with a twisty clock dial (keep the slider as the keyboard fallback). S
7. **Fingernail race.** Hold a finger on a ridge and a real-speed tick shows how little it moves in a minute. S
8. **Why is it a puzzle?** After the jigsaw, wiggle one piece and see the coast shapes glow where they fit. S

### Shaky Ground
9. **Build a house.** Drag blocks onto a table; the table shakes gently; wide-base houses stand and tall thin ones wobble. Choice: wide or tall. No one is hurt; pieces just wobble and settle. L
10. **Volcano pressure.** Hold to build pressure (a steam gauge), release to puff gas and ash. This is the "gases" idea from the first brief. S
11. **Fault slide.** Two hands slide two blocks in opposite directions; they stick, then slip with a soft pop. S

### Land & Life
12. **Plant a seed.** Tap anywhere on the land; the right tree, cactus or moss grows for that place's climate. Wrong place for a seed shows a "needs more water" cloud. M
13. **Climb a mountain.** Drag a hiker up a mountain slice; the thermometer drops and the plants change ring by ring. M
14. **Choose a home.** "Where would a polar bear live?" Pick from three places; show why, kindly. S

### Sun, Wind & Rain
15. **Rubber duck current.** Drop a duck in the sea and watch it drift with the currents (a real story). M
16. **Moon pulls the tide.** Drag the moon around the Earth; the ocean bulges follow. M
17. **Draw the wind.** Swipe arrows on the globe; clouds slide along them and rain where they meet mountains. M
18. **El Niño switch.** One switch flips warm or cool water; some places go wetter, some drier. Only after sources are checked. S

## C. Choices that matter (cheap, and children love them)

- "Which way will it go?" Guess first, then watch. A tap on one of two options before every toy. S
- "Build your own world": pick wind, mountain, ocean and see what grows. L (later)
- Choose a travel buddy (any of the existing continent animals) that follows you across the worlds. S

## D. Graphics, sound and feel

- Soft particles (steam, rain, dust) with a Gentle-mode cap; none under reduced motion (replace by a gentle fade).
- Each continent gets its own short synth tune so the ear learns the map. S
- A friendly "pop" and a small star burst when something clicks into place (already in use; extend it).
- Big paintable colour themes (day, dusk) from the existing palette. S
- Optional: a short drawn "doodle" style for stickers, inspired by historical illustration only, never a living artist.

## E. Recommended first set (best learning per day of work)

1. Dig a hole (2)
2. Volcano pressure (10)
3. Time dial (6)
4. Sticker book (1)
5. Fossil bridge (5)
6. Plant a seed (12)
7. Rubber duck current (15)
8. Guess first, then watch (C)

These are mostly tap, hold and drag. They need no new permissions and are easy to test with the existing touch test helpers (`tests/helpers.js`).

## F. Guardrails

- One idea per step; never scary; no casualty numbers; dates say "about".
- Everything works from `file://` with no network.
- Storage (stickers, buddy) stays on the device; nothing leaves it; no names or places.
- Every gesture has a button or keyboard alternative; target size 44 px or more.
- Every new toy gets the same tests as the existing ones: full play by touch at the three sizes, zero console errors, clean exit when changing worlds.
