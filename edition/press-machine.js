import * as THREE from "../vendor/three.module.min.js";

// Distances below are in the same units as the 4.35-wide paper web.
const webWidth = 4.35;
const radius = .42;
const sheetRadius = radius + .023;
const drumY = .61, drumZ = .37;
const bedLength = 2.78;
const arc = Math.PI * .55;
const webLength = bedLength + arc * sheetRadius + 1.46;

function paperPath(s) {
  if (s <= bedLength) return [drumY+sheetRadius,drumZ-bedLength+s];
  const bend = (s-bedLength)/sheetRadius;
  if (bend <= arc) return [drumY+sheetRadius*Math.cos(bend),drumZ+sheetRadius*Math.sin(bend)];
  const tail = s-bedLength-sheetRadius*arc;
  return [drumY+sheetRadius*Math.cos(arc)-tail*Math.sin(arc),drumZ+sheetRadius*Math.sin(arc)+tail*Math.cos(arc)];
}

function webGeometry() {
  const points = [], uv = [], faces = [];
  const strips = 110;
  for (let i=0;i<=strips;i++) {
    const t = i/strips, [y,z] = paperPath(t*webLength);
    for (const side of [-1,1]) {
      points.push(side*webWidth/2,y,z);
      uv.push((side+1)/2,t*.49);
    }
    if (i < strips) {
      const n=i*2;
      faces.push(n,n+2,n+1,n+1,n+2,n+3);
    }
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
  mesh.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  mesh.setIndex(faces);
  mesh.computeVertexNormals();
  return mesh;
}
export function createMachine(canvas) {
  const renderer = new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"low-power",preserveDrawingBuffer:true});
  renderer.setClearColor(0x141718);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x171a1a);
  scene.fog = new THREE.FogExp2(0x171a1a,.043);
  const camera = new THREE.PerspectiveCamera(33,1,.1,60);
  scene.add(new THREE.HemisphereLight(0xfff8ea,0xb4b6bb,2.15));
  const key = new THREE.DirectionalLight(0xfff3d9,2.25);
  key.position.set(-3,7,4);
  const rim = new THREE.DirectionalLight(0xe7efff,1.45);
  rim.position.set(4,3,-3);
  scene.add(key,rim);
  const graphite = new THREE.MeshStandardMaterial({color:0x282e2e,roughness:.53,metalness:.32});
  const steel = new THREE.MeshStandardMaterial({color:0x979a95,roughness:.34,metalness:.4});
  const collar = new THREE.MeshStandardMaterial({color:0x514c40,roughness:.49,metalness:.4});
  function drum(rad,len,y,z,mat,x=0) {
    const item = new THREE.Mesh(new THREE.CylinderGeometry(rad,rad,len,56),mat);
    item.rotation.z = Math.PI/2;
    item.position.set(x,y,z);
    scene.add(item);
    return item;
  }
  function block(x,y,z,w,h,d) {
    const part = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),graphite);
    part.position.set(x,y,z);
    scene.add(part);
  }
  drum(radius,5.35,drumY,drumZ,steel);
  drum(.27,5.25,.74,-2.35,steel);
  drum(.18,5.9,drumY,drumZ,graphite);
  drum(.21,5.55,1.21,-2.38,graphite);
  for (const sign of [-1,1]) {
    drum(.47,.15,drumY,drumZ,collar,sign*2.48);
    drum(.36,.14,.74,-2.35,collar,sign*2.5);
    block(sign*2.74,-.04,-.94,.22,.67,3.5);
    block(sign*2.74,.24,drumZ,.25,.79,.55);
    block(sign*2.74,.34,-2.35,.25,.84,.55);
  }
  block(0,-1.17,-.6,14,.3,13);
  const atlas = document.createElement("canvas");
  atlas.width=1024; atlas.height=2048;
  const ctx=atlas.getContext("2d");
  const texture=new THREE.CanvasTexture(atlas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.flipY=false;
  texture.wrapT=THREE.RepeatWrapping;
  texture.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);
  const surface = new THREE.MeshStandardMaterial({map:texture,side:THREE.DoubleSide,roughness:.96,metalness:0});
  scene.add(new THREE.Mesh(webGeometry(),surface));
  let rest=0;
  let lastW=0,lastH=0;
  return {
    contextLost: () => renderer.getContext().isContextLost(),
    load(previous,current,direction) {
      const forward = direction >= 0;
      ctx.drawImage(forward ? current : previous,0,0,1024,1024);
      ctx.drawImage(forward ? previous : current,0,1024,1024,1024);
      texture.needsUpdate=true;
      rest=forward ? 0 : .5;
    },
    draw(offset,w,h) {
      if (!w || !h) return;
      if (w !== lastW || h !== lastH) {
        lastW=w; lastH=h;
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1,1.5));
        renderer.setSize(w,h,false);
        camera.aspect=w/h;
        camera.updateProjectionMatrix();
      }
      const scale=Math.max(.97,1.38/camera.aspect);
      camera.position.set(1.85*scale,2.72*scale,4.65*scale);
      camera.lookAt(0,.5,-.49);
      texture.offset.y=rest+offset*.5;
      renderer.render(scene,camera);
    },
  };
}
