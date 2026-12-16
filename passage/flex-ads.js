// Only the production host is registered in the publisher's Cookiebot groups.
const productionHost = "lounge.cigaraficionado.com";
const paths = {
  index: "/4054/CigarAficionado.Top25.NEW/Top25.Homepage.New",
  review: "/4054/CigarAficionado.Top25.New"
};
const leaderboard = [
  [723, [[1200,150], [728,90], [600,75]]], [320, [[450,75], [300,50], [300,40]]]
];
const positions = {
  billboard_1: { tile: "1", sizes: [
    [1024, [[1320,330], [1200,150], [970,250], [728,90]]],
    [748, [[1200,150], [728,90], [600,75]]], [300, [[450,450], [450,75], [300,50], [300,40], [10,10], [1,1]]]
  ] },
  leaderboard_3: { tile: "4", sizes: leaderboard },
  sidebox_1: { tile: "8", sizes: [[992, [[450,900], [300,600], [160,600], [120,600], [1,2]]]] },
  sidebox_3: { tile: "10", sizes: [[300, [[450,450], [300,250], [10,10], [1,1]]]] }
};
let serial = 0, initialized = false;
function preview() {
  return new URLSearchParams(location.search).get("ads") === "preview";
}
function liveDelivery() {
  return document.documentElement.dataset.edition === "2026" &&
    location.protocol === "https:" && location.hostname === productionHost;
}
export function adSlot(section, position) {
  if (!preview() && !liveDelivery()) return "";
  return `<aside class="flex-ad" data-ad-page="${section}" data-ad-pos="${position}" aria-label="Advertisement"><small>Advertisement</small><div class="ad-target" data-dfp="${paths[section].slice(6)}" data-pos="${position}" data-tile="${positions[position].tile}" data-rb="y"></div></aside>`;
}
// Classic's flex templates use a nominal maximum size in Ad Manager. Their
// iframe starts at 1×1 and sizes itself to the width of the publisher's slot.
const flexible = new Set(["1320x330", "1200x150", "450x75", "450x450", "450x900"]);
// Keep responsive creatives legible on the fixed-height opening screen.
// Below these widths use a shorter format from the same Classic slot.
const landingMinimums = { "1320x330": 970, "1200x150": 600, "450x450": 250, "450x75": 300 };
function displaySize([width, height], available) {
  if (available >= width) return [width, height];
  if (!flexible.has(width + "x" + height)) return null;
  return [available, Math.ceil(height * available / width)];
}
function sizesFor(position, container) {
  const group = position.sizes.find(([screen]) => innerWidth >= screen);
  const intro = container.closest(".stage")?.querySelector(".intro");
  const width = intro ? Math.min(1320, container.clientWidth - 20) : container.clientWidth;
  if (width <= 0 || !group) return [];
  if (!intro) return group[1].filter(size => displaySize(size, width));

  // Measure each option independently. A height-constrained square shouldn't
  // disqualify a wider, shallower creative that can use the entire row.
  const height = intro.clientHeight - intro.querySelector(".welcome").offsetHeight - 52;
  const fitWidth = ([w, h]) => Math.min(width, Math.floor(height * w / h));
  const sizes = group[1].filter(([w, h]) => {
    const minimum = landingMinimums[w + "x" + h];
    return minimum ? fitWidth([w, h]) >= minimum : w <= width && h <= height;
  });
  const selected = sizes.find(size => size.join("x") === container.dataset.format) || sizes[0];
  if (selected) container.querySelector(".ad-target").style.maxWidth = fitWidth(selected) + "px";
  return sizes;
}
function startDelivery() {
  if (initialized) return;
  initialized = true;
  const gt = window.googletag = window.googletag || { cmd: [] };
  const gate = document.createElement("script");
  gate.src = "https://www.cigaraficionado.com/js/ad-consent-gate.js";
  document.head.append(gate);
  gt.cmd.push(() => window.googletag.enableServices());
}
// An empty render can follow either a real no-fill or a failed fetch.
// Watch only the requested diagnostic slot, before display can fire events.
function watchBanner(service, slot, box, signal) {
  let attempts = 0;
  const requested = event => {
    if (event.slot !== slot) return;
    box.dataset.attempts = String(++attempts);
    delete box.dataset.received;
  };
  const received = event => {
    if (event.slot === slot) box.dataset.received = "yes";
  };
  service.addEventListener("slotRequested", requested);
  service.addEventListener("slotResponseReceived", received);
  signal.addEventListener("abort", () => {
    service.removeEventListener("slotRequested", requested);
    service.removeEventListener("slotResponseReceived", received);
  }, { once: true });
}
export function enableFlexAds(body, scroller) {
  const units = Array.from(body.querySelectorAll("[data-ad-pos]"));
  if (!units.length) return;
  const intro = body.matches(".stage") && body.querySelector(".intro");
  const proof = preview();
  const nodes = new Map();
  let active = true;
  function render(container) {
    const key = container.dataset.adPos;
    const target = container.querySelector(".ad-target");
    const sizes = sizesFor(positions[key], container);
    if (!sizes.some(([w]) => w >= 100)) {
      container.classList.remove("filled");
      target.textContent = "";
      return;
    }
    if (proof) {
      const [w, h] = displaySize(sizes[0], parseInt(target.style.maxWidth, 10) || container.clientWidth);
      target.style.setProperty("--ad-width", w + "px");
      target.style.setProperty("--ad-height", h + "px");
      target.textContent = w + " × " + h + " · Placement preview";
      container.classList.add("ad-proof", "filled");
      return;
    }
    if (!liveDelivery()) return;
    if (target.id) return;
    startDelivery();
    target.id = "top25-flex-" + (++serial);
    window.googletag.cmd.push(() => {
      if (!active || !target.isConnected) return;
      const gt = window.googletag;
      const currentSizes = sizesFor(positions[key], container);
      if (!currentSizes.some(([w]) => w >= 100)) { target.removeAttribute("id"); return; }
      const slot = gt.defineSlot(paths[container.dataset.adPage], currentSizes, target.id);
      if (!slot) return;
      const { pos, tile, rb } = target.dataset;
      slot.addService(gt.pubads()).setConfig({ targeting: { pos, tile, rb }, collapseDiv: "ON_NO_FILL" });
      const rendered = (event) => {
        if (!active || event.slot !== slot) return;
        container.dataset.delivery = event.isEmpty ? "empty" : "filled";
        container.hidden = event.isEmpty;
        container.classList.toggle("filled", !event.isEmpty);
        if (!event.isEmpty && Array.isArray(event.size)) {
          const [width, height] = event.size;
          if (intro && width >= 100) {
            container.dataset.format = event.size.join("x");
            sizesFor(positions[key], container);
          }
          // Retire a creative that stops fitting after rotation. Never crop it or refresh on a timer.
          const checkFit = () => {
            if (!active || !nodes.has(slot)) return;
            if (sizesFor(positions[key], container).some(([w, h]) => width === w && height === h)) return;
            gt.pubads().removeEventListener("slotRenderEnded", rendered);
            gt.destroySlots([slot]);
            nodes.delete(slot);
            container.dataset.delivery = "resized";
            container.hidden = true;
            container.classList.remove("filled");
            window.removeEventListener("resize", checkFit);
          };
          window.addEventListener("resize", checkFit, { signal: lifetime.signal });
        }
      };
      nodes.set(slot, rendered);
      gt.pubads().addEventListener("slotRenderEnded", rendered);
      if (intro && new URLSearchParams(location.search).get("adcheck") === "1") {
        watchBanner(gt.pubads(), slot, container, lifetime.signal);
      }
      gt.display(target.id);
    });
  }
  const lifetime = new AbortController();
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) { observer.unobserve(target); render(target); }
    }
  }, { root: scroller, rootMargin: "200px" });
  // The width of the slot alone does not detect a shorter window, a toolbar
  // change or a web font changing the number of lines in the welcome.
  const landing = intro && new ResizeObserver(() => {
    if (!active) return;
    const container = units[0];
    if (!container.hidden) {
      if (proof || !container.querySelector(".ad-target").id) render(container);
      else sizesFor(positions[container.dataset.adPos], container);
    }
    // Use the measured height, including the label, for responsive flex ads.
    if (container.classList.contains("filled")) body.style.setProperty("--billboard-height", container.offsetHeight + "px");
    else body.style.removeProperty("--billboard-height");
  });
  if (landing) {
    landing.observe(intro);
    landing.observe(intro.querySelector(".welcome"));
    landing.observe(units[0]);
  }
  const resize = proof && new ResizeObserver((entries) => {
    for (const { target } of entries) {
      target.hidden = false;
      render(target);
    }
  });
  for (const unit of units) {
    if (landing) continue;
    if (proof) { render(unit); resize.observe(unit); }
    else observer.observe(unit);
  }
  return () => {
    active = false;
    lifetime.abort();
    if (landing) {
      landing.disconnect();
      body.style.removeProperty("--billboard-height");
    }
    observer.disconnect();
    if (resize) resize.disconnect();
    if (!nodes.size) return;
    const gt = window.googletag;
    for (const handler of nodes.values()) gt.pubads().removeEventListener("slotRenderEnded", handler);
    gt.destroySlots([...nodes.keys()]);
  };
}
