// Only the production host is registered in the publisher's Cookiebot groups.
const productionHost = "lounge.cigaraficionado.com";
const billboardPath = "/4054/CigarAficionado.Top25.NEW/Top25.Homepage.New";
const billboardSizes = [
  [1024, [[1320,330], [1200,150], [970,250], [728,90]]],
  [748, [[1200,150], [728,90], [600,75]]],
  [300, [[450,450], [450,75], [300,50], [300,40], [10,10], [1,1]]]
];
let serial = 0, initialized = false;
function preview() {
  return new URLSearchParams(location.search).get("ads") === "preview";
}
function liveDelivery() {
  return document.documentElement.dataset.edition === "2026" &&
    location.protocol === "https:" && location.hostname === productionHost;
}
// Classic's flex templates use a nominal maximum size in Ad Manager. Their
// iframe starts at 1×1 and sizes itself to the width of the publisher's slot.
// Keep responsive creatives legible on the fixed-height opening screen.
// Below these widths use a shorter format from the same Classic slot.
const landingMinimums = { "1320x330": 970, "1200x150": 600, "450x450": 250, "450x75": 300 };
function displaySize([width, height], available) {
  if (available >= width) return [width, height];
  return [available, Math.ceil(height * available / width)];
}
function sizesFor(intro, container) {
  const group = billboardSizes.find(([screen]) => innerWidth >= screen);
  const width = Math.min(1320, container.clientWidth - 20);
  if (width <= 0 || !group) return [];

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
// The opening Lounge is the only view with display inventory.
export function mountBillboard(stage) {
  const proof = preview();
  if (!proof && !liveDelivery()) return;
  const intro = stage.querySelector(":scope > .intro");
  const mast = stage.querySelector(":scope > .mast");
  if (!intro || !mast || stage.querySelector(":scope > .flex-ad")) return;
  mast.insertAdjacentHTML("beforebegin", `<aside class="flex-ad" data-ad-page="index" data-ad-pos="billboard_1" aria-label="Advertisement">
    <small>Advertisement</small><div class="ad-target" data-dfp="${billboardPath.slice(6)}" data-pos="billboard_1" data-tile="1" data-rb="y"></div>
  </aside>`);
  const container = mast.previousElementSibling;
  const target = container.querySelector(".ad-target");
  const lifetime = new AbortController();
  let clearSlot = null;
  function render() {
    const sizes = sizesFor(intro, container);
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
    if (target.id) return;
    startDelivery();
    target.id = "top25-flex-" + (++serial);
    window.googletag.cmd.push(() => {
      if (lifetime.signal.aborted || !target.isConnected) return;
      const gt = window.googletag;
      const currentSizes = sizesFor(intro, container);
      if (!currentSizes.some(([w]) => w >= 100)) { target.removeAttribute("id"); return; }
      const slot = gt.defineSlot(billboardPath, currentSizes, target.id);
      if (!slot) return;
      const { pos, tile, rb } = target.dataset;
      slot.addService(gt.pubads()).setConfig({ targeting: { pos, tile, rb }, collapseDiv: "ON_NO_FILL" });
      const rendered = (event) => {
        if (lifetime.signal.aborted || event.slot !== slot) return;
        container.dataset.delivery = event.isEmpty ? "empty" : "filled";
        container.hidden = event.isEmpty;
        container.classList.toggle("filled", !event.isEmpty);
        if (!event.isEmpty && Array.isArray(event.size)) {
          const [width, height] = event.size;
          if (width >= 100) {
            container.dataset.format = event.size.join("x");
            sizesFor(intro, container);
          }
          // Retire a creative that stops fitting after rotation. Never crop it or refresh on a timer.
          const checkFit = () => {
            if (!clearSlot || sizesFor(intro, container).some(([w, h]) => width === w && height === h)) return;
            clearSlot();
            container.dataset.delivery = "resized";
            container.hidden = true;
            container.classList.remove("filled");
            window.removeEventListener("resize", checkFit);
          };
          window.addEventListener("resize", checkFit, { signal: lifetime.signal });
        }
      };
      clearSlot = () => {
        gt.pubads().removeEventListener("slotRenderEnded", rendered);
        gt.destroySlots([slot]);
        clearSlot = null;
      };
      gt.pubads().addEventListener("slotRenderEnded", rendered);
      if (new URLSearchParams(location.search).get("adcheck") === "1") {
        watchBanner(gt.pubads(), slot, container, lifetime.signal);
      }
      gt.display(target.id);
    });
  }
  // The width of the slot alone does not detect a shorter window, a toolbar
  // change or a web font changing the number of lines in the welcome.
  const landing = new ResizeObserver(() => {
    if (lifetime.signal.aborted) return;
    if (!container.hidden) {
      if (proof || !target.id) render();
      else sizesFor(intro, container);
    }
    // Use the measured height, including the label, for responsive flex ads.
    if (container.classList.contains("filled")) stage.style.setProperty("--billboard-height", container.offsetHeight + "px");
    else stage.style.removeProperty("--billboard-height");
  });
  landing.observe(intro);
  landing.observe(intro.querySelector(".welcome"));
  landing.observe(container);
  return () => {
    lifetime.abort();
    landing.disconnect();
    clearSlot?.();
    container.remove();
    stage.style.removeProperty("--billboard-height");
    stage.style.removeProperty("--billboard-progress");
  };
}
