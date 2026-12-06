import * as THREE from 'three';

const TAU = 2 * Math.PI;
const W = 2048;
const H = 1500;
const R = .9;
const keyInk = '#d90039';

function makeRandom(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function makeMap(canvas, renderer, color = false) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  return texture;
}

function path(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fill();
}

function recolorArtwork(source, color) {
  const layer = Object.assign(document.createElement('canvas'), { width: source.width, height: source.height });
  const ctx = layer.getContext('2d');
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, layer.width, layer.height);
  return layer;
}

function cranberryShoulder(bulls) {
  const silhouette = Object.assign(document.createElement('canvas'), { width: bulls.width, height: bulls.height });
  const stamp = silhouette.getContext('2d', { willReadFrequently: true });
  stamp.drawImage(bulls, 0, 0);
  const pixels = stamp.getImageData(0, 0, silhouette.width, silhouette.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const redInk = THREE.MathUtils.smoothstep(pixels.data[i + 2] - pixels.data[i + 1], -22, 33);
    pixels.data[i + 3] *= redInk;
  }
  stamp.putImageData(pixels, 0, 0);

  const mask = Object.assign(document.createElement('canvas'), { width: W, height: 550 });
  const ctx = mask.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(486, 0);
  ctx.lineTo(1518, 0);
  ctx.bezierCurveTo(1522, 57, 1588, 81, 1604, 135);
  ctx.bezierCurveTo(1609, 195, 1508, 222, 1443, 241);
  ctx.bezierCurveTo(1311, 270, 1260, 333, 1126, 342);
  ctx.bezierCurveTo(979, 353, 924, 423, 803, 408);
  ctx.bezierCurveTo(749, 399, 707, 451, 647, 484);
  ctx.bezierCurveTo(610, 497, 566, 506, 553, 465);
  ctx.bezierCurveTo(584, 411, 576, 366, 563, 329);
  ctx.bezierCurveTo(522, 227, 530, 168, 493, 105);
  ctx.closePath();
  ctx.fill();

  ctx.globalCompositeOperation = 'destination-out';
  ctx.save();
  ctx.translate(1047, 268);
  ctx.rotate(-.19);
  ctx.drawImage(silhouette, -472, -180, 944, 360);
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
  return mask;
}

function drawCranberryLabel(ctx, sideWordmark) {
  const x = 695;
  ctx.fillStyle = '#f2edf0';
  ctx.textAlign = 'left';
  ctx.font = '800 62px Inter';
  ctx.fillText('THE', x, 521);
  ctx.save();
  ctx.translate(x - 4, 700);
  ctx.font = '850 223px Inter';
  ctx.scale(675 / ctx.measureText('RED').width, 1);
  ctx.strokeStyle = '#f9edf1';
  ctx.lineWidth = 5.6;
  ctx.lineJoin = 'round';
  ctx.strokeText('RED', 0, 0);
  ctx.restore();
  ctx.font = '600 74px Inter';
  ctx.fillText('EDITION', x, 774);

  ctx.save();
  ctx.translate(754, 1406);
  ctx.rotate(-Math.PI / 2);
  ctx.drawImage(sideWordmark, 0, -108, 573, 113);
  ctx.restore();

  ctx.fillStyle = '#f2cfa3';
  ctx.font = 'italic 65px Georgia, serif';
  ctx.fillText('Cranberry', 984, 1010);
  ctx.beginPath();
  ctx.arc(956, 1027, 11, 0, TAU);
  ctx.fill();
  ctx.fillRect(956, 1025, 460, 2.8);

  ctx.fillStyle = '#e5dadd';
  ctx.font = '500 44px Inter';
  ctx.letterSpacing = '1.2px';
  ctx.fillText('ENERGY DRINK', 791, 1234);
  ctx.letterSpacing = '0px';
  ctx.font = '34px Inter';
  ctx.fillText('250 mL', 791, 1286);
}

function buildWrap(renderer, assets, red) {
  const scale = Math.min(1.5, renderer.capabilities.maxTextureSize / W);
  const canvas = Object.assign(document.createElement('canvas'), { width: W * scale, height: H * scale });
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const metal = Object.assign(document.createElement('canvas'), { width: W / 2, height: H / 2 });
  const mctx = metal.getContext('2d');
  mctx.scale(.5, .5);
  const brushed = ctx.createLinearGradient(0, 0, 0, H);
  if (red) {
    brushed.addColorStop(0, '#a10b33');
    brushed.addColorStop(.31, '#c51240');
    brushed.addColorStop(.68, '#ab0d36');
    brushed.addColorStop(1, '#790d2b');
  } else {
    brushed.addColorStop(0, '#bbc2c9');
    brushed.addColorStop(.5, '#e5e9ed');
    brushed.addColorStop(1, '#a9b1bc');
  }
  ctx.fillStyle = brushed;
  ctx.fillRect(0, 0, W, H);
  mctx.fillStyle = red ? '#bcbcbc' : '#eaeaea';
  mctx.fillRect(0, 0, W, H);

  if (!red) {
    const blue = ctx.createLinearGradient(0, 0, 0, H);
    blue.addColorStop(0, '#143b92');
    blue.addColorStop(.36, '#1246a6');
    blue.addColorStop(.7, '#153881');
    blue.addColorStop(1, '#122c6e');
    const blueAreas = [
      [[-380, 0], [180, 0], [40, 785], [-520, 785]],
      [[644, 0], [1204, 0], [1064, 785], [504, 785]],
      [[1668, 0], [2228, 0], [2088, 785], [1528, 785]],
      [[40, 785], [504, 785], [378, 1500], [-86, 1500]],
      [[1064, 785], [1528, 785], [1402, 1500], [938, 1500]],
      [[2088, 785], [2552, 785], [2426, 1500], [1962, 1500]],
    ];
    for (const area of blueAreas) {
      ctx.fillStyle = blue;
      path(ctx, area);
      mctx.fillStyle = '#b6b6b6';
      path(mctx, area);
    }
    ctx.fillStyle = '#122f73';
    ctx.fillRect(0, 1320, W, 32);
    ctx.fillStyle = '#b9c4df';
    ctx.fillRect(0, 1352, W, 1);
  } else {
    const shoulder = cranberryShoulder(assets.bulls);
    ctx.drawImage(recolorArtwork(shoulder, '#d0d3da'), 0, 0);
    mctx.drawImage(recolorArtwork(shoulder, '#ebebeb'), 0, 0);
  }

  const rng = makeRandom(214);
  for (let i = 0; i < 7200; i++) {
    const x = rng() * W, y = rng() * H;
    ctx.fillStyle = rng() > .51 ? '#ffffff12' : '#05102118';
    ctx.fillRect(x, y, 1 + rng() * 7, .4 + rng() * 1.6);
  }

  drawFrontLabel(ctx, assets, red);
  const ink = Object.assign(document.createElement('canvas'), { width: metal.width, height: metal.height });
  const inkCtx = ink.getContext('2d');
  inkCtx.scale(.5, .5);
  drawFrontLabel(inkCtx, assets, red);
  inkCtx.globalCompositeOperation = 'source-in';
  inkCtx.fillStyle = red ? '#989898' : '#a0a0a0';
  inkCtx.fillRect(0, 0, W, H);
  mctx.drawImage(ink, 0, 0, W, H);

  for (const x of [0, W]) {
    ctx.fillStyle = red ? '#f9dfd4' : '#e5edfa';
    ctx.fillRect(x - 158, 270, 316, 560);
    ctx.fillStyle = '#142042';
    ctx.textAlign = 'center';
    ctx.font = '39px Anton';
    ctx.fillText('Nutrition Facts', x, 326);
    ctx.fillRect(x - 141, 348, 282, 9);
    ctx.font = '22px Plex';
    for (const [i, line] of ['SERVING SIZE 250 mL', 'Amount per serving', 'Calories', 'Total Fat', 'Sodium', 'Total Carbohydrate', 'Total Sugars', 'Protein'].entries()) {
      ctx.fillText(line, x, 389 + 49 * i);
      ctx.fillRect(x - 141, 401 + 49 * i, 282, i === 2 ? 4 : 1);
    }
    ctx.fillStyle = '#e4e7ed';
    ctx.fillRect(x - 140, 975, 280, 137);
    ctx.fillStyle = '#10182b';
    for (let i = -132; i < 130;) {
      const width = 1 + rng() * 4;
      ctx.fillRect(x + i, 983, width, 104);
      i += width + 3 + rng() * 4;
    }
  }
  return { map: makeMap(canvas, renderer, true), metalnessMap: makeMap(metal, renderer) };
}

function drawFrontLabel(ctx, assets, red) {
  ctx.textAlign = 'center';
  if (red) {
    drawCranberryLabel(ctx, assets.sideWordmark);
  } else {
    ctx.drawImage(assets.brand, 684, 544, 694, 157);
    ctx.drawImage(assets.bulls, 770, 727, 508, 192);
    ctx.fillStyle = keyInk;
    ctx.font = '58px Plex';
    ctx.letterSpacing = '8px';
    ctx.fillText('ENERGY DRINK', 1024, 993);
    ctx.letterSpacing = '0px';
    ctx.fillStyle = '#d3dae8';
    ctx.font = '34px Inter';
    ctx.fillText('RED BULL®  /  ORIGINAL', 1024, 1344);
    ctx.fillText('250 mL  /  8.4 FL OZ', 1024, 1414);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#bcc9ed';
    ctx.font = '28px Inter';
    ctx.fillText('With taurine.', 790, 235);
    ctx.fillText('Lightly carbonated.', 790, 276);
  }
}

function textureGrain(renderer) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(256, 256);
  const rng = makeRandom(23);
  for (let y = 0; y < 256; y++) {
    const line = rng() * 48;
    for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4;
      const value = 138 + line + rng() * 23;
      image.data.set([value, value, value, 255], i);
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = makeMap(canvas, renderer);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 5);
  return texture;
}

function lathe(points, material, offset = 0) {
  const vectors = points.map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.Mesh(new THREE.LatheGeometry(vectors, 192, offset), material);
}

const lidRadius = .644;

function lidHeight(x, z) {
  const radius = Math.hypot(x, z);
  const fingerWell = Math.exp(-(((x - .263) / .26) ** 2 + (z / .182) ** 2));
  const crown = .013 * (1 - THREE.MathUtils.smoothstep(radius, .18, .60));
  return 2.169 + crown + .015 * THREE.MathUtils.smoothstep(radius, .515, lidRadius) - .016 * fingerWell;
}

function lidPanelGeometry() {
  const radialSteps = 48;
  const angularSteps = 160;
  const vertices = [0, lidHeight(0, 0), 0];
  const uv = [.5, .5];
  const indices = [];
  for (let ring = 1; ring <= radialSteps; ring++) {
    const radius = lidRadius * ring / radialSteps;
    for (let i = 0; i < angularSteps; i++) {
      const angle = i / angularSteps * TAU;
      const x = Math.cos(angle) * radius;
      const z = -Math.sin(angle) * radius;
      vertices.push(x, lidHeight(x, z), z);
      uv.push(.5 + x / (2 * lidRadius), .5 - z / (2 * lidRadius));
      const a = 1 + (ring - 1) * angularSteps + i;
      const b = 1 + (ring - 1) * angularSteps + (i + 1) % angularSteps;
      if (ring === 1) indices.push(0, a, b);
      else {
        const c = a - angularSteps;
        const d = b - angularSteps;
        indices.push(c, a, b, c, b, d);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function lidTextures(renderer) {
  const size = 256;
  const grain = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const tangent = grain.cloneNode();
  const grainCtx = grain.getContext('2d');
  const tangentCtx = tangent.getContext('2d');
  const grainData = grainCtx.createImageData(size, size);
  const tangentData = tangentCtx.createImageData(size, size);
  const rng = makeRandom(287);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x - (size - 1) / 2;
      const v = y - (size - 1) / 2;
      const r = Math.hypot(u, v);
      const i = (y * size + x) * 4;
      const machining = 13 * Math.sin(r * 3.05) + 8 * Math.sin(r * .91);
      const value = 173 + machining + 21 * rng();
      grainData.data.set([value, value, value, 255], i);
      const strength = 194 * THREE.MathUtils.smoothstep(r, 5, 23);
      tangentData.data.set([128 + 127 * v / r, 128 + 127 * u / r, strength, 255], i);
    }
  }
  grainCtx.putImageData(grainData, 0, 0);
  tangentCtx.putImageData(tangentData, 0, 0);
  return { grain: makeMap(grain, renderer), tangent: makeMap(tangent, renderer) };
}

function lidScore(model, groove, lip) {
  const opening = new THREE.Shape();
  opening.moveTo(-.106, -.102);
  opening.bezierCurveTo(-.192, -.156, -.357, -.194, -.455, -.147);
  opening.bezierCurveTo(-.522, -.115, -.554, -.049, -.552, 0);
  opening.bezierCurveTo(-.552, .105, -.478, .16, -.39, .168);
  opening.bezierCurveTo(-.285, .181, -.166, .145, -.107, .098);
  opening.bezierCurveTo(-.06, .063, -.061, -.07, -.106, -.102);
  const points = opening.getSpacedPoints(108).slice(0, -1);
  for (const [offset, tube, material] of [[0, .0031, groove], [.016, .0035, lip]]) {
    const curvePoints = points.map(({ x, y }) => {
      const knotX = x + (x + .31) * offset * 4.8;
      const knotZ = y * (1 + offset * 6.0);
      return new THREE.Vector3(knotX, lidHeight(knotX, knotZ) + .0018, knotZ);
    });
    const curve = new THREE.CatmullRomCurve3(curvePoints, true);
    model.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 128, tube, 8, true), material));
  }
}

function addPullTab(model, face, edge, rivetMaterial) {
  const tab = new THREE.Shape();
  tab.moveTo(-.188, -.044);
  tab.bezierCurveTo(-.185, -.099, -.126, -.13, -.047, -.136);
  tab.bezierCurveTo(.049, -.143, .073, -.163, .168, -.175);
  tab.bezierCurveTo(.318, -.196, .414, -.139, .421, -.037);
  tab.bezierCurveTo(.438, .102, .350, .176, .252, .181);
  tab.bezierCurveTo(.108, .190, .071, .146, -.045, .135);
  tab.bezierCurveTo(-.156, .127, -.195, .092, -.19, .037);
  tab.closePath();

  const hole = new THREE.Path();
  hole.moveTo(.13, -.08);
  hole.bezierCurveTo(.179, -.114, .289, -.124, .334, -.075);
  hole.bezierCurveTo(.379, -.017, .353, .075, .295, .102);
  hole.bezierCurveTo(.246, .121, .176, .105, .144, .080);
  hole.bezierCurveTo(.110, .050, .094, -.051, .13, -.08);
  hole.closePath();

  const relief = new THREE.Path();
  relief.moveTo(-.091, -.054);
  relief.bezierCurveTo(-.078, -.068, -.052, -.08, -.006, -.076);
  relief.lineTo(.024, -.054);
  relief.bezierCurveTo(-.045, -.061, -.078, -.038, -.078, 0);
  relief.bezierCurveTo(-.078, .038, -.045, .058, .024, .051);
  relief.lineTo(-.006, .076);
  relief.bezierCurveTo(-.052, .08, -.078, .068, -.091, .054);
  relief.bezierCurveTo(-.116, .028, -.116, -.028, -.091, -.054);
  relief.closePath();
  tab.holes.push(hole, relief);

  const pull = new THREE.Mesh(new THREE.ExtrudeGeometry(tab, {
    depth: .011, steps: 1, curveSegments: 30, bevelEnabled: true,
    bevelThickness: .008, bevelSize: .006, bevelSegments: 4,
  }), [face, edge]);
  pull.rotation.x = -Math.PI / 2;
  pull.rotation.y = -.028;
  pull.position.y = 2.195;
  model.add(pull);

  const rivet = lathe([
    [0, 2.238], [.021, 2.238], [.034, 2.234], [.043, 2.227], [.046, 2.217],
    [.041, 2.211], [.047, 2.205], [.055, 2.198], [.055, 2.188], [.048, 2.182],
  ].reverse(), rivetMaterial);
  rivet.position.x = -.016;
  model.add(rivet);
}

function lid(model, aluminum, renderer) {
  const { grain, tangent } = lidTextures(renderer);
  const panelMaterial = aluminum.clone();
  panelMaterial.color.set('#bdc2c9');
  panelMaterial.roughness = .41;
  panelMaterial.roughnessMap = grain;
  panelMaterial.anisotropy = .47;
  panelMaterial.anisotropyMap = tangent;
  panelMaterial.envMapIntensity = .99;
  panelMaterial.bumpMap = grain;
  panelMaterial.bumpScale = .0018;
  model.add(new THREE.Mesh(lidPanelGeometry(), panelMaterial));

  const seam = aluminum.clone();
  seam.roughness = .22;
  seam.envMapIntensity = 1.22;
  const groove = new THREE.MeshStandardMaterial({
    color: '#505561', roughness: .43, metalness: .9, envMapIntensity: .86,
  });
  model.add(lathe([
    [.641, 2.183], [.651, 2.181], [.658, 2.178], [.668, 2.175],
    [.676, 2.177], [.684, 2.184], [.690, 2.200], [.695, 2.224],
    [.700, 2.240], [.707, 2.253], [.720, 2.263], [.738, 2.270],
    [.758, 2.269], [.778, 2.263], [.793, 2.250], [.803, 2.234],
    [.805, 2.218], [.802, 2.205], [.795, 2.199], [.788, 2.198],
    [.785, 2.194], [.789, 2.187], [.783, 2.182], [.768, 2.180], [.749, 2.181],
  ].reverse(), seam));
  model.add(lathe([
    [.792, 2.187], [.793, 2.196], [.793, 2.199],
  ], groove));

  const base = lathe([
    [0, -2.133], [.31, -2.140], [.48, -2.160], [.59, -2.196],
    [.65, -2.236], [.675, -2.270], [.704, -2.285], [.729, -2.29],
    [.753, -2.283], [.773, -2.274], [.792, -2.253], [.811, -2.22], [.826, -2.186],
  ], aluminum);
  model.add(base);

  lidScore(model, groove, panelMaterial);
  const tabFace = aluminum.clone();
  tabFace.color.set('#c7c8cd');
  tabFace.roughness = .305;
  tabFace.anisotropy = .15;
  tabFace.bumpMap = panelMaterial.bumpMap;
  tabFace.bumpScale = .0004;
  addPullTab(model, tabFace, seam, aluminum);
}

function makeCanWater(rig, model) {
  const geometry = new THREE.SphereGeometry(1, 22, 14);
  const material = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    metalness: 0,
    roughness: .024,
    ior: 1.333,
    transmission: 1,
    thickness: .79,
    envMapIntensity: 1.03,
  });
  // Three's volume calculation applies the can's scale. Each instance also
  // needs its own lens thickness so a fine bead bends only a few pixels.
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float dropThickness;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ndropThickness = length(instanceMatrix[2].xyz);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float dropThickness;')
      .replace('#include <transmission_fragment>', THREE.ShaderChunk.transmission_fragment
        .replace('material.thickness = thickness;', 'material.thickness = thickness * dropThickness;'));
  };

  const beads = new THREE.InstancedMesh(geometry, material, 190);
  const runoff = new THREE.InstancedMesh(geometry, material, 24);
  runoff.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  runoff.frustumCulled = false;
  runoff.visible = false;
  model.add(beads, runoff);

  const rng = makeRandom(71);
  const drop = new THREE.Object3D();
  for (let i = 0; i < beads.count; i++) {
    const angle = rng() * TAU;
    const size = .006 + rng() ** 2.25 * .034;
    const wetSide = R - size * .17;
    drop.position.set(Math.sin(angle) * wetSide, -1.91 + rng() * 3.60, Math.cos(angle) * wetSide);
    drop.rotation.y = angle;
    drop.scale.set(size, size * (.88 + rng() * .48), size * (.48 + rng() * .20));
    drop.updateMatrix();
    beads.setMatrixAt(i, drop.matrix);
  }

  const gravity = new THREE.Vector3();
  const orientation = new THREE.Quaternion();
  const radial = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const along = new THREE.Vector3();
  const across = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  let lastTime;

  function seedDrop(drop, initial) {
    drop.angle = rng() * TAU;
    drop.height = rng() * 3.24 - 1.58;
    drop.life = 2.25 + rng() * 1.9;
    drop.age = initial ? rng() * drop.life : 0;
    drop.radius = .010 + rng() ** 1.65 * .022;
    drop.flow = .21 + rng() * .50;
    drop.stretch = 2.2 + rng() * 1.55;
    return drop;
  }

  const moving = Array.from({ length: runoff.count }, () => seedDrop({}, true));

  return {
    setEdition(index) {
      beads.count = index === 1 ? 190 : 155;
      runoff.count = index === 1 ? 24 : 19;
    },
    update(time, motion) {
      runoff.visible = Boolean(motion);
      if (!motion) {
        lastTime = undefined;
        return;
      }
      const elapsed = THREE.MathUtils.clamp(time - (lastTime ?? time), 0, .056);
      lastTime = time;
      orientation.copy(rig.quaternion).multiply(model.quaternion).invert();
      gravity.set(0, -1, 0).applyQuaternion(orientation);
      for (let i = 0; i < runoff.count; i++) {
        const bead = moving[i];
        bead.age += elapsed;
        if (bead.age >= bead.life || bead.height > 1.69 || bead.height < -1.95) seedDrop(bead, false);
        tangent.set(Math.cos(bead.angle), 0, -Math.sin(bead.angle));
        const around = gravity.dot(tangent);
        const flow = bead.flow * THREE.MathUtils.smoothstep(bead.age, .10, 1.0);
        bead.angle += around * flow * elapsed / R;
        bead.height += gravity.y * flow * elapsed;
        radial.set(Math.sin(bead.angle), 0, Math.cos(bead.angle));
        tangent.set(radial.z, 0, -radial.x);
        along.copy(tangent).multiplyScalar(gravity.dot(tangent));
        along.y = gravity.y;
        if (along.lengthSq() < .0001) along.copy(tangent);
        along.normalize();
        across.crossVectors(along, radial).normalize();
        drop.quaternion.setFromRotationMatrix(basis.makeBasis(across, along, radial));

        const grow = THREE.MathUtils.smoothstep(bead.age, 0, .32);
        const drain = 1 - THREE.MathUtils.smoothstep(bead.age, bead.life - .33, bead.life);
        const nearBase = THREE.MathUtils.smoothstep(bead.height, -1.95, -1.77);
        const nearShoulder = 1 - THREE.MathUtils.smoothstep(bead.height, 1.52, 1.69);
        const size = Math.max(.0001, bead.radius * grow * drain * nearBase * nearShoulder);
        drop.position.copy(radial).multiplyScalar(R - size * .16);
        drop.position.y = bead.height;
        drop.scale.set(size, size * (1 + (bead.stretch - 1) * flow), size * .46);
        drop.updateMatrix();
        runoff.setMatrixAt(i, drop.matrix);
      }
      runoff.instanceMatrix.needsUpdate = true;
    },
  };
}

export function createCan(renderer, assets) {
  const rig = new THREE.Group();
  rig.rotation.order = 'YZX';
  const model = new THREE.Group();
  rig.add(model);

  const cranberry = { ...assets, sideWordmark: recolorArtwork(assets.brand, '#eee9ec') };
  const wraps = [buildWrap(renderer, assets, false), buildWrap(renderer, cranberry, true)];
  const grain = textureGrain(renderer);
  const printed = new THREE.MeshPhysicalMaterial({
    ...wraps[0],
    metalness: .98, roughness: .33, roughnessMap: grain, envMapIntensity: 1.24,
    anisotropy: .23, clearcoat: .64, clearcoatRoughness: .19,
    bumpMap: grain, bumpScale: .00085,
  });
  const aluminum = new THREE.MeshPhysicalMaterial({
    color: '#d2d5db', metalness: .97, roughness: .249, envMapIntensity: 1.18,
    anisotropy: .27, clearcoat: .32, clearcoatRoughness: .17,
    bumpMap: grain, bumpScale: .0016,
  });
  const shell = lathe([
    [.748, -2.23], [.784, -2.212], [.825, -2.182], [.846, -2.164],
    [.865, -2.141], [.879, -2.116], [.89, -2.086], [.897, -2.052],
    [R, -2.018], [R, -1.972], [R, 1.74], [.899, 1.803], [.895, 1.863],
    [.884, 1.916], [.866, 1.963], [.842, 2.006], [.812, 2.052],
    [.784, 2.095], [.764, 2.133], [.754, 2.16], [.751, 2.189], [.751, 2.205],
  ], printed, -Math.PI);
  const { position, uv } = shell.geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setY(i, (position.getY(i) + 2.23) / 4.435);
  model.add(shell);
  lid(model, aluminum, renderer);

  const water = makeCanWater(rig, model);

  return {
    rig, model,
    updateWater: water.update,
    setEdition(index) {
      printed.map = wraps[index].map;
      printed.metalnessMap = wraps[index].metalnessMap;
      water.setEdition(index);
    },
  };
}
