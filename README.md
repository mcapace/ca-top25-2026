# Cigar Aficionado — Top 25 Cigar Lounge

The Top 25 project opens in a photographic private lounge. Scroll to the glass humidor wall, drag to look around, and choose a door or keep scrolling through the five cabinets. Each cigar opens its published review, rating, specifications, full profile and original band photograph. The gallery and shelves display each published score beside its cigar. Scroll through the full review and specifications, or select a tasting note to jump to the editors’ words. Thursday’s Cigar of the Year opens in a twin-door humidor. Scrolling lifts the photographed cigar off its shelf and turns it alongside the full review. On a phone, the cigar settles above the text. A stationary layout follows the reader’s reduced-motion or data-saver preference. Once Friday’s final release is available, the gallery and cabinet tour follow rank order from 1 through 25. **Tilt in 3D** uses the transparent 2025 side photograph. Drag or use the slider to tilt it up to 16° either way. The wrapper has shallow WebGL relief and moving light. The photographed head, foot and silhouette keep their contours at every tilt.

Run the site from this directory with no build step.

```sh
python3 -m http.server 8080
```

Open `http://localhost:8080/`. To create an offline copy, run `python3 build-standalone.py` and open `top25-standalone.html`.

## Editions and release week

The default edition is the 2026 beta. The complete 2025 cabinet collection is at `/2025/`. Only the archive loads the 2025 records. The lounge interiors, cedar drawers and presentation humidor are generated scenery. The cigar profiles, band images, reviews, scores and masthead are the supplied Cigar Aficionado archive assets.

The live release calendar is at `/#week`. Open `/2025/#reveal/1` for the full-screen winner and `/2025/#films` for the ten published films. Each Top 10 review also plays its film inline. The 2026 edition uses the corresponding routes as the reviews arrive.

Run `python tools/cutouts.py` with Pillow, NumPy and SciPy to rebuild all 25 transparent profiles and the two high-resolution versions. The matte follows the visible leaf, paper and band edges, including where the archive crops a foot at the image boundary.

The gallery at `/collection/` centers each released cigar in a full-screen studio with its brand in the background and the original 2025 photography. Swipe, use the arrow buttons or keys, or select a neighboring cigar to bring it forward. The photographs slide and change scale at a fixed angle. The backgrounds draw on cedar, walnut, oxblood leather, brass and humidor felt. One origin selector filters both the gallery and the searchable rankings. The complete edition highlights the top three with their original band photographs, with the winner featured on smaller screens. Select a cigar or **Read review** to open a full-page editorial review. The original cigar photograph, score and tasting notes lead into the complete published text, a close-up of the band and blend specifications. Readers can return to their place in the collection or continue directly to the next released review. The masthead links directly to the rankings and release schedule. Direct links such as `/collection/#cigar-1` and release previews such as `/collection/?day=mon` work here too. The locally served Fahkwang display font license is in `collection/media/Fahkwang-OFL.txt`.

| Cabinet | Ranks | Preview |
| --- | --- | --- |
| Monday, December 14 | 10, 9, 8 | `/2025/?day=mon#room/mon` |
| Tuesday, December 15 | 7, 6, 5 | `/2025/?day=tue#room/tue` |
| Wednesday, December 16 | 4, 3, 2 | `/2025/?day=wed#room/wed` |
| Thursday, December 17 | 1 | `/2025/?day=thu#room/thu` |
| Friday, December 18 | 11–25, three per tray | `/2025/?day=fri#room/fri` |

Use `/2025/?day=before` for the closed cabinets. Each day in the rehearsal includes all earlier reveals. The live edition ignores rehearsal parameters. Only its own imported records open cabinets.

## Navigation and rendering

- `/#humidor` opens the cabinet wall. `/#gallery` opens the searchable collection. `/#review/1` opens the winner’s tasting. The earlier `/edition/` links carry their day and rank through to the lounge.
- Scrolling, direct cabinet links, left and right arrow keys, and previous and next controls all navigate the room. Native vertical touch scrolling works alongside horizontal dragging.
- WebGL projects the lounge and cabinet photographs onto depth meshes. Camera translation separates the front table, leather chairs and back wall. A CSS photographic view is ready on first paint and handles unavailable or lost WebGL. Reduced motion uses stationary cuts, a static door selector and the same photographs.
- The lounge uses the locally served upright variable font Zalando Sans. Its width changes with the approach to a cabinet. The font license is in `passage/OFL.txt`.

Previous studies are preserved at `/editorial.html`, `/edition/newspaper.html` and `/dark.html`. Their earlier design notes are in `docs/UPGRADE-NOTES.md`.

## Operating the 2026 beta

The legacy editorial site is the source of record. Install the import dependencies with `python -m pip install -r tools/import-requirements.txt`. Run `python tools/import_top25.py` to sync 2026, or append `--check` to validate the pages and photographs without writing an edition. For a rehearsal against all 25 published 2025 pages, use `python tools/import_top25.py --year 2025 --check --output /tmp/top25-rehearsal`.

The importer starts at the published year index, follows its review links, verifies the edition and ranking and applies the New York calendar in `editions/2026/calendar.json`. It stores the complete editorial paragraphs and credit, score, price and currency as published, blend and size, source URLs, photographs and the publisher’s Top 10 player when present. A later run picks up corrections and late videos. A missing page or an unreadable image retains the last good review. Images are content-addressed and the manifest is replaced after its files are ready. A review can open independently of other cigars in its cabinet.

The **Sync public Top 25** workflow polls every 20 minutes from 7:11 a.m. through 3:51 p.m. Eastern, December 14–18, with a 6:17 p.m. follow-up and 10:17 a.m. weekend catch-ups. It also supports manual dispatch. On a partial failure it commits verified entries and flags the run. The Vercel paths under `/published/` mirror the public files on main, so routine editorial changes reach the beta even if a bot commit skips a build. During a mirror outage the page can use its deployed snapshot.

### Neptune Cigars

The light and dark logo artwork comes from Neptune’s official site (`/heritage/logo.png` and `/heritage/logo-dark.png`). The 2026 lounge credits Neptune as presenting sponsor. The archive labels the placement as a beta sponsor preview. Editorial ratings and sponsor links have separate placements.

After Neptune confirms it carries the exact cigar, open **Actions → Sync public Top 25 → Run workflow** on GitHub. Enter the rank and exact product URL to publish the link. The same form can remove a link. From a checkout, run the command below and commit `partners/neptune.json` to main. The link is keyed by edition and published cigar slug. Use `--remove` in place of `--url` to withdraw it. Missing entries show only the presenting credit.

```sh
python tools/neptune_link.py --year 2026 --rank 10 --url "$CONFIRMED_NEPTUNE_PRODUCT_URL"
```

### Flex inventory

The legacy tags use Google Ad Manager network **4054**. The inventory and capitalization were verified against the 2025 index and review templates and the publisher’s tag implementation. The beta gives each position one responsive mount. The cabinet panorama and the review film player have uninterrupted space.

| Page | Ad unit beneath /4054/ | Position and tile | Beta placement |
| --- | --- | --- | --- |
| Rankings | CigarAficionado.Top25.NEW/Top25.Homepage.New | billboard_1 / 1 | After gallery tools |
| Rankings | Same as above | leaderboard_3 / 4 | After the rankings |
| Review | CigarAficionado.Top25.New | billboard_1 / 1 | Between review sections |
| Review | Same as above | sidebox_1 / 8 | Desktop tasting-note rail |
| Review | Same as above | sidebox_3 / 10 | Below cigar details |

Open `/2025/?ads=preview#review/10` or `/2025/?ads=preview#gallery` for labeled, container-sized placement proofs. Proof mode generates no display-ad requests. Public beta delivery is initially off. For paid delivery, Ad Ops adds the final hostname to the publisher’s Cookiebot domain group, confirms the inventory and fills in the group ID and delivery switch in `passage/flex-ads.js`. Live mode uses the publisher’s consent gate (including limited ads and GPC), sets its existing pos/tile/rb targeting, and destroys slots on navigation. Empty slots collapse.
