// One sheet supplies both the accessible flat proof and the moving web of the press.
const width = 960;
const height = 1120;
const paper = "#f5f1e5";
const ink = "#20221f";
const red = "#903324";
const logoUrl = new URL("../assets/ca-logo.png", import.meta.url).href;
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const proofs = new Map();

async function photograph(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

const logo = photograph(logoUrl);

function lines(ctx, text, maxWidth) {
  const result = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? line + " " + word : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      result.push(line);
      line = word;
    } else line = next;
  }
  if (line) result.push(line);
  return result;
}

function makeProof(model) {
  const key = model.date + "/" + (model.cigar?.rank || "sealed") + "/" + model.named;
  if (proofs.has(key)) return proofs.get(key);
  const result = paintPaper(model);
  proofs.set(key, result);
  if (proofs.size > 4) proofs.delete(proofs.keys().next().value);
  return result;
}

async function paintPaper(model) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const [mast, profile, band] = await Promise.all([
    logo, model.profile ? photograph(model.profile) : null, model.band ? photograph(model.band) : null,
    document.fonts.ready,
  ]);
  const left = 38, right = width - left;
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  ctx.filter = "brightness(0)";
  ctx.drawImage(mast, left, 29, 438, 88);
  ctx.filter = "none";
  ctx.textAlign = "right";
  ctx.fillStyle = red;
  ctx.font = "italic 46px Newsreader, Georgia, serif";
  ctx.fillText("The Top 25",right,78);
  ctx.fillStyle = ink;
  ctx.font = "bold 17px monospace";
  ctx.fillText("CIGARS OF 2026",right,108);
  ctx.textAlign = "left";
  ctx.fillRect(left,132,right-left,4);
  ctx.fillRect(left,139,right-left,1);
  ctx.fillText(model.date.toUpperCase(),left,168);
  ctx.textAlign = "right";
  ctx.fillText(model.cigar ? "2025 ARCHIVE PHOTOGRAPH" : "RELEASE WEEK",right,168);
  ctx.textAlign = "left";

  // Anonymous proofs show the wrapper. Opening the tasting replaces it with the band.
  const photoTop = 193, photoHeight = 415;
  ctx.fillStyle = model.color;
  ctx.fillRect(left,photoTop,560,photoHeight);
  ctx.save();
  ctx.beginPath();
  ctx.rect(left,photoTop,560,photoHeight);
  ctx.clip();
  ctx.fillStyle = model.ink;
  ctx.textAlign = "center";
  ctx.font = "500 360px Newsreader, Georgia, serif";
  ctx.fillText(String(model.cigar?.rank || 25),left+270,photoTop+338);
  if (profile) {
    ctx.translate(left+280,photoTop+213);
    ctx.rotate(-.24);
    ctx.shadowColor = "#24100654";
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 8;
    ctx.drawImage(profile,-270,-70,540,140);
    if (!model.named) {
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      const wrap = ctx.createLinearGradient(0,-56,0,56);
      wrap.addColorStop(0,"#bdb6a5"); wrap.addColorStop(.27,"#fffbed");
      wrap.addColorStop(.68,"#ede7d6"); wrap.addColorStop(1,"#aba798");
      ctx.fillStyle = wrap;
      const [left,span] = model.cigar.bandPosition || [.42,.47];
      const start = -270+540*left, size = 540*span;
      ctx.fillRect(start,-56,size,112);
      ctx.fillStyle = ink;
      ctx.font = "italic 63px Newsreader, Georgia, serif";
      ctx.fillText(String(model.cigar.rank),start+size/2,24,Math.max(20,size-9));
    }
  }
  ctx.restore();
  if (band) {
    const sw = band.width*.47, sh = sw*photoHeight/311;
    ctx.drawImage(band,(band.width-sw)/2,(band.height-sh)/2,sw,sh,611,photoTop,311,photoHeight);
  } else if (profile) {
    const sh = profile.height*.43, sw = sh*311/photoHeight;
    ctx.fillStyle = "#d5c8ae";
    ctx.fillRect(611,photoTop,311,photoHeight);
    ctx.drawImage(profile,profile.width*.17,(profile.height-sh)/2,sw,sh,611,photoTop,311,photoHeight);
  } else {
    ctx.fillStyle = "#d9d3c2";
    ctx.fillRect(611,photoTop,311,photoHeight);
    ctx.save();
    ctx.translate(759,554);
    ctx.rotate(-Math.PI/2);
    ctx.fillStyle = red;
    ctx.font = "italic 75px Newsreader, Georgia, serif";
    ctx.fillText("December",0,0);
    ctx.restore();
  }
  ctx.fillStyle = ink;
  ctx.fillRect(left,photoTop+photoHeight+14,right-left,1);
  ctx.font = "bold 19px monospace";
  ctx.fillText(model.cigar ? "NO. " + model.cigar.rank + "   /   " + (model.named ? model.cigar.country.toUpperCase() : "FROM THE BLIND TASTING") : model.date.toUpperCase(),left,657);
  ctx.font = "500 73px Newsreader, Georgia, serif";
  const title = model.named ? model.cigar.name : model.cigar ? "The blind tasting" : "The annual blind tasting";
  let y = 738;
  for (const line of lines(ctx,title,right-left)) {
    ctx.fillText(line,left,y);
    y += 68;
  }
  y += 7;
  ctx.fillRect(left,y,right-left,3);
  y += 39;
  const text = (model.named ? model.cigar.note.join(" ") : model.cigar?.blindExcerpt) || "The annual list unfolds over five daily editions, beginning with Nos. 10, 9 and 8 on Monday.";
  ctx.font = "26px Newsreader, Georgia, serif";
  const column = (right-left-44)/2;
  const body = lines(ctx,text,column);
  const rows = Math.max(1, Math.floor((height-y-42)/30));
  for (let i = 0; i < Math.min(body.length,rows*2); i++) {
    ctx.fillText(body[i],left+Math.floor(i/rows)*(column+44),y+(i%rows)*30);
  }
  ctx.fillRect(left,height-34,right-left,1);
  return canvas;
}

export class Press {
  constructor(stage, canvas, poster) {
    Object.assign(this,{stage,canvas,poster});
    this.version = 0;
    this.visible = true;
    this.current = null;
    this.machine = null;
    this.raf = 0;
    this.offset = 0;
    this.coverObserver = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      if (!this.visible) this.stop();
      else this.draw(0);
    });
    this.coverObserver.observe(stage);
    this.window = canvas.parentElement;
    new ResizeObserver(() => this.draw(0)).observe(this.window);
    canvas.addEventListener("webglcontextlost", event => {
      event.preventDefault();
      this.stop();
      this.stage.classList.remove("printing");
    });
    canvas.addEventListener("webglcontextrestored", () => this.draw(0));
    motion.addEventListener("change", () => { this.stop(); this.draw(0); });
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  async set(model, direction = 0) {
    const version = ++this.version;
    this.stop();
    this.stage.classList.toggle("has-proofs",model.count > 1);
    const sheet = await makeProof(model);
    if (version !== this.version) return;
    this.poster.replaceChildren(sheet.cloneNode());
    this.poster.firstChild.getContext("2d").drawImage(sheet,0,0);
    if (!this.machine && !motion.matches && !navigator.connection?.saveData) {
      if (!this.loading) this.loading = import("./press-machine.js").then(module => module.createMachine(this.canvas)).catch(() => null);
      this.machine = await this.loading;
    }
    if (version !== this.version) return;
    const previous = this.current;
    this.current = sheet;
    this.currentRank = model.cigar?.rank;
    if (this.machine) this.machine.load(previous || sheet,sheet,direction);
    if (!this.machine || motion.matches) { this.draw(0); return; }
    const distance = previous && direction ? Math.sign(direction) : .19;
    this.animate(distance,previous && direction ? 760 : 940);
  }

  draw(offset) {
    this.offset = offset;
    if (!this.current || !this.visible || !this.stage.offsetWidth) return;
    const active = !!this.machine && !motion.matches && !this.machine.contextLost();
    this.stage.classList.toggle("printing",active);
    if (active) this.machine.draw(offset,this.window.clientWidth,this.window.clientHeight);
  }

  animate(from, duration) {
    this.stop();
    if (!this.visible || !this.machine || motion.matches) { this.draw(0); return; }
    const start = performance.now();
    const frame = now => {
      const t = Math.min(1,(now-start)/duration);
      this.draw(from*(1-t*t*(3-2*t)));
      if (t < 1) this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }

  drag(fraction) {
    this.stop();
    // Small test pulls leave the current proof legible while the drum turns.
    this.draw(Math.max(-.14,Math.min(.14,fraction*.26)));
  }
  settle() { this.animate(this.offset,240); }
}
