import { mediaURL } from "./media.js";
import { distanceAt, worldPoint } from "./space.js";

function shaderProgram(gl) {
  const vertex = `attribute vec3 position;
    attribute vec2 uv;
    varying vec2 photoUV;
    uniform vec3 eye;
    uniform vec2 rotation, center, halfView, clipPlanes;
    void main() {
      vec3 ray=position-eye;
      float x=rotation.x*ray.x-rotation.y*ray.z;
      float z=rotation.y*ray.x+rotation.x*ray.z;
      vec2 xy=(vec2(x,ray.y)-center*z)/halfView;
      gl_Position=vec4(xy,clipPlanes.x*z+clipPlanes.y,z);
      photoUV=uv;
    }`;
  const fragment = `precision mediump float;
    varying vec2 photoUV;
    uniform sampler2D photograph;
    uniform vec4 tint;
    uniform float roomLight;
    void main() {
      vec4 pixel=texture2D(photograph,photoUV);
      if(pixel.a<.012) discard;
      float luminance=dot(pixel.rgb,vec3(.2126,.7152,.0722));
      pixel.rgb=mix(vec3(luminance),pixel.rgb,1.+.15*roomLight)*(1.+.06*roomLight);
      gl_FragColor=pixel*tint;
    }`;
  const program = gl.createProgram();
  for (const [kind, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment]
  ]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      gl.deleteProgram(program);
      return null;
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  gl.deleteProgram(program);
  return null;
}

function mesh(gl, columns, rows, positionAt) {
  const vertices = [],
    indices = [];
  for (let y = 0; y <= rows; y++) {
    for (let x = 0; x <= columns; x++) {
      const u = x / columns,
        v = y / rows;
      vertices.push(...positionAt(u, v), u, v);
      if (x === columns || y === rows) continue;
      const i = y * (columns + 1) + x,
        below = i + columns + 1;
      indices.push(i, below, i + 1, i + 1, below, below + 1);
    }
  }
  const vertex = gl.createBuffer(),
    index = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertex);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  return { vertex, index, count: indices.length };
}

export function loungeCamera(canvas, stage, redraw) {
  let gl;
  try {
    gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: false,
      depth: true,
      powerPreference: "low-power"
    });
  } catch {
    return null;
  }
  if (!gl) return null;
  const program = shaderProgram(gl);
  if (!program) return null;
  gl.useProgram(program);
  const position = gl.getAttribLocation(program, "position"),
    uv = gl.getAttribLocation(program, "uv");
  gl.enableVertexAttribArray(position);
  gl.enableVertexAttribArray(uv);
  const uniforms = Object.fromEntries(
    ["eye", "rotation", "center", "halfView", "clipPlanes", "tint", "roomLight"].map((name) => [
      name,
      gl.getUniformLocation(program, name)
    ])
  );
  gl.uniform1i(gl.getUniformLocation(program, "photograph"), 0);
  gl.activeTexture(gl.TEXTURE0);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const room = mesh(gl, 80, 40, (u, v) => worldPoint(u, v, distanceAt(u, v)));
  const cabinets = mesh(gl, 30, 14, (u, v) => worldPoint(u, v, distanceAt(u, v, true)));
  let ready = false,
    lost = false,
    interiors;
  async function texture(url) {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (lost) return null;
    const object = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, object);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    return object;
  }
  Promise.all(["lounge", "wall"].map((name) => texture(mediaURL("passage/" + name + ".webp"))))
    .then((textures) => {
      if (lost) return;
      interiors = textures;
      ready = true;
      redraw();
    })
    .catch(() => canvas.classList.remove("ready"));
  canvas.addEventListener("webglcontextlost", () => {
    lost = true;
    ready = false;
    canvas.classList.remove("ready");
    redraw();
  });
  function paint(shape, photo, tint, roomLight = 0) {
    gl.bindBuffer(gl.ARRAY_BUFFER, shape.vertex);
    gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 20, 0);
    gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 20, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, shape.index);
    gl.bindTexture(gl.TEXTURE_2D, photo);
    gl.uniform4fv(uniforms.tint, tint);
    gl.uniform1f(uniforms.roomLight, roomLight);
    gl.drawElements(gl.TRIANGLES, shape.count, gl.UNSIGNED_SHORT, 0);
  }
  return {
    draw(pose, travel) {
      if (!ready || lost) return false;
      const w = stage.clientWidth,
        h = stage.clientHeight;
      const scale = Math.min(devicePixelRatio || 1, 1.4, 1740 / w, 1350 / h);
      const width = Math.max(1, Math.round(w * scale)),
        height = Math.max(1, Math.round(h * scale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      gl.uniform3fv(uniforms.eye, pose.eye);
      gl.uniform2fv(uniforms.rotation, pose.rotation);
      gl.uniform2fv(uniforms.center, pose.center);
      gl.uniform2fv(uniforms.halfView, pose.half);
      gl.uniform2fv(uniforms.clipPlanes, pose.clip);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (travel < 1) {
        paint(room, interiors[0], [1, 1, 1, 1], 1);
      }
      if (travel > 0) {
        gl.clear(gl.DEPTH_BUFFER_BIT);
        paint(cabinets, interiors[1], [1, 1, 1, travel], 1);
      }
      canvas.classList.add("ready");
      return true;
    }
  };
}
