// Opt-in, local display check. Observe the normal request without making
// another one, modifying consent, or sending any diagnostic data.
const intro = document.getElementById("intro");
const output = document.createElement("aside");
output.className = "banner-check";
output.innerHTML = '<strong>Ad check</strong><span role="status"></span><button type="button" aria-label="Close ad check">×</button>';
document.body.append(output);
const status = output.querySelector("span");
const start = performance.now();

function result() {
  const box = intro.querySelector('[data-ad-pos="leaderboard_2"]');
  const waiting = performance.now() - start < 9000;
  if (!box) return waiting ? "Loading the Lounge…" : "Banner placement did not load.";
  if (box.classList.contains("ad-proof")) return "Layout preview only.";
  if (box.dataset.delivery === "empty") return "Google returned no banner for this visit.";
  if (box.dataset.delivery === "resized") return "Banner no longer fits after resizing.";
  if (!box.clientWidth || getComputedStyle(box).visibility === "hidden") return "Banner area hidden in this browser.";
  const target = box.querySelector(".ad-target");
  if (!target.id) return waiting ? "Checking space…" : "Too little space for a banner.";
  if (box.dataset.delivery !== "filled") {
    if (waiting) return "Waiting for Google Ad Manager…";
    return window.googletag?.apiReady ? "No response yet from Google." : "Google’s ad script has not loaded.";
  }
  const frame = target.querySelector("iframe");
  if (!frame || frame.clientHeight < 10 || !frame.clientWidth || getComputedStyle(frame).visibility === "hidden") {
    return waiting ? "Loading the banner…" : "Google returned an ad but the frame is hidden.";
  }
  return `Banner frame above the navigation · ${frame.clientWidth} × ${frame.clientHeight}`;
}

function check() {
  output.hidden = intro.inert || document.hidden || document.getElementById("panel").open;
  if (output.hidden) return;
  const message = result();
  if (status.textContent !== message) status.textContent = message;
}
check();
const timer = setInterval(check, 500);
output.querySelector("button").onclick = () => {
  clearInterval(timer);
  output.remove();
};
