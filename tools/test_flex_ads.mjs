// Run with node --test tools/test_flex_ads.mjs. No requests leave the browser.
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

async function testPage(t) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.route("**/*", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") return route.fulfill({ contentType: "text/html", body:
      '<!doctype html><html data-edition="2026"><link rel="stylesheet" href="/lounge.css"><link rel="stylesheet" href="/edition.css"><body></body></html>' });
    if (["/lounge.css", "/edition.css", "/flex-ads.js", "/banner-check.js"].includes(path)) {
      return route.fulfill({ path: fileURLToPath(new URL("../passage" + path, import.meta.url)) });
    }
    return route.fulfill({ status: 204 });
  });
  return page;
}

test("Classic flex ads have a measurable wrapper before the 1px frame expands", { timeout: 15000 }, async t => {
  const page = await testPage(t);
  await page.goto("https://lounge.cigaraficionado.com/");
  for (const [viewport, width, height, roomHeight, expected] of [
    [1440, 1320, 330, 850, 1320],
    [1280, 1200, 150, 180, 1024],
    [390, 450, 450, 332, 280],
    [390, 450, 75, 332, 370],
    [390, 450, 75, 180, 370]
  ]) {
    await page.setViewportSize({ width: viewport, height: 900 });
    const result = await page.evaluate(async ({ width, height, roomHeight }) => {
      const { mountBillboard } = await import("/flex-ads.js");
      document.body.innerHTML = '<div class="stage" style="position:relative"><header class="mast"></header><div class="intro" style="height:100%"><div class="welcome" style="position:absolute"></div></div></div>';
      const host = document.body.firstChild;
      host.style.width = innerWidth + "px";
      host.style.height = roomHeight + "px";
      const requested = new Promise(resolve => {
        const slot = { addService() { return this; }, setConfig() {} };
        let sizes, rendered;
        window.googletag = {
          cmd: { push: fn => fn() }, enableServices() {}, destroySlots() {},
          pubads: () => ({ addEventListener: (_, fn) => { rendered = fn; }, removeEventListener() {} }),
          defineSlot: (_, list) => { sizes = list; return slot; },
          display(id) {
            rendered({ slot, size: [width, height], isEmpty: false });
            const target = document.getElementById(id);
            target.innerHTML = '<div><iframe width="1" height="1" style="border:0"></iframe></div>';
            resolve([sizes, target.firstChild.clientWidth]);
          }
        };
      });
      const dispose = mountBillboard(host);
      const response = await requested;
      dispose();
      return response;
    }, { width, height, roomHeight });
    assert.ok(result[0].some(([w, h]) => w === width && h === height));
    assert.equal(result[1], expected);
  }
});

const site = "https://lounge.cigaraficionado.com";
async function loungePage(t) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await page.route("**/*", route => {
    const { origin, pathname } = new URL(route.request().url());
    if (origin !== site || pathname.startsWith("/published/")) return route.abort();
    const file = fileURLToPath(new URL(".." + (pathname === "/" ? "/index.html" : pathname), import.meta.url));
    return existsSync(file) ? route.fulfill({ path: file }) : route.abort();
  });
  return page;
}

test("Lounge puts one Classic billboard above the whole masthead and clears it on entry", { timeout: 20000 }, async t => {
  const page = await loungePage(t);
  await page.goto(site + "/?ads=preview");
  await page.evaluate(() => document.fonts.ready);
  const unit = page.locator("#stage > .flex-ad .ad-target");
  await unit.waitFor({ state: "visible", timeout: 5000 });
  assert.equal(await unit.count(), 1);
  assert.deepEqual(await unit.evaluate(el => ({ ...el.dataset })), {
    dfp: "CigarAficionado.Top25.NEW/Top25.Homepage.New", pos: "billboard_1", tile: "1", rb: "y"
  });
  for (const [width, height] of [[1440, 900], [1280, 650], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    const layout = await unit.evaluate(el => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect();
      const ad = el.getBoundingClientRect();
      const strip = el.closest(".flex-ad").getBoundingClientRect();
      return strip.top === 0 && ad.width > 0 && ad.height > 0 && ad.left >= 0 && ad.right <= innerWidth &&
        ad.bottom < strip.bottom && strip.bottom <= rect(".mast").top + 1 &&
        [".mast .brand", "#viewSwitch", ".week-link"].every(selector => rect(selector).top >= strip.bottom - 1) &&
        rect(".mast").bottom <= rect(".welcome").top + 1 &&
        rect(".welcome").bottom <= rect(".console").top;
    });
    assert.ok(layout, `${width} × ${height}`);
  }
  await page.locator("#next").click();
  await unit.waitFor({ state: "detached", timeout: 3000 });
  assert.equal(await page.locator(".mast").evaluate(el => el.getBoundingClientRect().top), 0);
  await page.locator("#roomNav").click();
  await unit.waitFor({ state: "visible", timeout: 3000 });
  assert.equal(await unit.count(), 1);
});

test("deep links and in-Lounge views never create display inventory", { timeout: 20000 }, async t => {
  const page = await loungePage(t);
  page.setDefaultTimeout(4000);
  const slots = page.locator("[data-ad-pos], .ad-target");
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    // A hash change alone keeps the previous homepage's script and command queue.
    await page.goto("about:blank");
    await page.setViewportSize({ width, height });
    await page.goto(site + "/#reveal/1");
    for (const [route, selector] of [
      ["reveal/1", ".winner-feature .tasting-margin"],
      ["review/1", ".review-hero .review-photo"],
      ["review/7", '.review-photo[data-rank="7"]'],
      ["gallery", ".gallery-page"],
      ["shop", ".shop"],
      ["films", ".cinema-head"],
      ["process", "#panel .process-page"],
      ["week", ".release-page"]
    ]) {
      await page.evaluate(route => { location.hash = route; }, route);
      await page.locator(selector).waitFor({ state: "attached" });
      await page.evaluate(() => {
        const panel = document.getElementById("panel");
        panel.scrollTop = panel.scrollHeight;
      });
      assert.equal(await slots.count(), 0, route);
      assert.equal(await page.locator('script[src$="/ad-consent-gate.js"]').count(), 0, route);
    }
    await page.evaluate(() => { location.hash = "lounge"; });
    await page.locator(".ad-target[id]").waitFor({ state: "attached" });
    await page.locator('#viewSwitch a[href="#gallery"]').click();
    await page.locator(".gallery-page").waitFor();
    // The consent gate can finish after navigation. Flush its pending GPT commands.
    const requests = await page.evaluate(() => {
      let count = 0;
      const commands = window.googletag.cmd;
      window.googletag = { enableServices() {}, defineSlot() { count++; } };
      for (const cmd of commands) cmd();
      return count;
    });
    assert.equal(requests, 0);
    assert.equal(await slots.count(), 0);
  }
});

test("ad check separates a failed fetch from confirmed no-fill for the current slot", { timeout: 15000 }, async t => {
  const page = await testPage(t);
  for (const [received, host, expected] of [
    [false, "pagead2.googlesyndication.com", "Limited ads · No response confirmed after 3 attempts."],
    [true, "securepubads.g.doubleclick.net", "Standard ads · Google responded without a banner."]
  ]) {
    await page.goto("https://lounge.cigaraficionado.com/?adcheck=1");
    await page.evaluate(async ({ received, host }) => {
      const { mountBillboard } = await import("/flex-ads.js");
      document.body.innerHTML = '<main class="stage"><header class="mast"></header><div id="intro" class="intro" style="height:850px"><div class="welcome" style="height:300px"></div></div></main><dialog id="panel"></dialog>';
      const stage = document.querySelector(".stage");
      const tag = document.createElement("script");
      tag.type = "text/plain";
      tag.src = "https://" + host + "/tag/js/gpt.js";
      document.head.append(tag);
      const listeners = new Map();
      const service = {
        addEventListener: (key, fn) => listeners.set(key, fn),
        removeEventListener: (key, fn) => { if (listeners.get(key) === fn) listeners.delete(key); }
      };
      const slot = { addService() { return this; }, setConfig() {} };
      window.googletag = {
        cmd: { push: fn => fn() }, enableServices() {}, destroySlots() {},
        pubads: () => service, defineSlot: () => slot,
        display() {
          const request = listeners.get("slotRequested");
          const respond = listeners.get("slotResponseReceived");
          request({ slot });
          if (received) respond({ slot });
          else {
            request({ slot });
            request({ slot });
            respond({ slot: {} }); // A different ad on the same page.
          }
          listeners.get("slotRenderEnded")({ slot, isEmpty: true });
        }
      };
      await import("/banner-check.js");
      const dispose = mountBillboard(stage);
      window.endCheck = () => { dispose(); return listeners.size; };
    }, { received, host });
    await page.waitForFunction(() => document.querySelector(".flex-ad").dataset.delivery === "empty", null, { timeout: 3000 });
    await page.waitForFunction(() => document.querySelector(".banner-check span").innerText.includes(" · ") &&
      /confirmed|responded/.test(document.querySelector(".banner-check span").innerText), null, { timeout: 3000 });
    assert.equal(await page.locator(".banner-check span").innerText(), expected);
    assert.equal(await page.locator(".mast").evaluate(el => el.getBoundingClientRect().top), 0);
    assert.equal(await page.evaluate(() => window.endCheck()), 0);
  }
});
