(() => {
"use strict";
const stage = document.getElementById('object-stage');
const reset = document.getElementById('object-reset');
const motion = document.getElementById('object-motion');
const status = document.getElementById('object-status');
let canvas = document.getElementById('sakura-object');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const initial = { x: .45, y: .47 };
const cameraDistance = 5.7;
const framing = 2.72;
const modes = ['surface', 'structure', 'section'];
const chapters = ['work', 'profile', 'music'];
let mode = 0, highlightedTier = -1;
let x = initial.x, y = initial.y, targetX = x, targetY = y;
let hoverX = 0, hoverY = 0, orbit = 0, pointer = null;
let paused = false, visible = true, frame = 0, lastTime = 0;
let accent = [.69, .62, .95];

// Yaw the model, keep its display roll, then pitch around the camera's horizontal axis.
// Applying pitch before yaw would invert vertical interaction when the rear faces the viewer.
function viewRotation() {
  const ax = x + hoverX, ay = y + hoverY + orbit, az = -.19;
  const sx = Math.sin(ax), cx = Math.cos(ax), sy = Math.sin(ay), cy = Math.cos(ay);
  const sz = Math.sin(az), cz = Math.cos(az);
  return ([px, py, pz]) => {
    const yawX = px * cy - pz * sy, yawZ = px * sy + pz * cy;
    const rollX = yawX * cz - py * sz, rollY = yawX * sz + py * cz;
    return [rollX, rollY * cx - yawZ * sx, rollY * sx + yawZ * cx];
  };
}

function normalOf([a, b, c]) {
  const [ux, uy, uz] = b.map((value, axis) => value - a[axis]);
  const [vx, vy, vz] = c.map((value, axis) => value - a[axis]);
  const normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const length = Math.hypot(...normal) || 1;
  return normal.map(value => value / length);
}

const faces = [];

function addFace(points, material, tier) {
  faces.push({ points, normal: normalOf(points), material, tier });
}

// Each slab has two bevels, a recessed seam and a real cut-corner cross section.
function slab(tier, material, { center, size, corner = .13, bevel = .045, turn = 0 }) {
  const [cx, cy, cz] = center;
  const [width, height, depth] = size;
  const [halfWidth, halfDepth] = [width / 2, depth / 2];
  const edge = Math.min(bevel, halfWidth * .22, halfDepth * .22, height * .24);
  const cut = Math.min(corner, halfWidth * .66, halfDepth * .66);
  const cos = Math.cos(turn), sin = Math.sin(turn);
  function ring(level, inset) {
    const w = halfWidth - inset, d = halfDepth - inset;
    const c = Math.min(cut, w * .82, d * .82);
    return [
      [-w + c, -d], [w - c, -d], [w, -d + c], [w, d - c],
      [w - c, d], [-w + c, d], [-w, d - c], [-w, -d + c],
    ].map(([px, pz]) => [cx + px * cos - pz * sin, cy + level, cz + px * sin + pz * cos]);
  }
  const bottom = -height / 2, top = height / 2;
  const rings = [ring(bottom, edge), ring(bottom + edge, 0), ring(top - edge, 0), ring(top, edge)];
  for (let level = 0; level < rings.length - 1; level++) {
    const [lower, upper] = [rings[level], rings[level + 1]];
    const edgeMaterial = material === 0 && level !== 1 ? 1 : material;
    for (let index = 0; index < lower.length; index++) {
      const next = (index + 1) % lower.length;
      addFace([lower[index], upper[index], upper[next], lower[next]], edgeMaterial, tier);
    }
  }
  addFace(rings[0], material, tier);
  addFace([...rings[3]].reverse(), material, tier);
}

// Top optical head.
slab(0, 0, { center: [.12, .89, -.22], size: [2.91, .38, 1.85], corner: .37, bevel: .071, turn: -.10 });
slab(0, 4, { center: [.12, 1.105, -.22], size: [2.73, .064, 1.67], corner: .32, bevel: .015, turn: -.10 });
slab(0, 1, { center: [.05, 1.149, -.21], size: [1.78, .058, .99], corner: .20, bevel: .012, turn: -.10 });
slab(0, 2, { center: [.05, 1.191, -.21], size: [1.65, .086, .86], corner: .18, bevel: .020, turn: -.10 });
for (let index = 0; index < 7; index++) {
  const u = index - 3;
  slab(0, index === 3 ? 3 : 1, { center: [.065 + u * .18, 1.24, -.205 - u * .018], size: [.033, .018, .48 - Math.abs(u) * .061], corner: .014, bevel: .004, turn: -.10 });
}

// Light guide in the middle, suspended on two polished connectors.
slab(1, 1, { center: [-.82, .44, -.18], size: [.19, .40, .30], corner: .055, bevel: .036 });
slab(1, 1, { center: [.70, .44, -.18], size: [.19, .40, .30], corner: .055, bevel: .036 });
slab(1, 2, { center: [0, .155, .02], size: [2.63, .072, 1.63], corner: .32, bevel: .016 });
slab(1, 2, { center: [0, -.028, .02], size: [2.77, .303, 1.74], corner: .34, bevel: .065 });
slab(1, 3, { center: [0, -.19, .02], size: [2.64, .031, 1.62], corner: .30, bevel: .008 });
slab(1, 4, { center: [0, -.237, .02], size: [2.62, .07, 1.61], corner: .31, bevel: .014 });
for (let index = 0; index < 9; index++) {
  const position = (index - 4) * .17;
  slab(1, index % 4 === 0 ? 3 : 1, { center: [position, -.043, .897], size: [.035, .056, .038], corner: .010, bevel: .006 });
}

// Lower plinth, distinct front control and silver foot.
slab(2, 1, { center: [-.76, -.445, .03], size: [.18, .38, .29], corner: .050, bevel: .033 });
slab(2, 1, { center: [.65, -.445, .03], size: [.18, .38, .29], corner: .050, bevel: .033 });
slab(2, 4, { center: [-.14, -.686, .20], size: [3.03, .094, 1.95], corner: .38, bevel: .023, turn: .055 });
slab(2, 0, { center: [-.14, -.903, .20], size: [3.17, .37, 2.07], corner: .40, bevel: .073, turn: .055 });
slab(2, 1, { center: [-.14, -1.129, .20], size: [2.91, .082, 1.84], corner: .34, bevel: .018, turn: .055 });
slab(2, 4, { center: [-.34, -.894, 1.23], size: [1.53, .147, .067], corner: .023, bevel: .013, turn: .055 });
slab(2, 3, { center: [-.83, -.894, 1.244], size: [.22, .020, .047], corner: .015, bevel: .004, turn: .055 });
slab(2, 1, { center: [.78, -.894, 1.28], size: [.19, .071, .071], corner: .035, bevel: .015, turn: .055 });

const vertexShader = `#version 300 es
precision highp float;
in vec3 aPosition;
in vec3 aNormal;
in vec2 aMaterial;
in vec3 aEdge;
uniform vec3 uAngles;
uniform float uAspect;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vLocal;
out vec3 vEdge;
flat out vec2 vMaterial;
mat2 turn(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
vec3 spin(vec3 p) {
  p.xz = turn(uAngles.y) * p.xz;
  p.xy = turn(uAngles.z) * p.xy;
  p.yz = turn(uAngles.x) * p.yz;
  return p;
}
void main() {
  vWorld = spin(aPosition);
  vNormal = spin(aNormal);
  vLocal = aPosition;
  vMaterial = aMaterial;
  vEdge = aEdge;
  float depth = ${cameraDistance.toFixed(1)} - vWorld.z;
  float span = ${framing} * min(1.0, uAspect);
  gl_Position = vec4(vWorld.x * span / uAspect, vWorld.y * span, depth * 1.011 - .201, depth);
}`;

const fragmentShader = `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
in vec3 vLocal;
in vec3 vEdge;
flat in vec2 vMaterial;
uniform vec3 uAccent;
uniform int uMode;
uniform int uHighlightedTier;
out vec4 pixel;

float softbox(float value, float center, float spread) {
  float distance = (value - center) / spread;
  return exp(-distance * distance);
}
void main() {
  vec3 normal = normalize(vNormal);
  vec3 view = normalize(vec3(0.0, 0.0, ${cameraDistance.toFixed(1)}) - vWorld);
  vec3 reflection = reflect(-view, normal);
  float facing = max(0.0, dot(normal, view));
  float fresnel = pow(1.0 - facing, 2.8);
  float soft = max(0.0, dot(normal, normalize(vec3(-.45, .79, .78))));
  float key = softbox(reflection.y + reflection.x * .25, .60, .24);
  float strip = softbox(reflection.x - .68 * reflection.y, -.46, .16);
  float fill = softbox(reflection.y, -.42, .17) * (.50 + .50 * max(reflection.x, 0.0));
  float grain = .988 + .012 * sin(vLocal.x * 430.0 + vLocal.z * 227.0);
  vec3 neutral = vec3(.68, .71, .80);
  vec3 pearl = vec3(.87, .89, 1.0);
  float studioEdge = softbox(reflection.x + .53 * reflection.y - .13 * vLocal.x, -.15, .086);
  float stageGradient = .52 + .48 * tanh(vLocal.x * .91 - vLocal.z * .48 + .21);
  vec3 color = vec3(.030, .035, .053) + neutral * (.19 * key + .09 * strip + .12 * fill)
    + uAccent * (.053 * soft + .14 * fresnel) + pearl * (.08 * studioEdge + .038 * stageGradient);

  if (vMaterial.x == 1.0) {
    color = vec3(.061, .063, .093) + neutral * (.32 * key + .24 * strip + .23 * fill + .10 * soft)
      + uAccent * (.19 * fresnel + .065 * stageGradient) + pearl * .25 * studioEdge;
  } else if (vMaterial.x == 2.0) {
    float opticalPath = .55 * vLocal.x - .64 * vLocal.z + .38 * reflection.x;
    float internalLight = softbox(opticalPath, -.20, .57);
    float caustic = softbox(opticalPath + .11 * reflection.y, -.25, .044);
    float mainGuide = 1.0 - step(.5, abs(vLocal.y));
    float guideLip = max(softbox(vLocal.y, .065, .009), softbox(vLocal.y, -.136, .009))
      * mainGuide * (1.0 - abs(normal.y));
    float aperture = (1.0 - mainGuide) * softbox(opticalPath, .16, .14);
    float glassTint = .09 + .14 * mainGuide;
    float glare = softbox(opticalPath - .50 * reflection.y, .28, .21) * abs(normal.y);
    color = vec3(.037, .031, .089) + uAccent * (glassTint + .12 * soft + .28 * fresnel + .28 * internalLight + .09 * key)
      + pearl * (.12 * strip + .20 * studioEdge + .14 * caustic + .43 * guideLip + .22 * glare + .14 * aperture);
  } else if (vMaterial.x == 3.0) {
    color = mix(uAccent * .64, pearl, .37) + uAccent * (.24 * soft + .13 * fresnel + .07 * stageGradient);
  } else if (vMaterial.x == 4.0) {
    color = vec3(.032, .036, .052) + neutral * (.062 * key + .06 * soft) + uAccent * .10 * fresnel;
  }

  if (uMode == 1) {
    vec3 edge = smoothstep(vec3(0.0), fwidth(vEdge) * 1.45 + .0001, vEdge);
    float line = 1.0 - min(edge.x, min(edge.y, edge.z));
    color = color * .31 + uAccent * (.52 * line + .11 * fresnel);
  }
  if (uMode == 2) {
    float cut = vWorld.x + .22 * vWorld.y;
    if (cut > .25) discard;
    color += uAccent * (1.0 - smoothstep(.008, .045, abs(cut - .25))) * .63;
  }
  if (int(vMaterial.y) == uHighlightedTier) {
    color += uAccent * (.09 + .24 * fresnel);
  }
  pixel = vec4(pow(clamp(color * grain, 0.0, 1.0), vec3(.90)), 1.0);
}`;

function compile(gl, kind, source) {
  const shader = gl.createShader(kind);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}

function createWebGL(gl) {
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]]) {
    const shader = compile(gl, kind, source);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);

  const vertices = [];
  for (const { points, normal, material, tier } of faces) {
    for (let index = 1; index < points.length - 1; index++) {
      const boundary = [true, index === points.length - 2, index === 1];
      const triangle = [points[0], points[index], points[index + 1]];
      triangle.forEach((point, vertex) => {
        const edge = boundary.map((isBoundary, axis) => Number(!isBoundary || axis === vertex));
        vertices.push(...point, ...normal, material, tier, ...edge);
      });
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  for (const [name, size, offset] of [['aPosition', 3, 0], ['aNormal', 3, 12], ['aMaterial', 2, 24], ['aEdge', 3, 32]]) {
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 44, offset);
  }
  const angles = gl.getUniformLocation(program, 'uAngles');
  const aspect = gl.getUniformLocation(program, 'uAspect');
  const hue = gl.getUniformLocation(program, 'uAccent');
  const style = gl.getUniformLocation(program, 'uMode');
  const highlight = gl.getUniformLocation(program, 'uHighlightedTier');
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.clearColor(0, 0, 0, 0);
  return () => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(angles, x + hoverX, y + hoverY + orbit, -.19);
    gl.uniform1f(aspect, canvas.width / canvas.height);
    gl.uniform3fv(hue, accent);
    gl.uniform1i(style, mode);
    gl.uniform1i(highlight, highlightedTier);
    gl.drawArrays(gl.TRIANGLES, 0, vertices.length / 11);
  };
}

function createFallback() {
  canvas.dataset.renderer = 'canvas';
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  return () => {
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    const scale = Math.min(width, height) * framing / 2;
    const turn = viewRotation();
    const visible = [];
    for (const face of faces) {
      const [nx, ny, nz] = turn(face.normal);
      if (nz <= -.10) continue;
      const points = face.points.map(turn);
      const depth = points.reduce((sum, point) => sum + point[2], 0) / points.length;
      if (mode === 2 && points.every(([sx, sy]) => sx + .22 * sy > .25)) continue;
      visible.push({ ...face, points, depth, shade: Math.max(0, -.33 * nx + .60 * ny + .66 * nz) });
    }
    visible.sort((a, b) => a.depth - b.depth);
    for (const { points, material, tier, shade } of visible) {
      const base = [25, 79, 45, 123, 19][material];
      const spread = [75, 103, 93, 67, 61][material];
      const tint = [25, 17, 70, 82, 19][material] + (tier === highlightedTier ? 37 : 0);
      const color = accent.map(component => Math.round((base + shade * spread + tint * component) * (mode === 1 ? .67 : 1)));
      ctx.fillStyle = 'rgb(' + color.join(' ') + ')';
      ctx.beginPath();
      for (const [sx, sy, sz] of points) {
        const depth = cameraDistance - sz;
        ctx.lineTo(width / 2 + sx * scale / depth, height / 2 - sy * scale / depth);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = mode === 1 ? 'rgb(' + accent.map(component => Math.round(component * 182)).join(' ') + ')' : ctx.fillStyle;
      ctx.lineWidth = .65;
      ctx.stroke();
    }
  };
}

function makeCallouts() {
  const points = [[-1.27, .96, .54], [1.35, .026, .50], [-1.53, -.88, .88]];
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;z-index:2;inset:0;width:100%;height:100%;pointer-events:none';
  const items = [];
  for (const link of stage.querySelectorAll('[data-stage-target]')) {
    const tier = chapters.indexOf(link.dataset.stageTarget);
    if (tier < 0) continue;
    const line = document.createElementNS(namespace, 'path');
    const dot = document.createElementNS(namespace, 'circle');
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', 'var(--accent)');
    line.setAttribute('stroke-width', '.8');
    dot.setAttribute('fill', 'var(--accent)');
    dot.setAttribute('r', '2');
    svg.append(line, dot);
    items.push({ tier, link, line, dot });
  }
  if (!items.length) return { resize() {}, draw() {} };
  stage.prepend(svg);
  let width = 0, height = 0;
  function resize() {
    const bounds = stage.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    for (const item of items) {
      const rect = item.link.getBoundingClientRect();
      const left = rect.left - bounds.left;
      const onLeft = left + rect.width / 2 < width / 2;
      item.startX = onLeft ? left + rect.width + 5 : left - 5;
      item.startY = rect.top - bounds.top + rect.height / 2;
      item.side = onLeft ? 1 : -1;
    }
  }
  function draw() {
    if (!width || !height) return;
    const turn = viewRotation();
    const span = Math.min(width, height) * framing / 2;
    for (const { tier, line, dot, startX, startY, side } of items) {
      const [rx, ry, rz] = turn(points[tier]);
      const scale = span / (cameraDistance - rz);
      const endX = width / 2 + rx * scale;
      const endY = height / 2 - ry * scale;
      const turnX = startX + side * Math.min(20, Math.max(0, (endX - startX) * side / 2));
      line.setAttribute('d', 'M' + startX + ' ' + startY + ' H' + turnX + ' L' + endX + ' ' + endY);
      dot.setAttribute('cx', endX);
      dot.setAttribute('cy', endY);
      const active = tier === highlightedTier;
      line.setAttribute('opacity', active ? '.77' : '.30');
      dot.setAttribute('opacity', active ? '.93' : '.46');
    }
  }
  return { resize, draw };
}

const callouts = makeCallouts();

function renderer() {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) return createFallback();
  try {
    const render = createWebGL(gl);
    canvas.dataset.renderer = 'webgl2';
    return render;
  } catch {
    return switchToFallback();
  }
}

function switchToFallback() {
  const fallback = canvas.cloneNode(false);
  canvas.replaceWith(fallback);
  canvas = fallback;
  canvas.dataset.renderer = 'canvas';
  return createFallback();
}

let render = renderer();
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  render = switchToFallback();
  schedule();
});

function reduced() {
  return motionPreference.matches || document.documentElement.dataset.motion === 'reduced';
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(draw);
}

function draw(time) {
  frame = 0;
  const dt = lastTime ? Math.min(.05, (time - lastTime) / 1000) : .016;
  lastTime = time;
  const rotating = !paused && !reduced() && visible && !document.hidden;
  if (rotating && !pointer) orbit = (orbit + dt * .19) % (Math.PI * 2);
  const ease = reduced() ? 1 : 1 - Math.exp(-dt * 14);
  x += (targetX - x) * ease;
  y += (targetY - y) * ease;
  render();
  callouts.draw();
  if (rotating || (visible && !document.hidden && Math.abs(x - targetX) + Math.abs(y - targetY) > .003)) schedule();
}

function syncMotion() {
  motion.disabled = reduced();
  motion.setAttribute('aria-pressed', String(paused || reduced()));
  motion.textContent = reduced() ? '已减少动效' : paused ? '继续旋转' : '暂停旋转';
  schedule();
}

function message(text) {
  if (status) status.textContent = text;
}

new ResizeObserver(() => {
  callouts.resize();
  const size = canvas.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
  const width = Math.max(1, Math.round(size.width * pixelRatio));
  const height = Math.max(1, Math.round(size.height * pixelRatio));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  schedule();
}).observe(stage);

new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (visible) schedule();
}).observe(stage);

stage.addEventListener('pointerdown', event => {
  if (event.button !== 0 || pointer || event.target.closest('button, a')) return;
  // Begin from the displayed pose, without a hover/orbit jump when capture starts.
  x = targetX = x + hoverX;
  y = targetY = y + hoverY + orbit;
  hoverX = hoverY = orbit = 0;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  stage.setPointerCapture(event.pointerId);
  stage.dataset.dragging = 'true';
});

stage.addEventListener('pointermove', event => {
  if (pointer?.id === event.pointerId) {
    targetY -= (event.clientX - pointer.x) * .009;
    targetX += (event.clientY - pointer.y) * .009;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  } else if (event.pointerType === 'mouse' && !reduced()) {
    const rect = stage.getBoundingClientRect();
    hoverY = (.5 - (event.clientX - rect.left) / rect.width) * .24;
    hoverX = ((event.clientY - rect.top) / rect.height - .5) * .18;
  }
  schedule();
});

function endDrag() {
  if (!pointer) return;
  const id = pointer.id;
  pointer = null;
  delete stage.dataset.dragging;
  if (stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
  schedule();
}

function releasePointer(event) {
  if (event.pointerId === pointer?.id) endDrag();
}

stage.addEventListener('pointerup', releasePointer);
stage.addEventListener('pointercancel', releasePointer);
stage.addEventListener('lostpointercapture', releasePointer);
stage.addEventListener('pointerleave', () => {
  hoverX = hoverY = 0;
  schedule();
});
window.addEventListener('blur', () => {
  endDrag();
  hoverX = hoverY = 0;
  schedule();
});

stage.addEventListener('keydown', event => {
  const keys = { ArrowUp: [-.15, 0], ArrowDown: [.15, 0], ArrowLeft: [0, -.15], ArrowRight: [0, .15] };
  if (event.target !== stage || !(event.key in keys)) return;
  event.preventDefault();
  const [dx, dy] = keys[event.key];
  targetX += dx;
  targetY -= dy;
  schedule();
  message('视角已调整');
});

reset.addEventListener('click', () => {
  endDrag();
  targetX = initial.x;
  targetY = initial.y;
  hoverX = hoverY = orbit = 0;
  schedule();
  message('视角已复位');
});

motion.addEventListener('click', () => {
  paused = !paused;
  syncMotion();
  message(paused ? '自动旋转已暂停' : '自动旋转已继续');
});

const modeButtons = Array.from(document.querySelectorAll('[data-stage-mode]'));
for (const button of modeButtons) {
  button.addEventListener('click', () => {
    mode = modes.indexOf(button.dataset.stageMode);
    for (const item of modeButtons) item.setAttribute('aria-pressed', String(item === button));
    stage.dataset.mode = button.dataset.stageMode;
    message('显示模式 · ' + button.textContent.trim());
    schedule();
  });
}

for (const link of stage.querySelectorAll('[data-stage-target]')) {
  const highlight = () => {
    highlightedTier = chapters.indexOf(link.dataset.stageTarget);
    schedule();
  };
  const unhighlight = () => {
    if (link.matches(':hover, :focus')) return;
    highlightedTier = -1;
    schedule();
  };
  link.addEventListener('pointerenter', highlight);
  link.addEventListener('pointerleave', unhighlight);
  link.addEventListener('focus', highlight);
  link.addEventListener('blur', unhighlight);
}

function syncAccent() {
  const color = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(color);
  if (hex) accent = [0, 2, 4].map(index => parseInt(hex[1].slice(index, index + 2), 16) / 255);
  schedule();
}

new MutationObserver(syncAccent).observe(document.documentElement, { attributes: true });
motionPreference.addEventListener('change', syncMotion);
window.addEventListener('sakura:motion-change', syncMotion);
document.addEventListener('visibilitychange', schedule);
syncAccent();
syncMotion();
})();
