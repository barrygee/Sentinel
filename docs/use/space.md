# Space

Satellites on a globe, and when they pass over you. Positions are worked out on your computer from TLEs (orbit data), so Space works offline once they are loaded.

## Features

- **Find a satellite** by name, NORAD ID or category in **FILTER**. Searching looks through every category, whichever is picked; **ALL SATELLITES** (the first button) lists every category at once.
- **Satellite details**: ground track for the next orbits, footprint, radio frequencies and upcoming passes.
- **Track satellite**: keep the map on it; listed under **TRACKING**.
- **PASSES** pane: the next passes over you, soonest first, with rise time, highest elevation and length. Search by satellite name, NORAD ID or category (as in **FILTER**), and use the category buttons to narrow it further. Select one for its sky plot.
- **Pass alerts**: about five minutes before it rises (the bell on a pass).
- **Auto-tune SDR**: your radio tunes to the downlink at rise and goes back at set.
- **Record pass**: records while auto-tuned.
- **DAY / NIGHT** shading and **LOCATION NAMES**.
- **3D globe**: the **MAP** and **GLOBE** buttons on the right-hand rail switch between the flat map and a 3D globe.

![The SPACE map zoomed out: the ISS (ZARYA) over Morocco with its visibility footprint as a circle, its ground track over the next orbits as curved lines across the Americas, Europe and Asia, and this machine's location marked over the UK.](../images/space-iss.png)

![The PASSES pane: three upcoming passes, soonest first, each with its rise time, length and highest elevation, and category buttons above to filter them.](../images/space-passes.png)

## 3D globe

The right-hand rail has two view buttons under **GO TO MY LOCATION**: **MAP** (a folded map) and **GLOBE** (a sphere). The highlighted one is the view showing; press **GLOBE** to see satellites on a 3D globe and **MAP** to go back. Sentinel remembers which view you left Space in.

- Each satellite sits at its **real altitude** above where it is now and moves smoothly along its orbit between updates. Its label, styled like the flat map's, gives its name and height in kilometres, and a dashed line drops to the point beneath it.
- The **selected** satellite is drawn in lime inside corner brackets, with the same orbits as the flat map: the one it has just flown (dotted), its current one, then the next two passes, each fainter than the last. Its footprint is the flat map's dark disc with a black outline. Orbits are drawn at the height the satellite will be at, so an eccentric orbit (such as Molniya) swings out and back.
- **Add more satellites**: open one in **FILTER** or **PASSES** and press **Add to 3D globe** (the globe icon). Up to 12 can be added. They are drawn in white with their current orbit and footprint. Press the button again to take one off.
- Click a satellite on the globe, or pick one in **FILTER** or **PASSES**, to select it: the globe glides round to it, and the previous one fades out as it turns.
- **AUTO-ROTATE** (the circling arrow under **GLOBE**, shown only in 3D) turns the globe slowly on its own. It pauses while you drag, and tracking a satellite takes over from it. Press it again to stop the motion.
- **FILTER**, **PASSES**, **Track satellite**, pass alerts, auto-tune and recording all work the same in 3D. Tracking keeps the globe over the satellite.
- **GROUND TRACK** and **FOOTPRINT** in **MAP LAYERS** show or hide the orbits and footprints on the globe too.
- Drag to turn the globe, scroll or pinch to zoom, or use the rail's **+** and **−**. Zoom right out to see geostationary satellites (about 35,800 km up). **GO TO MY LOCATION** turns the globe back to you. With the globe focused, the arrow keys turn it, **+** and **−** zoom, and **Home** returns to your location.

The 3D globe needs WebGL. If your browser or device doesn't have it, Space says so and the flat map stays available. It works fully off grid: its coastlines, borders and country names ship with Space. It doesn't use the flat map's tiles or your downloaded offline regions, so it shows no roads, towns or terrain.

## Load satellites

**Settings › SPACE › Online Data Source**: pick categories, then **UPDATE TLE**.

With no internet, set Space's **Source Override** to **OFF GRID** and use **TLE Import**: a `.txt` file, three lines per satellite (name, then the two element lines).

## Catch and record a pass

1. Set this machine's **Location** and [add a radio](sdr/add-a-radio.md).
2. In **PASSES**, on the pass: turn on **Auto-tune SDR**, then **Record pass**.
3. Leave Sentinel open in a browser tab. The browser does the tuning.

The recording appears in SDR's **RECORDINGS**.

## Settings

All in **Settings › SPACE**.

| Setting | What it does |
|---|---|
| **Source Override** | **ONLINE** or **OFF GRID** for Space only |
| **Online Data Source** | Online: TLE categories to download; **UPDATE TLE** |
| **TLE Import** | Off grid: load TLEs from a `.txt` file |
| **TLE Database** | What is stored; clear one category or all |
| **Satellite Frequencies (JSON)** | Downlinks used by auto-tune |
| **Filter Hover Behaviour** | Whether hovering a satellite in **FILTER** moves the map |

## Tips

- Higher maximum elevation means a clearer signal.
- TLEs drift a few kilometres a day: update weekly, and before going off grid.

## If it's not working

- **"No satellite data available":** load TLEs.
- **No auto-tune on a satellite:** add its downlink to **Satellite Frequencies (JSON)**.
- **Pass came and went, nothing tuned:** no browser had Sentinel open, no radio was connected, or a decoder holds the radio.
