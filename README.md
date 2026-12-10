# Cigar Aficionado — Top 25 Cigar Lounge

The Top 25 project opens in a photographic private lounge. Scroll to the glass humidor wall, drag to look around, and choose a door or keep scrolling through the five cabinets. Each cigar opens its published review, rating, specifications, full profile and original band photograph. The gallery and shelves display each published score beside its cigar. Scroll through the full review and specifications, or select a tasting note to jump to the editors’ words. Thursday’s Cigar of the Year opens in a twin-door humidor. Scrolling lifts the photographed cigar off its shelf and turns it alongside the full review. On a phone, the cigar settles above the text. A stationary layout follows the reader’s reduced-motion or data-saver preference. Once Friday’s final release is available, the gallery and cabinet tour follow rank order from 1 through 25. **Tilt in 3D** uses the transparent 2025 side photograph. Drag or use the slider to tilt it up to 16° either way. The wrapper has shallow WebGL relief and moving light. The photographed head, foot and silhouette keep their contours at every tilt.

Run the site from this directory with no build step.

```sh
python3 -m http.server 8080
```

Open `http://localhost:8080/`. To create an offline copy, run `python3 build-standalone.py` and open `top25-standalone.html`.

## Editions and release week

The default edition uses the complete published 2025 Top 25. The lounge interiors, cedar drawers and presentation humidor are generated scenery. The cigar profiles, band images, reviews, scores and masthead are the supplied Cigar Aficionado archive assets.

The full-screen winner reveal is at `/#reveal/1`. The release calendar at `/#week` rehearses December 21–25, 2026 using the same public material.

Run `python tools/cutouts.py` with Pillow, NumPy and SciPy to rebuild all 25 transparent profiles and the two high-resolution versions. The matte follows the visible leaf, paper and band edges, including where the archive crops a foot at the image boundary.

The gallery at `/collection/` centers each released cigar in a full-screen studio with its brand in the background and the original 2025 photography. Swipe, use the arrow buttons or keys, or select a neighboring cigar to bring it forward. The photographs slide and change scale at a fixed angle. The backgrounds draw on cedar, walnut, oxblood leather, brass and humidor felt. One origin selector filters both the gallery and the searchable rankings. The complete edition highlights the top three with their original band photographs, with the winner featured on smaller screens. Select a cigar or **Read review** to open a full-page editorial review. The original cigar photograph, score and tasting notes lead into the complete published text, a close-up of the band and blend specifications. Readers can return to their place in the collection or continue directly to the next released review. The masthead links directly to the rankings and release schedule. Direct links such as `/collection/#cigar-1` and release previews such as `/collection/?day=mon` work here too. The locally served Fahkwang display font license is in `collection/media/Fahkwang-OFL.txt`.

| Cabinet | Ranks | Preview |
| --- | --- | --- |
| Monday, December 21 | 10, 9, 8 | `/?day=mon#room/mon` |
| Tuesday, December 22 | 7, 6, 5 | `/?day=tue#room/tue` |
| Wednesday, December 23 | 4, 3, 2 | `/?day=wed#room/wed` |
| Thursday, December 24 | 1 | `/?day=thu#room/thu` |
| Friday, December 25 | 11–25, three per tray | `/?day=fri#room/fri` |

Use `/?day=before` for the closed cabinets. Each day in the rehearsal includes all earlier reveals. Production release times and server-side embargo controls are still to be configured before adding unpublished 2026 material.

## Navigation and rendering

- `/#humidor` opens the cabinet wall. `/#gallery` opens the searchable collection. `/#review/1` opens the winner’s tasting. The earlier `/edition/` links carry their day and rank through to the lounge.
- Scrolling, direct cabinet links, left and right arrow keys, and previous and next controls all navigate the room. Native vertical touch scrolling works alongside horizontal dragging.
- WebGL projects the lounge and cabinet photographs onto depth meshes. Camera translation separates the front table, leather chairs and back wall. A CSS photographic view is ready on first paint and handles unavailable or lost WebGL. Reduced motion uses stationary cuts, a static door selector and the same photographs.
- The lounge uses the locally served upright variable font Zalando Sans. Its width changes with the approach to a cabinet. The font license is in `passage/OFL.txt`.

Previous studies are preserved at `/editorial.html`, `/edition/newspaper.html` and `/dark.html`. Their earlier design notes are in `docs/UPGRADE-NOTES.md`.
