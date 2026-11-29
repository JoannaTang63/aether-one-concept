import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Contour = { x: number; y: number; z: number; power?: number };
type Motion = { object: THREE.Object3D; base: number; distance: number };
type Finish = {
  material: THREE.MeshStandardMaterial;
  dark: THREE.Color;
  light: THREE.Color;
  roughness: number;
  silverRoughness: number;
};

export function createHeadphones(): {
  group: THREE.Group;
  anchors: THREE.Object3D[];
  setExplosion(value: number): void;
  setFinish(value: number): void;
  dispose(): void;
} {
  const group = new THREE.Group();
  group.name = 'AETHER / ONE';
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.CanvasTexture>();
  const motions: Motion[] = [];
  const finishes: Finish[] = [];
  let disposed = false;

  function geometry<T extends THREE.BufferGeometry>(value: T): T {
    geometries.add(value);
    return value;
  }

  function material<T extends THREE.Material>(value: T): T {
    materials.add(value);
    return value;
  }

  function canvasTexture(
    width: number,
    height: number,
    draw: (ctx: CanvasRenderingContext2D) => void,
    color = true,
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('AETHER requires a 2D canvas context.');
    draw(ctx);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.anisotropy = 4;
    textures.add(texture);
    return texture;
  }

  let seed = 1947;
  function noise(): number {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function microTexture(woven: boolean): THREE.CanvasTexture {
    const texture = canvasTexture(256, 256, (ctx) => {
      const image = ctx.createImageData(256, 256);
      for (let y = 0; y < 256; y += 1) {
        const grain = noise() * 14;
        for (let x = 0; x < 256; x += 1) {
          const weave = ((x >> 1) + (y >> 1)) % 2 === 0;
          const shade = woven
            ? 154 + (weave ? 39 : -24) + 21 * Math.sin((x + y) * Math.PI / 2) + noise() * 18
            : 190 + grain + noise() * 27;
          const index = (y * 256 + x) * 4;
          image.data[index] = shade;
          image.data[index + 1] = shade;
          image.data[index + 2] = shade;
          image.data[index + 3] = 255;
        }
      }
      ctx.putImageData(image, 0, 0);
    }, false);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(woven ? 7 : 3, woven ? 3 : 5);
    return texture;
  }

  const brushedTexture = microTexture(false);
  const fabricTexture = microTexture(true);

  function spaced(ctx: CanvasRenderingContext2D, text: string, y: number, tracking: number): void {
    const widths = Array.from(text, (character) => ctx.measureText(character).width);
    let x = (1024 - widths.reduce((sum, width) => sum + width, 0) - (text.length - 1) * tracking) / 2;
    Array.from(text).forEach((character, index) => {
      ctx.fillText(character, x, y);
      x += (widths[index] ?? 0) + tracking;
    });
  }

  const inscription = canvasTexture(1024, 1024, (ctx) => {
    ctx.fillStyle = '#e0e8eb';
    ctx.strokeStyle = '#becdd5';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(485, 177);
    ctx.lineTo(512, 127);
    ctx.lineTo(539, 177);
    ctx.moveTo(497, 160);
    ctx.lineTo(527, 160);
    ctx.stroke();
    ctx.font = '500 84px Arial, sans-serif';
    spaced(ctx, 'AETHER', 402, 12);
    ctx.font = '300 37px Arial, sans-serif';
    spaced(ctx, 'ONE', 477, 22);
    ctx.globalAlpha = 0.55;
    ctx.fillRect(412, 564, 200, 1.5);
    ctx.globalAlpha = 0.95;
    ctx.font = '400 24px monospace';
    spaced(ctx, 'JT—01', 694, 4);
    ctx.globalAlpha = 0.6;
    ctx.font = '400 16px Arial, sans-serif';
    spaced(ctx, 'CONCEPT', 739, 7);
    ctx.globalAlpha = 1;
  });

  const earMarks = canvasTexture(512, 256, (ctx) => {
    ctx.strokeStyle = '#a6b6c4';
    ctx.fillStyle = '#d7e3eb';
    ctx.lineWidth = 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '300 99px Arial, sans-serif';
    ['L', 'R'].forEach((letter, index) => {
      const x = 128 + index * 256;
      ctx.beginPath();
      ctx.arc(x, 128, 92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillText(letter, x, 132);
    });
  });

  const grilleTexture = canvasTexture(512, 512, (ctx) => {
    ctx.strokeStyle = '#090d12';
    ctx.lineWidth = 2.4;
    for (let radius = 14; radius < 253; radius += 13) {
      ctx.beginPath();
      ctx.arc(256, 256, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.lineWidth = 1.25;
    for (let spoke = 0; spoke < 40; spoke += 1) {
      const angle = spoke / 40 * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(angle) * 9, 256 + Math.sin(angle) * 9);
      ctx.lineTo(256 + Math.cos(angle) * 254, 256 + Math.sin(angle) * 254);
      ctx.stroke();
    }
  });

  function finish(
    target: THREE.MeshStandardMaterial,
    dark: string,
    light: string,
    roughness: number,
    silverRoughness = roughness,
  ): void {
    finishes.push({ material: target, dark: new THREE.Color(dark), light: new THREE.Color(light), roughness, silverRoughness });
  }

  const shellMaterial = material(new THREE.MeshStandardMaterial({
    metalness: 0.88, roughness: 0.29, bumpMap: brushedTexture, bumpScale: 0.0006,
  }));
  finish(shellMaterial, '#262d35', '#d9e0e5', 0.29, 0.25);
  const bandMaterial = material(new THREE.MeshStandardMaterial({
    metalness: 0.92, roughness: 0.26, bumpMap: brushedTexture, bumpScale: 0.0004,
  }));
  finish(bandMaterial, '#8d9ba6', '#e5eaed', 0.26, 0.23);
  const edgeMaterial = material(new THREE.MeshStandardMaterial({ metalness: 0.96, roughness: 0.2 }));
  finish(edgeMaterial, '#667581', '#c3d0d8', 0.2);
  const padMaterial = material(new THREE.MeshStandardMaterial({
    metalness: 0, roughness: 0.97, bumpMap: fabricTexture, bumpScale: 0.0025,
  }));
  finish(padMaterial, '#171b21', '#bac1c6', 0.97);
  const liningMaterial = material(new THREE.MeshStandardMaterial({
    metalness: 0, roughness: 0.95, bumpMap: fabricTexture, bumpScale: 0.0017,
  }));
  finish(liningMaterial, '#222830', '#919ca5', 0.95);
  const graphiteMaterial = material(new THREE.MeshStandardMaterial({ color: '#171f28', metalness: 0.5, roughness: 0.46 }));
  const rubberMaterial = material(new THREE.MeshStandardMaterial({ color: '#0c1219', roughness: 0.88 }));
  const copperMaterial = material(new THREE.MeshStandardMaterial({
    color: '#c78d5d', metalness: 0.88, roughness: 0.27, bumpMap: brushedTexture, bumpScale: 0.0005,
  }));
  const diaphragmMaterial = material(new THREE.MeshStandardMaterial({
    color: '#96a5b1', metalness: 0.76, roughness: 0.32,
  }));
  const glassMaterial = material(new THREE.MeshPhysicalMaterial({
    metalness: 0.12, roughness: 0.19, transparent: true, opacity: 0.46, depthWrite: false,
    ior: 1.46, clearcoat: 1, clearcoatRoughness: 0.16,
  }));
  finish(glassMaterial, '#48545f', '#aab9c4', 0.19, 0.23);
  const lightMaterial = material(new THREE.MeshStandardMaterial({
    metalness: 0.15, roughness: 0.23, emissiveIntensity: 1.2,
  }));
  finish(lightMaterial, '#92dbed', '#d7f4ff', 0.23);
  const iceDark = new THREE.Color('#53bedc');
  const iceLight = new THREE.Color('#a5def5');
  const labelMaterial = material(new THREE.MeshBasicMaterial({
    map: inscription, transparent: true, depthWrite: false, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
  const markMaterial = material(new THREE.MeshBasicMaterial({
    map: earMarks, transparent: true, depthWrite: false, toneMapped: false,
  }));
  const grilleMaterial = material(new THREE.MeshStandardMaterial({
    color: '#222c35', map: grilleTexture, alphaTest: 0.28, side: THREE.DoubleSide,
    metalness: 0.4, roughness: 0.67,
  }));

  // Profile order runs from the inner back edge around the outside to the front.
  function contourSurface(profiles: Contour[], closed = true, wovenUV = false, segments = 48): THREE.BufferGeometry {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const rings = closed ? [...profiles, profiles[0]!] : profiles;
    const starts: number[] = [];
    const centers: boolean[] = [];
    rings.forEach((profile, ring) => {
      const center = profile.x === 0 && profile.y === 0;
      starts.push(positions.length / 3);
      centers.push(center);
      for (let i = 0; i <= (center ? 0 : segments); i += 1) {
        const angle = i / segments * Math.PI * 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const exponent = 2 / (profile.power ?? 3.2);
        const x = profile.x * Math.sign(cos) * Math.pow(Math.abs(cos), exponent);
        const y = profile.y * Math.sign(sin) * Math.pow(Math.abs(sin), exponent);
        positions.push(x, y, profile.z);
        if (wovenUV) uvs.push(i / segments, ring / (rings.length - 1));
        else uvs.push(x / 0.8 + 0.5, y / 1.1 + 0.5);
      }
    });
    for (let ring = 0; ring < rings.length - 1; ring += 1) {
      const start = starts[ring]!;
      const next = starts[ring + 1]!;
      for (let i = 0; i < segments; i += 1) {
        if (centers[ring]) indices.push(start, next + i + 1, next + i);
        else if (centers[ring + 1]) indices.push(start + i, start + i + 1, next);
        else indices.push(start + i, start + i + 1, next + i, start + i + 1, next + i + 1, next + i);
      }
    }
    const result = geometry(new THREE.BufferGeometry());
    result.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    result.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    result.setIndex(indices);
    result.computeVertexNormals();
    // Weld shading across both parameter seams without changing UVs.
    const normals = result.getAttribute('normal');
    const smooth = (a: number, b: number): void => {
      const x = normals.getX(a) + normals.getX(b);
      const y = normals.getY(a) + normals.getY(b);
      const z = normals.getZ(a) + normals.getZ(b);
      const length = Math.hypot(x, y, z) || 1;
      normals.setXYZ(a, x / length, y / length, z / length);
      normals.setXYZ(b, x / length, y / length, z / length);
    };
    rings.forEach((_, ring) => {
      if (!centers[ring]) smooth(starts[ring]!, starts[ring]! + segments);
    });
    if (closed) {
      for (let i = 0; i <= segments; i += 1) smooth(starts[0]! + i, starts[rings.length - 1]! + i);
    }
    result.computeBoundingSphere();
    return result;
  }

  function roundedRing(x: number, y: number, width: number, depth: number, power = 3.2): THREE.BufferGeometry {
    const bevel = Math.min(width * 0.23, depth * 0.23);
    return contourSurface([
      { x: x - width + bevel, y: y - width + bevel, z: -depth / 2, power },
      { x: x - bevel, y: y - bevel, z: -depth / 2, power },
      { x, y, z: -depth / 2 + bevel, power },
      { x, y, z: depth / 2 - bevel, power },
      { x: x - bevel, y: y - bevel, z: depth / 2, power },
      { x: x - width + bevel, y: y - width + bevel, z: depth / 2, power },
      { x: x - width, y: y - width, z: depth / 2 - bevel, power },
      { x: x - width, y: y - width, z: -depth / 2 + bevel, power },
    ]);
  }

  function bandSweep(rx: number, ry: number, thickness: number, width: number, trim = 0, zOffset = 0): THREE.BufferGeometry {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const section: Array<[number, number]> = [];
    const radius = Math.min(thickness * 0.24, 0.01);
    for (let corner = 0; corner < 4; corner += 1) {
      const signR = corner === 0 || corner === 3 ? 1 : -1;
      const signZ = corner < 2 ? 1 : -1;
      for (let step = 0; step <= 3; step += 1) {
        const angle = (corner + step / 3) * Math.PI / 2;
        section.push([
          signR * (thickness / 2 - radius) + radius * Math.cos(angle),
          signZ * (width / 2 - radius) + radius * Math.sin(angle),
        ]);
      }
    }
    const count = section.length;
    const segments = 56;
    for (let i = 0; i <= segments; i += 1) {
      const angle = trim + (Math.PI - trim * 2) * i / segments;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const length = Math.hypot(cos / rx, sin / ry);
      for (let j = 0; j < count; j += 1) {
        const [radial, z] = section[j]!;
        positions.push(rx * cos + radial * cos / rx / length, 0.25 + ry * sin + radial * sin / ry / length, z + zOffset);
        uvs.push(i / segments * 3, j / count);
      }
    }
    for (let i = 0; i < segments; i += 1) {
      for (let j = 0; j < count; j += 1) {
        const a = i * count + j;
        const b = i * count + (j + 1) % count;
        indices.push(a, a + count, b, b, a + count, b + count);
      }
    }
    for (let end = 0; end < 2; end += 1) {
      const angle = end === 0 ? trim : Math.PI - trim;
      const center = positions.length / 3;
      positions.push(rx * Math.cos(angle), 0.25 + ry * Math.sin(angle), zOffset);
      uvs.push(0.5, 0.5);
      const start = end * segments * count;
      for (let j = 0; j < count; j += 1) {
        const a = start + j;
        const b = start + (j + 1) % count;
        if (end === 0) indices.push(center, a, b);
        else indices.push(center, b, a);
      }
    }
    const result = geometry(new THREE.BufferGeometry());
    result.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    result.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    result.setIndex(indices);
    result.computeVertexNormals();
    return result;
  }

  function mesh(parent: THREE.Object3D, shape: THREE.BufferGeometry, surface: THREE.Material, name: string, x = 0, y = 0, z = 0): THREE.Mesh {
    const object = new THREE.Mesh(shape, surface);
    object.name = name;
    object.position.set(x, y, z);
    object.castShadow = surface === bandMaterial || surface === shellMaterial || surface === padMaterial;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }

  const matrix = new THREE.Matrix4();
  const transform = new THREE.Object3D();
  function instances(parent: THREE.Object3D, shape: THREE.BufferGeometry, surface: THREE.Material, name: string, positions: ReadonlyArray<readonly [number, number, number]>, rotationY = 0): THREE.InstancedMesh {
    const object = new THREE.InstancedMesh(shape, surface, positions.length);
    object.name = name;
    positions.forEach(([x, y, z], index) => {
      transform.position.set(x, y, z);
      transform.rotation.set(0, rotationY, 0);
      transform.updateMatrix();
      matrix.copy(transform.matrix);
      object.setMatrixAt(index, matrix);
    });
    object.instanceMatrix.needsUpdate = true;
    object.castShadow = false;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }

  type Part = {
    shape: THREE.BufferGeometry;
    position?: readonly [number, number, number];
    rotation?: readonly [number, number, number];
  };

  function joined(parts: Part[], name: string): THREE.BufferGeometry {
    const transformed = parts.map(({ shape, position = [0, 0, 0], rotation = [0, 0, 0] }) => {
      const copy = shape.index ? shape.toNonIndexed() : shape.clone();
      const object = new THREE.Object3D();
      object.position.set(...position);
      object.rotation.set(...rotation);
      object.updateMatrix();
      copy.applyMatrix4(object.matrix);
      return copy;
    });
    const result = mergeGeometries(transformed, false);
    transformed.forEach(entry => entry.dispose());
    if (!result) throw new Error(`Unable to combine ${name}.`);
    result.name = name;
    return geometry(result);
  }

  function moving(parent: THREE.Object3D, name: string, base: number, distance: number): THREE.Group {
    const object = new THREE.Group();
    object.name = name;
    object.position.z = base;
    parent.add(object);
    motions.push({ object, base, distance });
    return object;
  }

  mesh(group, bandSweep(0.94, 0.9775, 0.045, 0.27), bandMaterial, 'Precision titanium headband');
  mesh(group, bandSweep(0.899, 0.922, 0.062, 0.225, 0.055), liningMaterial, 'Independent woven headband lining');
  const bandRail = bandSweep(0.941, 0.9785, 0.006, 0.01, 0.014);
  mesh(group, joined([
    { shape: bandRail, position: [0, 0, 0.13] },
    { shape: bandRail, position: [0, 0, -0.13] },
  ], 'Polished headband edges'), edgeMaterial, 'Polished headband edges');

  const shellGeometry = contourSurface([
    { x: 0.286, y: 0.407, z: -0.143 },
    { x: 0.334, y: 0.468, z: -0.143 },
    { x: 0.363, y: 0.497, z: -0.125 },
    { x: 0.375, y: 0.51, z: -0.085 },
    { x: 0.375, y: 0.51, z: 0.1 },
    { x: 0.369, y: 0.504, z: 0.137 },
    { x: 0.35, y: 0.485, z: 0.163 },
    { x: 0.302, y: 0.429, z: 0.163 },
    { x: 0.286, y: 0.407, z: 0.144 },
  ]);
  const shellRim = roundedRing(0.371, 0.506, 0.009, 0.013);
  const gasketGeometry = roundedRing(0.353, 0.488, 0.047, 0.026);
  const cradleGeometry = roundedRing(0.435, 0.655, 0.032, 0.062, 2.7);
  const stemGeometry = geometry(new RoundedBoxGeometry(0.135, 0.21, 0.105, 3, 0.018));
  const stemInsetGeometry = geometry(new RoundedBoxGeometry(0.055, 0.123, 0.006, 2, 0.002));
  const hingeGeometry = geometry(new THREE.CylinderGeometry(0.052, 0.052, 0.089, 32));
  hingeGeometry.rotateZ(Math.PI / 2);
  const screwGeometry = geometry(new THREE.CylinderGeometry(0.019, 0.019, 0.008, 16));
  screwGeometry.rotateX(Math.PI / 2);
  const slotGeometry = geometry(new RoundedBoxGeometry(0.021, 0.003, 0.002, 1, 0.0008));
  const ventGeometry = geometry(new RoundedBoxGeometry(0.032, 0.003, 0.013, 1, 0.001));
  const lightGeometry = roundedRing(0.357, 0.491, 0.0065, 0.009);
  const panelGeometry = contourSurface([
    { x: 0, y: 0, z: -0.014 },
    { x: 0.326, y: 0.458, z: -0.014 },
    { x: 0.345, y: 0.477, z: -0.009 },
    { x: 0.35, y: 0.482, z: 0 },
    { x: 0.345, y: 0.477, z: 0.009 },
    { x: 0.326, y: 0.458, z: 0.014 },
    { x: 0, y: 0, z: 0.014 },
  ], false);
  const labelGeometry = geometry(new THREE.PlaneGeometry(0.57, 0.78));
  const baffleGeometry = contourSurface([
    { x: 0.211, y: 0.211, z: -0.016, power: 2 },
    { x: 0.31, y: 0.434, z: -0.016 },
    { x: 0.332, y: 0.456, z: -0.004 },
    { x: 0.332, y: 0.456, z: 0.018 },
    { x: 0.211, y: 0.211, z: 0.018, power: 2 },
  ]);
  const coilGeometry = geometry(new THREE.TorusGeometry(0.198, 0.005, 6, 48));
  const surroundGeometry = geometry(new THREE.TorusGeometry(0.181, 0.014, 8, 48));
  const diaphragmGeometry = contourSurface([
    { x: 0, y: 0, z: -0.056, power: 2 },
    { x: 0.045, y: 0.045, z: -0.052, power: 2 },
    { x: 0.135, y: 0.135, z: -0.031, power: 2 },
    { x: 0.17, y: 0.17, z: -0.009, power: 2 },
    { x: 0.182, y: 0.182, z: -0.005, power: 2 },
    { x: 0.182, y: 0.182, z: 0.007, power: 2 },
    { x: 0, y: 0, z: 0.007, power: 2 },
  ], false);
  const grilleGeometry = geometry(new THREE.CircleGeometry(0.211, 48));
  const padProfiles: Contour[] = [];
  for (let i = 0; i < 16; i += 1) {
    const angle = i / 16 * Math.PI * 2;
    padProfiles.push({ x: 0.3 + 0.075 * Math.cos(angle), y: 0.435 + 0.075 * Math.cos(angle), z: 0.084 * Math.sin(angle) });
  }
  const padGeometry = contourSurface(padProfiles, true, true, 64);
  const padSeam = roundedRing(0.372, 0.507, 0.0022, 0.004);
  const buttonGeometry = geometry(new RoundedBoxGeometry(0.037, 0.089, 0.008, 3, 0.004));
  const topAnchor = new THREE.Object3D();
  topAnchor.name = 'Headband anchor';
  topAnchor.position.set(0, 1.25, 0.12);
  group.add(topAnchor);
  const pivotAnchor = new THREE.Object3D();
  pivotAnchor.name = 'Right pivot anchor';
  const padAnchor = new THREE.Object3D();
  padAnchor.name = 'Right cushion anchor';
  const anchors = [topAnchor, pivotAnchor, padAnchor];

  for (const side of [-1, 1] as const) {
    const ear = new THREE.Group();
    ear.name = side < 0 ? 'Left suspension' : 'Right suspension';
    ear.position.set(side * 0.94, -0.48, 0);
    ear.rotation.y = side * Math.PI / 2;
    group.add(ear);

    mesh(ear, joined([
      { shape: cradleGeometry, position: [0, -0.065, -0.055] },
      { shape: stemGeometry, position: [0, 0.685, 0] },
      { shape: screwGeometry, position: [-0.452, -0.035, -0.055], rotation: [0, Math.PI / 2, 0] },
      { shape: screwGeometry, position: [0.452, -0.035, -0.055], rotation: [0, Math.PI / 2, 0] },
    ], 'Yoke terminals and captive screws'), bandMaterial, 'Yoke terminals and captive screws');
    mesh(ear, joined([
      { shape: hingeGeometry, position: [-0.407, -0.035, -0.055] },
      { shape: hingeGeometry, position: [0.407, -0.035, -0.055] },
    ], 'Dual machined trunnions'), edgeMaterial, 'Dual machined trunnions');
    mesh(ear, joined([
      { shape: stemInsetGeometry, position: [0, 0.69, 0.054] },
      { shape: slotGeometry, position: [-0.457, -0.035, -0.055], rotation: [0, Math.PI / 2, 0] },
      { shape: slotGeometry, position: [0.457, -0.035, -0.055], rotation: [0, Math.PI / 2, 0] },
    ], 'Terminal inlay and pivot slots'), graphiteMaterial, 'Terminal inlay and pivot slots');

    const shell = moving(ear, 'Anodized acoustic housing', 0, 0.045);
    mesh(shell, shellGeometry, shellMaterial, 'Superelliptic unibody shell');
    mesh(shell, joined([
      { shape: shellRim, position: [0, 0, 0.133] },
      { shape: buttonGeometry, position: [-0.373, -0.105, 0.022], rotation: [0, -Math.PI / 2, 0] },
    ], 'Diamond-cut perimeter and control'), edgeMaterial, 'Diamond-cut perimeter and control');
    mesh(shell, gasketGeometry, rubberMaterial, 'Cushion mounting gasket', 0, 0, -0.151);
    const vents: Part[] = [];
    for (let i = 0; i < 7; i += 1) vents.push({ shape: ventGeometry, position: [(i - 3) * 0.044, -0.5085, 0.012] });
    mesh(shell, joined(vents, 'Underside acoustic vents'), graphiteMaterial, 'Underside acoustic vents');

    const light = moving(shell, 'Ice-blue light seal', 0.174, 0.51);
    const lightMesh = mesh(light, lightGeometry, lightMaterial, 'Continuous narrow light guide');
    lightMesh.castShadow = false;
    const plate = moving(shell, 'Smoked outer faceplate', 0.20, 0.875);
    mesh(plate, panelGeometry, glassMaterial, 'Optical smoked cover');
    mesh(plate, labelGeometry, labelMaterial, 'AETHER / ONE · JT—01 · CONCEPT', 0, 0, 0.016);

    const driver = moving(shell, 'Dynamic driver assembly', -0.03, -0.23);
    mesh(driver, joined([
      { shape: baffleGeometry },
      { shape: surroundGeometry, position: [0, 0, -0.005] },
    ], 'Acoustic carrier and diaphragm surround'), graphiteMaterial, 'Acoustic carrier and diaphragm surround');
    instances(driver, coilGeometry, copperMaterial, 'Copper voice-coil windings', [[0, 0, -0.012], [0, 0, -0.002], [0, 0, 0.008]]);
    mesh(driver, diaphragmGeometry, diaphragmMaterial, 'Domed titanium diaphragm');
    mesh(driver, grilleGeometry, grilleMaterial, 'Concentric protective micro-mesh', 0, 0, -0.064);
    const fasteners = [[-0.256, 0.337, -0.019], [0.256, 0.337, -0.019], [-0.256, -0.337, -0.019], [0.256, -0.337, -0.019]] as const;
    instances(driver, screwGeometry, edgeMaterial, 'Driver carrier fasteners', fasteners);
    const markGeometry = geometry(new THREE.PlaneGeometry(0.116, 0.116));
    const uv = markGeometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * 0.5 + (side > 0 ? 0.5 : 0));
    const mark = mesh(driver, markGeometry, markMaterial, side < 0 ? 'L inner marking' : 'R inner marking', 0, 0.315, -0.019);
    mark.rotation.y = Math.PI;

    const cushion = moving(shell, 'Woven memory-foam cushion', -0.244, -0.49);
    mesh(cushion, joined([
      { shape: padGeometry },
      { shape: padSeam, position: [0, 0, -0.015] },
    ], 'Volumetric fabric cushion and seam'), padMaterial, 'Volumetric fabric cushion and seam');

    if (side > 0) {
      pivotAnchor.position.set(-0.457, -0.035, -0.055);
      ear.add(pivotAnchor);
      padAnchor.position.set(-0.295, 0.065, -0.079);
      cushion.add(padAnchor);
    }
  }

  function unit(value: number): number {
    return Number.isNaN(value) ? 0 : THREE.MathUtils.clamp(value, 0, 1);
  }

  function setExplosion(value: number): void {
    if (disposed) return;
    const amount = unit(value);
    for (const motion of motions) motion.object.position.z = motion.base + motion.distance * amount;
    group.updateMatrixWorld(true);
  }

  function setFinish(value: number): void {
    if (disposed) return;
    const amount = unit(value);
    for (const entry of finishes) {
      entry.material.color.lerpColors(entry.dark, entry.light, amount);
      entry.material.roughness = THREE.MathUtils.lerp(entry.roughness, entry.silverRoughness, amount);
    }
    lightMaterial.emissive.lerpColors(iceDark, iceLight, amount);
    lightMaterial.emissiveIntensity = THREE.MathUtils.lerp(1.2, 0.8, amount);
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    geometries.forEach((entry) => entry.dispose());
    materials.forEach((entry) => entry.dispose());
    textures.forEach((entry) => entry.dispose());
    group.traverse((object) => {
      if (object instanceof THREE.InstancedMesh) object.dispose();
    });
    anchors.forEach((anchor) => anchor.removeFromParent());
    group.clear();
    geometries.clear();
    materials.clear();
    textures.clear();
    motions.length = 0;
    finishes.length = 0;
  }

  setFinish(0);
  setExplosion(0);
  return { group, anchors, setExplosion, setFinish, dispose };
}
