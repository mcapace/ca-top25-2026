import { mediaURL } from "./media.js";

// Each inset isolates a mark in the publisher's original square illustration.
const steps = [
  {
    title: "The shortlist",
    text: "We review the highest-scoring cigars from the past year and assemble a new tasting of only these cigars.",
    marks: [
      ["28% 22% 60%", "translateX(-17%)"],
      ["42% 8% 42%", "translateX(15%)"],
      ["60% 22% 27%", "translateX(-12%)"]
    ]
  },
  {
    title: "Blind tasting",
    text: "Repurchase, re-band and then re-smoke the cigars blind—tasters don’t know the identity of the cigar.",
    marks: [
      ["45% 12% 40% 7%", "translateX(-15%)"],
      ["33% 3% 44% 88%", "translate(-2%, 11%)"]
    ]
  },
  {
    title: "Head to head",
    text: "The top-scoring cigars are then smoked against each other through multiple rounds.",
    marks: [["14% 20% 18%", "rotate(-15deg) scale(.85)"]]
  },
  {
    title: "The final 25",
    text: "A new list of 25 cigars is assembled.",
    marks: [
      ["19% 62% 18% 22%", "translateY(14%)"],
      ["19% 21% 18% 62%", "translateY(14%)"],
      ["8% 39% 9% 40%", "translateY(22%)"]
    ]
  }
];

export function top25Process() {
  const items = steps.map(({ title, text, marks }, index) => {
    const number = index + 1;
    const layers = marks.map(([inset, from], beat) =>
      `<i style="clip-path:inset(${inset});--mark-from:${from};--mark-delay:${beat * 95}ms"></i>`
    ).join("");
    return `<li><span class="process-seal" aria-hidden="true"><span class="process-print">
      <img src="${mediaURL("assets/process/step" + number + ".png")}" width="438" height="438" alt="">
      <span class="process-marks">${layers}</span></span></span>
      <div><h3><span aria-hidden="true">${number}.</span> ${title}</h3><p>${text}</p></div></li>`;
  });
  return `<section class="process-page"><header class="process-header">
    <div class="process-backdrop" aria-hidden="true"><img src="${mediaURL("passage/wall.webp")}" width="1900" height="792" alt=""></div>
    <h2 id="panelTitle" class="panel-title">The <span>Top 25</span> Process</h2></header>
    <div class="process-body"><ol class="process-steps" role="list">${items.join("")}</ol>
    <a class="text-link" href="#gallery">Explore the rankings <i class="ui-arrow" aria-hidden="true"></i></a></div></section>`;
}

export function enableProcess(panel, reducedMotion) {
  if (!window.IntersectionObserver || navigator.connection?.saveData) return;
  const mask = "linear-gradient(black, transparent)";
  if (!CSS.supports("mask-image", mask) && !CSS.supports("-webkit-mask-image", mask)) return;
  const page = panel.querySelector(".process-page");
  const observer = new IntersectionObserver(entries => {
    let delay = 0;
    for (const entry of entries) {
      if (entry.intersectionRatio < .25) continue;
      const step = entry.target;
      observer.unobserve(step);
      const image = step.querySelector("img");
      const start = () => {
        if (!page.isConnected || !page.classList.contains("process-motion")) return;
        step.style.setProperty("--process-ink", `url("${image.currentSrc || image.src}")`);
        step.classList.add("arriving");
      };
      step.style.setProperty("--step-delay", delay + "ms");
      delay += 150;
      if (image.complete && image.naturalWidth) start();
      else image.addEventListener("load", start, { once: true });
    }
  }, { root: panel, threshold: .25, rootMargin: "0px 0px -4% 0px" });

  function syncMotion() {
    observer.disconnect();
    page.classList.toggle("process-motion", !reducedMotion.matches);
    for (const step of page.querySelectorAll(".process-steps li")) {
      step.classList.remove("arriving");
      if (!reducedMotion.matches) observer.observe(step);
    }
  }
  function settle(event) {
    if (event.animationName === "process-ink" && event.target.matches(".process-marks i:last-child"))
      event.target.closest("li").classList.remove("arriving");
  }
  page.addEventListener("animationend", settle);
  reducedMotion.addEventListener("change", syncMotion);
  syncMotion();
  return () => {
    observer.disconnect();
    page.classList.remove("process-motion");
    page.removeEventListener("animationend", settle);
    reducedMotion.removeEventListener("change", syncMotion);
  };
}
