import * as THREE from 'three';
import { createCan } from './can.js?v=6';

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);

const wipeFragment = `
uniform sampler2D wordA;
uniform sampler2D wordB;
uniform vec2 viewport;
uniform float progress;
uniform float first;
uniform float second;
uniform float heroShift;
uniform float heroScale;
uniform float capUV;
uniform float baseline;
varying vec2 screenUV;

float word(sampler2D letters, vec2 st) {
  return texture2D(letters, st).a * step(0.0, st.x) * step(st.x, 1.0);
}

float grid(vec2 pixel, float gap) {
  vec2 phase = abs(fract(pixel / gap + .5) - .5) * gap;
  float dist = min(phase.x, phase.y);
  return 1.0 - smoothstep(.18, .85, dist);
}

float orbit(vec2 st, vec2 center, vec2 radii) {
  float ring = length((st - center) / radii) - 1.0;
  float distancePx = abs(ring) / max(fwidth(ring), .00001);
  return 1.0 - smoothstep(.23, 1.03, distancePx);
}

void main() {
  float documentY = 1.0 - screenUV.y + heroShift;
  vec2 uv = vec2(screenUV.x, 1.0 - documentY * heroScale);
  if (uv.y < 0.0 || uv.y > 1.0) discard;

  float p = progress;
  float gate = smoothstep(0.0, .15, p) * (1.0 - smoothstep(.85, 1.0, p));
  float wave = .045 * sin(uv.y * 7.0 + p * 6.2831853) + .025 * sin(uv.y * 15.0 - p * 9.0);
  float edge = mix(1.12, -.12, p) + wave * gate;
  float edgeSoftness = fwidth(uv.x - edge) * .78;
  float blend = smoothstep(edge - edgeSoftness, edge + edgeSoftness, uv.x);
  float red = mix(first, second, blend);
  float nearEdge = exp(-pow(abs(uv.x - edge) / .16, 2.0));
  float shape = sin((uv.y - baseline) / capUV * 6.2831853 + 1.2);
  float bend = .07 * nearEdge * shape * smoothstep(0.0, .12, p) * (1.0 - smoothstep(.88, 1.0, p));
  float a = word(wordA, uv + vec2(p * .30 + bend, 0.0));
  float b = word(wordB, uv + vec2(-(1.0 - p) * .22 + bend, 0.0));

  vec2 fromCenter = (uv - vec2(.51, .475)) * vec2(1.55, 1.05);
  float halo = exp(-dot(fromCenter, fromCenter) * 8.2);
  float horizon = exp(-abs(uv.y - .465) * 7.0) * exp(-pow((uv.x - .52) * 1.5, 2.0));
  vec3 cold = vec3(.0034, .0094, .027) + vec3(.009, .032, .084) * halo + vec3(.004, .018, .042) * horizon;
  vec3 hot = vec3(.026, .0044, .011) + vec3(.123, .009, .033) * halo + vec3(.045, .0045, .013) * horizon;
  vec3 base = mix(cold, hot, red);
  vec2 pixel = vec2(uv.x, documentY) * viewport;
  float mesh = grid(pixel - .5, max(44., viewport.x / 16.0)) * (.35 + halo * .65);
  base += mesh * mix(vec3(.012, .021, .046), vec3(.041, .013, .021), red) * .55;
  float slim = smoothstep(.04, .22, uv.x) * (1.0 - smoothstep(.79, .97, uv.x));
  float arcs = orbit(uv, vec2(.5, .49), vec2(.441, .302)) * .72;
  arcs += orbit(uv, vec2(.5, .49), vec2(.354, .243)) * .42;
  base += (arcs * slim) * mix(vec3(.025, .048, .097), vec3(.092, .024, .036), red);
  float noise = fract(sin(dot(pixel, vec2(12.9898,78.233))) * 43758.5453);
  base += (noise - .5) * .00095;

  float vertical = smoothstep(.28, .72, uv.y);
  vec3 silver = mix(vec3(.42, .558, .725), vec3(.921, .953, .994), vertical);
  vec3 frost = mix(vec3(.856, .524, .602), vec3(1.0, .951, .968), vertical);
  float opacity = mix(a, b, blend);
  vec3 outgoing = mix(base, mix(silver, frost, red), opacity);
  float blendIntoNextPanel = smoothstep(0.0, .158, uv.y);
  gl_FragColor = vec4(outgoing, blendIntoNextPanel);
  #include <colorspace_fragment>
  gl_FragColor.rgb *= gl_FragColor.a;
}
`;

function makeWordTexture(width, height, dpr, portrait, title, artwork) {
  const canvas = Object.assign(document.createElement('canvas'), {
    width: Math.round(width * dpr), height: Math.round(height * dpr),
  });
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.font = '100px Anton';
  ctx.textAlign = 'left';
  const bounds = ctx.measureText(title);
  const inkWidth = bounds.actualBoundingBoxLeft + bounds.actualBoundingBoxRight;
  const capHeight = bounds.actualBoundingBoxAscent + bounds.actualBoundingBoxDescent;
  const targetWidth = Math.min(width * (portrait ? .9 : .875), height * (portrait ? 1.24 : 1.7));
  const preferredCap = portrait
    ? Math.min(width * (title === 'RED BULL' ? .269 : .176), height * .22)
    : Math.min(height * .398, width * (title === 'RED BULL' ? .247 : .198));
  const targetCap = Math.min(preferredCap, artwork.capLimit);
  const baseline = artwork.center + targetCap / 2 - bounds.actualBoundingBoxDescent * targetCap / capHeight;
  ctx.translate((width - targetWidth) / 2, baseline);
  ctx.scale(targetWidth / inkWidth, targetCap / capHeight);
  ctx.fillStyle = '#fff';
  ctx.fillText(title, bounds.actualBoundingBoxLeft, 0);
  return { texture: new THREE.CanvasTexture(canvas), cap: targetCap / height, baseline: 1 - baseline / height };
}

function studio(renderer, scene) {
  const room = new THREE.Scene();
  room.background = new THREE.Color().setRGB(.055, .065, .083);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rectangles = [
    [-1.4, 3.0, 4.2, 6.2, 1.59, 0xfff5f0, 3.0],
    [-.5, 1.54, 4.6, 7.1, .24, 0xfefbff, 3.6],
    [1.8, -1.85, 4.3, 5.7, .49, 0xc3d3ed, 2.9],
    [4.15, .65, 2.0, .98, 4.9, 0xecf5ff, 2.8],
    [-4.45, -.15, .8, .85, 4.0, 0xaab9d3, 1.5],
    [.8, 3.2, -3.5, 4.8, .6, 0xf4e8ee, 2.5],
    [1.55, -.25, -4.4, 5.0, 2.15, 0xbdd0e9, .67],
    [0, -3.1, 1.7, 7.6, 2.33, 0x151824, .13],
  ];
  for (const [x, y, z, w, h, color, intensity] of rectangles) {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    card.position.set(x, y, z);
    card.lookAt(0, 0, 0);
    room.add(card);
  }
  scene.environment = pmrem.fromScene(room, .009).texture;
  for (const card of room.children) {
    card.geometry.dispose();
    card.material.dispose();
  }
  pmrem.dispose();

  const key = new THREE.DirectionalLight(0xf9edee, 1.65);
  key.position.set(-2, 4, 5);
  const rim = new THREE.DirectionalLight(0x829ffa, 1.37);
  rim.position.set(4, -.8, 2.7);
  const top = new THREE.DirectionalLight(0xf8f5ff, 1.4);
  top.position.set(5, 4, -4);
  scene.add(key, rim, top, new THREE.AmbientLight(0xe2deeb, .30));
  return { key, rim, top };
}

function makeIceGeometry() {
  const geometry = new THREE.BoxGeometry(1, 1, 1, 24, 24, 24);
  const { position, normal } = geometry.attributes;
  const profile = new THREE.Vector3();
  const surface = new THREE.Vector3();
  const rounded = new THREE.Vector3();
  const direction = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    profile.fromBufferAttribute(position, i);
    rounded.copy(profile).clampScalar(-.355, .355);
    direction.subVectors(profile, rounded).normalize();
    surface.copy(rounded).addScaledVector(direction, .145);
    const { x, y, z } = surface;
    const warp = .019 * Math.sin(x * 6 + y * 7 - z * 5)
      + .010 * Math.sin(x * 13 - y * 10 + z * 9)
      + .004 * Math.sin(x * 32 + y * 19 + z * 27);
    surface.addScaledVector(direction, warp);
    position.setXYZ(i, surface.x + y * .13, surface.y - z * .055, surface.z + x * .072);
    direction.set(
      direction.x + .14 * Math.sin(y * 14 + z * 12),
      direction.y + .11 * Math.sin(x * 16 + z * 11),
      direction.z + .13 * Math.cos(x * 15 - y * 12),
    ).normalize();
    normal.setXYZ(i, direction.x, direction.y, direction.z);
  }
  return geometry;
}

function makeDropletGeometry() {
  const geometry = new THREE.SphereGeometry(.5, 48, 28);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i);
    const y = points.getY(i);
    const z = points.getZ(i);
    const taper = 1 - .29 * y - .38 * Math.max(y, 0) ** 2;
    points.setXYZ(i, x * taper + .053 * Math.sin(y * 3), y + .06 * x, z * taper * (1 - .09 * x));
  }
  geometry.computeVertexNormals();
  return geometry;
}

function frostTexture() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const waves = Math.sin(x * .28 + Math.cos(y * .17) * 4)
        + Math.cos(y * .41 + Math.sin(x * .13) * 2.5);
      const grain = ((x * 127 + y * 379 + (x * y) % 83) % 53) / 53;
      const value = 170 + 21 * waves + 26 * grain;
      image.data.set([value, value, value, 255], (y * canvas.width + x) * 4);
    }
  }
  ctx.putImageData(image, 0, 0);
  return new THREE.CanvasTexture(canvas);
}

function createOrnaments(scene) {
  const ice = new THREE.MeshPhysicalMaterial({
    color: '#fbfdff', roughness: .13, metalness: 0, transmission: .985,
    thickness: .59, ior: 1.309, attenuationColor: new THREE.Color('#e8f1f8'),
    attenuationDistance: 500, envMapIntensity: 1.04, clearcoat: .065, clearcoatRoughness: .07,
  });
  ice.bumpMap = frostTexture();
  ice.bumpScale = .009;
  ice.roughnessMap = ice.bumpMap;
  const water = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', metalness: 0, roughness: .019, ior: 1.333,
    transmission: 1, thickness: .48, envMapIntensity: 1.12,
  });
  const ribbon = new THREE.MeshPhysicalMaterial({
    color: '#2f62c3', metalness: .63, roughness: .28, clearcoat: .85, side: THREE.DoubleSide,
  });
  const iceGeometry = makeIceGeometry();
  const dropletGeometry = makeDropletGeometry();
  const bubbleGeometry = new THREE.SphereGeometry(1, 8, 6);
  const bubbleMaterial = new THREE.MeshStandardMaterial({ color: '#a7b9c5', roughness: .34 });
  const ribbonGeometry = new THREE.PlaneGeometry(1.8, .13, 26, 3);
  const points = ribbonGeometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), y = points.getY(i);
    points.setXYZ(i, x, y * Math.cos(x * 2.7) + x * x * .35, Math.sin(x * 3) * .22 + y * Math.sin(x * 2.7));
  }
  ribbonGeometry.computeVertexNormals();
  const geometry = [iceGeometry, dropletGeometry, iceGeometry, ribbonGeometry];
  const materials = [ice, water, ice, ribbon];
  const shapes = [
    [0,.176,.344,63,0], [0,.839,.588,74,0], [0,.771,.287,26,2], [0,.22,.656,27,1],
    [0,.692,.36,13,1], [0,.109,.47,21,2], [0,.909,.372,26,1], [0,.81,.749,80,3],
    [0,.266,.295,11,1], [0,.735,.673,15,1], [0,.102,.605,9,1], [0,.626,.266,13,2],
    [1,.388,.25,60,0], [1,.814,.277,60,3], [1,.225,.68,31,2], [1,.871,.557,45,0],
    [1,.739,.22,18,1], [1,.155,.517,22,1], [1,.678,.76,26,2], [1,.904,.765,18,1],
    [2,.353,.711,55,0], [2,.575,.206,22,1], [2,.88,.728,51,0], [2,.71,.72,72,3],
    [2,.29,.235,25,2], [2,.331,.77,15,1], [2,.872,.349,12,1],
    [3,.290,.60,61,0], [3,.787,.29,60,3], [3,.832,.39,41,0], [3,.14,.39,28,2],
    [3,.729,.71,11,1], [3,.193,.25,21,1], [3,.8,.731,22,2],
  ];
  const parts = shapes.map(([section, x, y, size, material], i) => {
    const mesh = new THREE.Mesh(geometry[material], materials[material]);
    if (material === 0) {
      const bubbles = new THREE.InstancedMesh(bubbleGeometry, bubbleMaterial, 15);
      const bubble = new THREE.Object3D();
      for (let j = 0; j < bubbles.count; j++) {
        const scatter = j + 7 * i;
        bubble.position.set(
          ((scatter * .618) % 1 - .5) * .56,
          ((scatter * .414) % 1 - .5) * .64,
          ((scatter * .737) % 1 - .5) * .59,
        );
        const radius = .006 + ((scatter * .293) % 1) ** 2 * .017;
        bubble.scale.set(radius, radius * 1.16, radius);
        bubble.updateMatrix();
        bubbles.setMatrixAt(j, bubble.matrix);
      }
      mesh.add(bubbles);
    }
    scene.add(mesh);
    return { mesh, section, x, y, size, material, i };
  });
  return { parts, ice, ribbon };
}

function makeShadow(scene) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const ctx = canvas.getContext('2d');
  const shadow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  shadow.addColorStop(0, '#08050adb');
  shadow.addColorStop(.53, '#08050a76');
  shadow.addColorStop(1, '#08050a00');
  ctx.fillStyle = shadow;
  ctx.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false, opacity: .62 }));
  scene.add(sprite);
  return sprite;
}

function makeParticles(scene) {
  const positions = [];
  for (let i = 0; i < 56; i++) {
    const x = ((i * .6180339) % 1 - .5) * 1.18;
    const y = ((i * .4142136) % 1 - .5) * 1.09;
    positions.push(x, y, Math.sin(i * 1.7) * 90);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 1.5, sizeAttenuation: false, color: '#bdd4ff',
    opacity: .28, transparent: true, depthWrite: false,
  }));
  scene.add(points);
  return points;
}

function createRain(scene) {
  const count = 320;
  const quad = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex(quad.index);
  geometry.setAttribute('position', quad.attributes.position);
  geometry.setAttribute('uv', quad.attributes.uv);
  const seeds = new Float32Array(count * 4);
  let state = 276491;
  for (let i = 0; i < seeds.length; i++) {
    state = (1664525 * state + 1013904223) >>> 0;
    seeds[i] = state / 4294967296;
  }
  geometry.setAttribute('drop', new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = count;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      viewport: { value: new THREE.Vector2(1, 1) },
      cameraZ: { value: 0 },
      tint: { value: new THREE.Color('#c4dcef') },
    },
    vertexShader: `
      attribute vec4 drop;
      uniform vec2 viewport;
      uniform float time;
      uniform float cameraZ;
      varying vec2 streak;
      varying float exposure;
      varying float defocus;

      void main() {
        float nearDrop = pow(drop.z, 2.0);
        float depth = mix(-610., 355., drop.z);
        float speed = mix(295., 845., nearDrop) * mix(.65, 1.34, drop.w);
        float phase = time * (.58 + .12 * drop.z) + drop.y * 6.2831853;
        float wind = .078 + .12 * drop.x + .034 * sin(phase);
        float margin = 44.;
        vec2 track = viewport + margin * 2.;
        float drift = speed * (.078 + .12 * drop.x) * time - 18. * cos(phase);
        float x = mod(drop.x * track.x + drift, track.x) - margin;
        float y = track.y - mod(drop.y * track.y + time * speed, track.y) - margin;
        vec2 direction = normalize(vec2(wind, -1.));
        vec2 across = vec2(direction.y, -direction.x);
        defocus = smoothstep(.77, .99, drop.z);
        float lengthPx = mix(5., 27., nearDrop) * mix(.57, 1.32, drop.w);
        float widthPx = mix(1.35, 3.5, defocus) * mix(.86, 1.18, drop.w);
        vec2 xy = vec2(x, y) + across * position.x * widthPx + direction * position.y * lengthPx;
        vec4 clip = projectionMatrix * vec4(0., 0., depth - cameraZ, 1.);
        gl_Position = vec4((xy / viewport * 2. - 1.) * clip.w, clip.z, clip.w);

        vec2 screenPosition = vec2(x, y) / viewport;
        float keyLight = exp(-dot((screenPosition - vec2(.67, .68)) / vec2(.32, .44),
                                  (screenPosition - vec2(.67, .68)) / vec2(.32, .44)));
        float fillLight = exp(-dot((screenPosition - vec2(.21, .47)) / vec2(.14, .33),
                                   (screenPosition - vec2(.21, .47)) / vec2(.14, .33)));
        float band = sin(screenPosition.x * 14.0 + screenPosition.y * 3.8 - time * .44);
        float squall = smoothstep(-.9, .8, band);
        float sparkle = mix(.35, 1., pow(drop.w, 1.7));
        exposure = mix(.14, .38, nearDrop) * sparkle * (.24 + .49 * keyLight + .21 * fillLight + .26 * squall);
        streak = uv;
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      varying vec2 streak;
      varying float exposure;
      varying float defocus;

      void main() {
        float x = (streak.x - .5) * mix(3.1, 2.38, defocus);
        float y = streak.y;
        float tail = smoothstep(.04, .81, y) * (1. - smoothstep(.92, 1., y));
        float capsule = exp(-x * x * 3.1) * tail;
        float head = exp(-x * x * 5. - pow(abs(y - .82) * 11., 2.)) * .23;
        gl_FragColor = vec4(tint, (capsule + head) * exposure);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const rain = new THREE.Mesh(geometry, material);
  rain.frustumCulled = false;
  rain.renderOrder = 5;
  rain.visible = false;
  scene.add(rain);
  return rain;
}

function createRefractionBackdrop(scene) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      enabled: { value: 0 },
      viewport: { value: new THREE.Vector2() },
      scroll: { value: 0 },
      base: { value: new THREE.Color() },
      wash: { value: new THREE.Color() },
      grid: { value: new THREE.Color() },
    },
    vertexShader: `
      varying vec2 st;
      void main() {
        st = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 st;
      uniform float enabled;
      uniform vec2 viewport;
      uniform float scroll;
      uniform vec3 base;
      uniform vec3 wash;
      uniform vec3 grid;

      void main() {
        if (enabled < .5) discard;
        vec2 offset = (st - vec2(.55, .47)) * vec2(1.35, 1.1);
        float light = exp(-dot(offset, offset) * 5.3);
        float cell = max(44., viewport.x / 16.);
        vec2 pixel = vec2(st.x, 1. - st.y) * viewport + vec2(0., scroll);
        vec2 gap = abs(fract((pixel - .5) / cell + .5) - .5) * cell;
        float line = 1. - smoothstep(.2, 1.02, min(gap.x, gap.y));
        gl_FragColor = vec4(mix(base, wash, light * .8) + grid * line * .25, 1.);
        #include <colorspace_fragment>
      }
    `,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  plane.frustumCulled = false;
  plane.renderOrder = -110;
  // CSS supplies the visible chapter backgrounds. The transmission pass also needs a
  // surface to sample so the clear objects can bend the chapter colors and grid.
  plane.onBeforeRender = (renderer) => {
    material.uniforms.enabled.value = Number(renderer.getRenderTarget() !== null);
  };
  scene.add(plane);
  return material.uniforms;
}

export function createStage(canvas, assets) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!context) return null;

  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.13;
  renderer.autoClear = false;
  const transition = new THREE.ShaderMaterial({
    uniforms: {
      wordA: { value: null }, wordB: { value: null },
      viewport: { value: new THREE.Vector2() }, progress: { value: 0 },
      first: { value: 0 }, second: { value: 0 }, heroShift: { value: 0 },
      capUV: { value: .4 }, baseline: { value: .3 }, heroScale: { value: 1 },
    },
    vertexShader: 'varying vec2 screenUV; void main() { screenUV = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: wipeFragment,
    depthWrite: false,
    depthTest: false,
  });
  const rectangle = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), transition);
  rectangle.frustumCulled = false;
  rectangle.renderOrder = -100;

  const scene = new THREE.Scene();
  scene.add(rectangle);
  const refracted = createRefractionBackdrop(scene);
  const camera = new THREE.PerspectiveCamera(24, 1, 1, 8000);
  const { key, rim, top } = studio(renderer, scene);
  const can = createCan(renderer, assets);
  scene.add(can.rig);
  const ornaments = createOrnaments(scene);
  const shadow = makeShadow(scene);
  const particles = makeParticles(scene);
  const rain = createRain(scene);
  const rainUniforms = rain.material.uniforms;

  let width = 0, height = 0, portrait = false, length = 0;
  let titles = [], panelLayout = [];

  function resize(w, h, isPortrait, canLength, panels, artwork) {
    width = w;
    height = h;
    portrait = isPortrait;
    length = canLength;
    panelLayout = panels;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.position.z = h / 2 / Math.tan(THREE.MathUtils.degToRad(12));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    transition.uniforms.viewport.value.set(w, h);
    transition.uniforms.heroScale.value = h / panelLayout[0].height;
    refracted.viewport.value.set(w, h);
    rainUniforms.viewport.value.set(w, h);
    rainUniforms.cameraZ.value = camera.position.z;
    rain.geometry.instanceCount = Math.round(clamp(w * h / 5450, 60, 320));
    titles.forEach(({ texture }) => texture.dispose());
    titles = ['RED BULL', 'RED EDITION'].map((title) => makeWordTexture(w, Math.ceil(panelLayout[0].height), ratio, portrait, title, artwork));
  }

  function setEdition(index) {
    can.setEdition(index);
    const red = index === 1;
    refracted.base.value.set(red ? '#270e1b' : '#0e1b31');
    refracted.wash.value.set(red ? '#55243e' : '#26466c');
    refracted.grid.value.set(red ? '#d197a8' : '#789bc8');
    ornaments.ice.attenuationColor.set(red ? '#f4e9ee' : '#e8f1f8');
    ornaments.ribbon.color.set(red ? '#af2451' : '#2861aa');
    particles.material.color.set(red ? '#e4a6bd' : '#bdd4ff');
    rainUniforms.tint.value.set(red ? '#f1d6dd' : '#d3e5ed');
    rim.color.set(red ? '#e477a1' : '#8baef4');
    top.color.set(red ? '#f7d9e6' : '#f8f5ff');
  }

  function draw({ time, scroll, sc, from, to, progress, offset, visible, motion, mouse }) {
    refracted.scroll.value = scroll;
    rain.visible = Boolean(motion);
    rainUniforms.time.value = time;
    const finalTurn = smooth(2.23, 3, sc);
    const designView = smooth(1.5, 1.95, sc) * (1 - smooth(2.33, 2.9, sc));
    const zoom = lerp(1, .86, finalTurn) * (portrait ? 1 : 1 - .06 * designView);
    const yaw = -.27 - .80 * smooth(2.1, 3, sc) + mouse.x * .042;
    const tilt = .245 - .20 * smooth(0, .95, sc) + .188 * finalTurn;
    const roll = -.11 + sc * 2.15 + .025 * Math.sin(time * .85) * motion + mouse.x * .034;
    const cx = (portrait ? 0 : width * (.008 + .087 * designView)) + offset + mouse.x * 9 * motion;
    const cy = height * ((portrait ? .026 : -.011) + .052 * finalTurn) + Math.sin(time * 1.07) * 4.5 * motion + mouse.y * 7 * motion;
    can.rig.position.set(cx, cy, 40);
    const perspective = (camera.position.z - 40) / camera.position.z;
    can.rig.scale.setScalar(length / 4.549 * zoom * perspective);
    can.rig.rotation.set(0, yaw, -Math.PI / 2 + tilt + mouse.y * .023);
    can.model.rotation.y = roll;
    can.rig.visible = visible;
    can.updateWater(time, motion && visible);
    shadow.position.set(cx + length * .018, cy - length * (portrait ? .25 : .265), -240);
    shadow.scale.set(length * (.88 - .23 * smooth(2.1, 3, sc)), length * .177, 1);
    shadow.visible = visible;

    const s = width / 1440;
    for (const { mesh, section, x, y, size, material, i } of ornaments.parts) {
      const d = scroll - panelLayout[section].top;
      const screenY = y * height - d * (section ? 1.5 : 1.15);
      const fitsMobile = i % 3 === 0 && !(section === 0 && y > .62 && x < .72);
      mesh.visible = Math.abs(d) < height * .9 && screenY > -135 && screenY < height + 135 && (!portrait || fitsMobile);
      if (!mesh.visible) continue;
      const float = time * (.67 + i % 4 * .13) + i * 2.3;
      const multiplier = (portrait ? clamp(width / 700, .43, .79) : clamp(s, .55, 1.5));
      const px = (x - .5) * width + mouse.x * (8 + i % 5 * 3) * motion;
      const py = height / 2 - screenY + 6 * Math.sin(float) * motion;
      const z = i % 4 === 0 ? 130 : -145 - (i % 3) * 80;
      const k = (camera.position.z - z) / camera.position.z;
      mesh.position.set(px * k, py * k, z);
      const scale = size * k * multiplier;
      if (material === 1) mesh.scale.set(scale, scale * (1.08 + i % 4 * .12), scale * .92);
      else if (material === 2) mesh.scale.set(scale, scale * .74, scale * .61);
      else mesh.scale.setScalar(scale);
      mesh.rotation.set(i * .63 + float * .1 * motion, i * 1.19 + float * .09 * motion, i * .85 + d * .0005);
    }
    key.position.set(-2 + mouse.x * .6 + sc * .66, 4 + mouse.y * .45, 5);

    particles.scale.set(width, height, 1);
    particles.position.set(mouse.x * 9 * motion, Math.sin(time * .26) * 12 * motion, -440);
    rectangle.visible = scroll < panelLayout[0].height;
    if (rectangle.visible) {
      const u = transition.uniforms;
      u.wordA.value = titles[from].texture;
      u.wordB.value = titles[to].texture;
      u.capUV.value = titles[from].cap;
      u.baseline.value = titles[from].baseline;
      u.heroShift.value = scroll / height;
      u.progress.value = progress;
      u.first.value = from;
      u.second.value = to;
    }
    renderer.clear();
    renderer.render(scene, camera);
  }

  return { resize, draw, setEdition };
}
