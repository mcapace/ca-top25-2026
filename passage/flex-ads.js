// Ad Ops can enable the publisher's existing gate once the beta origin is in its CMP domain group.
const delivery = { enabled: false, cookiebotGroup: "" };
const paths = {
  index: "/4054/CigarAficionado.Top25.NEW/Top25.Homepage.New",
  review: "/4054/CigarAficionado.Top25.New"
};
const positions = {
  billboard_1: { tile: "1", sizes: [
    [1024, [[1320,330], [1200,150], [970,250], [728,90]]],
    [748, [[1200,150], [728,90], [600,75]]], [300, [[450,450], [450,75], [300,50], [300,40], [10,10], [1,1]]]
  ] },
  leaderboard_3: { tile: "4", sizes: [
    [723, [[1200,150], [728,90], [600,75]]], [320, [[450,75], [300,50], [300,40]]]
  ] },
  sidebox_1: { tile: "8", sizes: [[1000, [[450,900], [300,600], [160,600], [120,600], [1,2]]]] },
  sidebox_3: { tile: "10", sizes: [[300, [[450,450], [300,250], [10,10], [1,1]]]] }
};
let serial = 0, initialized = false;
function preview() {
  return new URLSearchParams(location.search).get("ads") === "preview";
}
function liveDelivery() {
  return document.documentElement.dataset.edition === "2026" && delivery.enabled && delivery.cookiebotGroup;
}
export function adSlot(section, position) {
  if (!preview() && !liveDelivery()) return "";
  return `<aside class="flex-ad" data-ad-page="${section}" data-ad-pos="${position}" aria-label="Advertisement"><small>Advertisement</small><div class="ad-target"></div></aside>`;
}
function sizesFor(position, width) {
  const group = position.sizes.find(([screen]) => innerWidth >= screen);
  return (group?.[1] || []).filter(([w]) => w <= width);
}
function startDelivery() {
  if (initialized) return;
  initialized = true;
  const gt = window.googletag = window.googletag || { cmd: [] };
  const cmp = document.createElement("script");
  cmp.src = "https://consent.cookiebot.com/uc.js";
  cmp.id = "Cookiebot";
  cmp.dataset.cbid = delivery.cookiebotGroup;
  document.head.append(cmp);
  const gate = document.createElement("script");
  gate.src = "https://www.cigaraficionado.com/js/ad-consent-gate.js";
  document.head.append(gate);
  gt.cmd.push(() => gt.enableServices());
}
export function enableFlexAds(body, scroller) {
  const units = Array.from(body.querySelectorAll("[data-ad-pos]"));
  if (!units.length) return;
  const proof = preview();
  const nodes = new Map();
  let active = true;
  function render(container) {
    const key = container.dataset.adPos;
    const target = container.querySelector(".ad-target");
    const sizes = sizesFor(positions[key], container.clientWidth);
    if (!sizes.some(([w]) => w >= 100)) { container.classList.remove("filled"); target.textContent = ""; return; }
    if (proof) {
      const [w, h] = sizes[0];
      target.style.setProperty("--ad-width", w + "px");
      target.style.setProperty("--ad-height", h + "px");
      target.textContent = w + " × " + h + " · Placement preview";
      container.classList.add("ad-proof", "filled");
      return;
    }
    if (!liveDelivery()) return;
    startDelivery();
    target.id = "top25-flex-" + (++serial);
    const gt = window.googletag;
    gt.cmd.push(() => {
      if (!active || !target.isConnected) return;
      const slot = gt.defineSlot(paths[container.dataset.adPage], sizes, target.id);
      if (!slot) return;
      slot.addService(gt.pubads()).setTargeting("pos", key).setTargeting("tile", positions[key].tile).setTargeting("rb", "y");
      const rendered = (event) => {
        if (event.slot !== slot) return;
        container.hidden = event.isEmpty;
        container.classList.toggle("filled", !event.isEmpty);
      };
      nodes.set(slot, rendered);
      gt.pubads().addEventListener("slotRenderEnded", rendered);
      gt.display(target.id);
    });
  }
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) { observer.unobserve(target); render(target); }
    }
  }, { root: scroller, rootMargin: "200px" });
  // Preview adapts immediately to a resized window without requesting an ad.
  const resize = proof && new ResizeObserver((entries) => {
    for (const { target } of entries) {
      target.hidden = false;
      render(target);
    }
  });
  for (const unit of units) {
    if (proof) { render(unit); resize.observe(unit); }
    else observer.observe(unit);
  }
  return () => {
    active = false;
    observer.disconnect();
    if (resize) resize.disconnect();
    if (!nodes.size) return;
    const gt = window.googletag;
    for (const handler of nodes.values()) gt.pubads().removeEventListener("slotRenderEnded", handler);
    gt.destroySlots([...nodes.keys()]);
  };
}
