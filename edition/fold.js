// Two copies clipped at the same crease let the front and back halves move independently.
export function liftSheet(sheet) {
  const rect = sheet.getBoundingClientRect();
  const ghost = document.createElement("div");
  ghost.className = "fold-ghost";
  ghost.inert = true;
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, {
    left: rect.left + "px", top: rect.top + "px",
    width: rect.width + "px", height: rect.height + "px",
  });
  const leaves = ["top", "bottom"].map(side => {
    const leaf = document.createElement("div");
    leaf.className = "fold-leaf " + side;
    const copy = sheet.cloneNode(true);
    // cloneNode preserves the layout of a canvas, but its pixels need a separate copy.
    const originals = sheet.querySelectorAll("canvas");
    copy.querySelectorAll("canvas").forEach((canvas,i) => {
      if (originals[i].width && originals[i].height) canvas.getContext("2d").drawImage(originals[i],0,0);
    });
    copy.removeAttribute("id");
    for (const node of copy.querySelectorAll("[id]")) node.removeAttribute("id");
    leaf.append(copy);
    ghost.append(leaf);
    return leaf;
  });
  document.body.append(ghost);
  sheet.style.visibility = "hidden";
  let fraction = 0;
  function pose(value) {
    fraction = value;
    leaves.forEach((leaf, index) => {
      // Both faces keep the same hinge as the reader lifts the folded issue.
      const arch = Math.sin(value * Math.PI);
      const angle = -88 * value + (index ? 47 : -30) * arch;
      const hingeY = -rect.height * .76 * value;
      const hingeZ = rect.height * .18 * arch;
      leaf.style.transform = 'translate3d(0,' + hingeY + 'px,' + hingeZ + 'px) rotateX(' + angle + 'deg)';
      leaf.style.filter = 'brightness(' + (1 - arch * (index ? .13 : .34)) + ')';
      leaf.style.opacity = Math.min(1,(1 - value) * 5);
    });
  }
  function finish(target) {
    const start = fraction;
    const duration = Math.max(130, 680 * Math.abs(target - start));
    const time = performance.now();
    function frame(now) {
      const t = Math.min(1, (now - time) / duration);
      pose(start + (target - start) * (t * t * (3 - 2 * t)));
      if (t < 1) requestAnimationFrame(frame);
      else { ghost.remove(); sheet.style.visibility = ""; }
    }
    requestAnimationFrame(frame);
  }
  return { pose, finish };
}

// Carry the very same printed artwork into the receiving bay before it becomes
// the interactive tasting sheet. Direct links and reduced motion skip this handoff.
export function carryProof(source, from, to) {
  if (!to.width || !from.width || typeof Element.prototype.animate !== "function") return;
  const print = document.createElement("canvas");
  print.width = source.width;
  print.height = Math.round(source.width * to.height / to.width);
  print.getContext("2d").drawImage(source,0,0);
  print.className = "travelling-proof";
  print.setAttribute("aria-hidden","true");
  print.style.left = to.left + "px";
  print.style.top = to.top + "px";
  print.style.width = to.width + "px";
  print.style.height = to.height + "px";
  document.body.append(print);
  const x = from.left + from.width*.52 - to.left - to.width/2;
  const y = from.top + from.height*.58 - to.top - to.height/2;
  const scale = Math.min(1.3,from.width*.78/to.width);
  const start = 'translate(' + x + 'px,' + y + 'px) perspective(850px) rotateX(49deg) rotateZ(6deg) scale(' + scale + ')';
  const travel = print.animate([
    { transform:start, opacity:0, offset:0 },
    { transform:start, opacity:.96, offset:.13 },
    { transform:'none', opacity:1, offset:.79 },
    { transform:'none', opacity:0, offset:1 },
  ],{ duration:740,easing:"cubic-bezier(.23,.68,.22,1)",fill:"forwards" });
  travel.finished.then(() => print.remove(),() => print.remove());
}
