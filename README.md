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

The gallery at `/collection/` centers each released cigar in a full-screen studio with its brand in the background and the original 2025 photography. Swipe, use the arrow buttons or keys, or select a neighboring cigar to bring it forward. The photographs slide and change scale at a fixed angle. The backgrounds draw on cedar, walnut, oxblood leather, brass and humidor felt. One origin selector filters both the gallery and the searchable rankings. The complete edition highlights the top three with their original band photographs, with the winner featured on smaller screens. Select a cigar or **Read review** to open a full-page editorial review. The original cigar photograph, score and tasting notes lead into the complete published text, a close-up of the band and blend specifications. Readers can return to their place in the collection or continue directly to the next released review. The masthead links to the rankings and the 2025 Top 10 films. Each review has a direct link such as `/collection/#cigar-1`. The locally served Fahkwang display font license is in `collection/media/Fahkwang-OFL.txt`.

| 2026 release | Ranks | Live cabinet |
| --- | --- | --- |
| Monday, December 14 | 10, 9, 8 | `/#room/mon` |
| Tuesday, December 15 | 7, 6, 5 | `/#room/tue` |
| Wednesday, December 16 | 4, 3, 2 | `/#room/wed` |
| Thursday, December 17 | 1 | `/#room/thu` |
| Friday, December 18 | 11–25, three per tray | `/#room/fri` |

The 2025 cabinet wall at `/2025/#humidor` opens every group in rank order. For example, `/2025/#room/2-4` opens Nos. 2–4. Old weekday cabinet and rehearsal links resolve to the corresponding archive view. The live 2026 cabinets open as their own reviews are imported.

## Navigation and rendering

- `/#humidor` opens the cabinet wall. `/#gallery` opens the searchable collection. `/#review/1` opens the winner’s tasting. The earlier `/edition/` links carry their day and rank through to the lounge.
- `/#process` and `/2025/#process` show the four illustrated steps from the classic Top 25. Select **How we choose the Top 25** at either lounge entrance, or open the process from the galleries or the 2026 release calendar. The original drawings assemble as each step comes into view. Reduced-motion and data-saver modes show the finished illustrations immediately.
- Scrolling, direct cabinet links, left and right arrow keys, and previous and next controls all navigate the room. Native vertical touch scrolling works alongside horizontal dragging.
- WebGL projects the lounge and cabinet photographs onto depth meshes. Camera translation separates the front table, leather chairs and back wall. A CSS photographic view is ready on first paint and handles unavailable or lost WebGL. Reduced motion uses stationary cuts, a static door selector and the same photographs.
- The lounge uses the locally served upright variable font Zalando Sans. Its width changes with the approach to a cabinet. The font license is in `passage/OFL.txt`.

Previous studies are preserved at `/editorial.html`, `/edition/newspaper.html` and `/dark.html`. Their earlier design notes are in `docs/UPGRADE-NOTES.md`.

## Operating the 2026 beta

### Analytics

The hosted 2026 lounge, 2025 archive and alternate collection use Cigar Aficionado’s Google Tag Manager container, `GTM-TMBRMD`. Each sets the data-layer channel to `Top 25` before loading the container. GTM manages Cookiebot and the publisher’s Google Analytics tags. Tag Assistant can connect to `https://lounge.cigaraficionado.com/` to check the installation.

### Links between the two sites

The production lounge hostname is `lounge.cigaraficionado.com`. Once it serves the lounge over HTTPS, the legacy 2026 landing page can place this same-tab link beside the rankings heading.

```html
<a href="https://lounge.cigaraficionado.com/">Try the new Cigar Lounge (beta)</a>
```

On a published review, use `https://lounge.cigaraficionado.com/#review/{rank}`, substituting its numeric rank once that review is available in the lounge. The lounge’s **Classic Top 25** link opens the matching publisher review from a tasting or winner reveal, and the year’s rankings from the room, gallery, films or calendar.

The 2026 rankings link uses the latest release date and total published count, for example `?release=2026-12-15&published=6`. This gives each published group a fresh link even if the classic site cached the previous rankings under today's date. The importer sets `classicRelease` from verified reviews and updates the two fallback links in `index.html`. Include that file when committing a local release. Individual review links and the 2025 archive keep their original URLs.

### Importing reviews

The legacy editorial site is the source of record. Install the import dependencies with `python -m pip install -r tools/import-requirements.txt`. Run `python tools/import_top25.py` to sync 2026, or append `--check` to validate the pages and photographs without writing an edition. For a rehearsal against all 25 published 2025 pages, use `python tools/import_top25.py --year 2025 --check --output /tmp/top25-rehearsal`.

The importer starts at the published year index, follows its review links, verifies the edition and ranking and applies the New York calendar in `editions/2026/calendar.json`. It stores the complete editorial paragraphs and credit, score, price and currency as published, blend and size, source URLs, photographs and the publisher’s Top 10 player when present. A later run picks up corrections and late videos. A missing page or an unreadable image retains the last good review. Images are content-addressed and the manifest is replaced after its files are ready. A review can open independently of other cigars in its cabinet.

The **Sync public Top 25** workflow is scheduled every 20 minutes from 7:11 a.m. through 3:51 p.m. Eastern, December 14–18, with a 6:17 p.m. follow-up and 10:17 a.m. weekend catch-ups. It also supports manual dispatch. If the public index lacks any eligible rank, the importer checks a separate cache entry for the same public page and uses the more complete listing. On a partial failure it commits verified entries and flags the run. The Vercel paths under `/published/` mirror the public files on main, so routine editorial changes reach the beta even if a bot commit skips a build. During a mirror outage the page can use its deployed snapshot.

### Neptune Cigars

Neptune Cigars is the 2026 presenting sponsor. The lounge entrance, humidor wall, gallery, release calendar, Top 10 screening room and review details use its official light or dark logo. The 2025 archive and its downloadable edition carry no Neptune attribution or store links.

The legacy 2026 landing page and review template should display “Presented by Neptune Cigars.” Add an optional Neptune product URL field to each legacy review. After the cigar is public, confirm the exact cigar and size with Neptune. Render its “Buy now at Neptune Cigars” button beside the specifications only when a confirmed URL is present. Use a direct HTTPS Neptune `/cigars/` product page and mark the anchor `data-retailer="neptune"` and `rel="sponsored noopener"`. The marked anchor belongs in the review column with the headline and specifications. The importer also recognizes the full button label there.

The next successful import copies the URL with the review. When the classic button omits `src`, the importer keeps the confirmed tracking code from `partners/neptune.json` only if the review slug, protocol, host and product path match. New source codes, product changes and withdrawals on the classic site take precedence. Missing, conflicting or invalid purchase links leave the 2026 sponsor credit visible and the review readable. The generic sponsor logo links to Neptune’s homepage.

Before a review has used the legacy button, Digital can provide a confirmed fallback in **Actions → Sync public Top 25 → Run workflow**. The same form removes a fallback. From a checkout, run the command below and commit `partners/neptune.json`. Use `--remove` to clear it. Once a legacy review supplies a button, manage that review’s product URL in the legacy CMS.

```sh
python tools/neptune_link.py --year 2026 --rank 10 --url "$CONFIRMED_NEPTUNE_PRODUCT_URL"
```

### Flex inventory

The 2026 Lounge uses the Classic Top 25 inventory on Google Ad Manager network **4054**. The paths, responsive sizes, position, tile and `rb=y` match the public 2026 index and review templates. Each position has one responsive slot. The cabinets and the review film player stay clear of display ads.

| Page | Ad unit beneath /4054/ | Position and tile | Beta placement |
| --- | --- | --- | --- |
| Lounge | CigarAficionado.Top25.NEW/Top25.Homepage.New | billboard_1 / 1 | Top of the screen, above the logo and navigation. Scrolls away on entry. |
| Rankings | Same as above | billboard_1 / 1 | After gallery tools |
| Rankings | Same as above | leaderboard_3 / 4 | After the rankings |
| Review | CigarAficionado.Top25.New | billboard_1 / 1 | Between review sections |
| Review | Same as above | sidebox_1 / 8 | Desktop tasting-note rail |
| Review | Same as above | sidebox_3 / 10 | Below cigar details |

Display requests only run on the 2026 edition at `https://lounge.cigaraficionado.com`. The publisher’s consent gate handles Cookiebot, limited ads and GPC. Only sizes that fit are requested. Slots load near the viewport and are destroyed on navigation. Empty responses collapse. A successful request can still return no creative. Use Ad Manager delivery diagnostics for network 4054 to check line items, hostname targeting and eligible sizes.

Classic flex creatives start with a one-pixel frame and measure the parent to set their height. Keep the live wrapper full width. The publisher’s 450, 1200 and 1320 px flexible formats can scale down to the space available. Other sizes must fit at their fixed dimensions. Run `node --test tools/test_flex_ads.mjs` with Playwright to check the initial measurement without contacting the ad server.

Use `/?ads=preview`, `/?ads=preview#gallery` and `/?ads=preview#review/7` for placement proofs. They show the largest eligible size without requesting display ads. The 2025 archive and deployment previews do not request this inventory.

Use `https://lounge.cigaraficionado.com/?adcheck=1` to check the actual homepage request in the current browser. The dismissible status shows the Google script selected by the consent gate, the banner response and any rendered dimensions. An empty render alone can also follow a failed fetch, so the check only reports a confirmed empty response after a matching `slotResponseReceived` event. It does not read consent cookies, refresh ads or transmit a report.
