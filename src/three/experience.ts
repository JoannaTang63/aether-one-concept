import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createHeadphones } from './product';
import { type ExperienceState, poses, samplePose } from '../animation/story';

export function createExperience(
  canvas: HTMLCanvasElement,
  state: ExperienceState,
  hotspots: () => (HTMLElement | null)[],
  onReady: () => void,
  onError: () => void,
) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.info.autoReset = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
  camera.position.set(0, 0, 6.4);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.025);
  scene.environment = environment.texture;
  scene.environmentIntensity = 1.0;
  room.dispose();
  pmrem.dispose();

  const model = createHeadphones();
  scene.add(model.group);
  const key = new THREE.DirectionalLight(0xf4f5f7, 3.8);
  key.position.set(-3, 5, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -4;
  key.shadow.camera.right = 4;
  key.shadow.camera.top = 4;
  key.shadow.camera.bottom = -4;
  key.shadow.normalBias = 0.025;
  const shadowGeometry = new THREE.PlaneGeometry(20, 20);
  const shadowMaterial = new THREE.ShadowMaterial({ opacity: 0.20 });
  const shadowPlane = new THREE.Mesh(shadowGeometry, shadowMaterial);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -1.5;
  shadowPlane.receiveShadow = true;
  shadowPlane.castShadow = false;
  scene.add(shadowPlane);
  const planeFilter = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicMaterial({ visible: false }));
  planeFilter.position.copy(shadowPlane.position);
  planeFilter.rotation.copy(shadowPlane.rotation);
  planeFilter.updateMatrixWorld();
  const filterList: THREE.Object3D[] = [planeFilter, shadowPlane];
  const fill = new THREE.DirectionalLight(0x9cbdce, 1.8);
  fill.position.set(4, 0.5, 2);
  const rim = new THREE.DirectionalLight(0xb1d8ea, 3.0);
  rim.position.set(1, 3, -3);
  const sweep = new THREE.SpotLight(0xffffff, 24, 15, 0.25, 0.8, 1.1);
  sweep.position.set(3, 4, 4);
  scene.add(key, fill, rim, sweep, sweep.target);

  const halo = new THREE.Group();
  const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x5c99ba, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false });
  const ringGeometry = new THREE.RingGeometry(1.47, 1.474, 64);
  const ring = new THREE.Mesh(ringGeometry, ringMaterial);
  ring.rotation.x = -Math.PI / 2;
  halo.position.set(0.96, -1.49, 0);
  halo.add(ring);
  scene.add(halo);

  const waveGroup = new THREE.Group();
  const waveGeometry = new THREE.TorusGeometry(0.8, 0.003, 4, 48);
  const waveMaterial = new THREE.MeshBasicMaterial({ color: 0x71c9ec, transparent: true, opacity: 0, depthWrite: false });
  const waves = new THREE.InstancedMesh(waveGeometry, waveMaterial, 4);
  waves.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  waveGroup.add(waves);
  model.group.add(waveGroup);
  const waveTransform = new THREE.Object3D();
  const particleGeometry = new THREE.BufferGeometry();
  const particlePositions = new Float32Array(720 * 3);
  let seed = 24;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let index = 0; index < particlePositions.length; index += 3) {
    const angle = random() * Math.PI * 2;
    const radius = 1.5 + random() * 2.0;
    particlePositions[index] = Math.cos(angle) * radius;
    particlePositions[index + 1] = (random() - 0.5) * 3.8;
    particlePositions[index + 2] = Math.sin(angle) * radius;
  }
  particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  const particleMaterial = new THREE.PointsMaterial({ color: 0x8ed8f1, size: 0.013, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const particles = new THREE.Points(particleGeometry, particleMaterial);
  scene.add(particles);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.24, 0.35, 1.3);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let mobile = false;
  let quality = 2;
  let width = 0;
  let height = 0;
  const resize = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    mobile = width < 768;
    renderer.shadowMap.enabled = !mobile && quality > 0;
    camera.aspect = width / height;
    camera.fov = mobile ? 37 : 32;
    camera.updateProjectionMatrix();
    const dpr = Math.min(window.devicePixelRatio, mobile ? 1.5 : quality === 2 ? 1.75 : 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(dpr);
    composer.setSize(width, height);
    particleGeometry.setDrawRange(0, mobile ? 320 : 720);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const pose = { ...poses[0] };
  const projection = new THREE.Vector3();
  const anchorPosition = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const cameraDirection = new THREE.Vector3();
  const startTime = performance.now();
  let frame = 0;
  let lastTime = performance.now();
  let sampleTime = lastTime;
  let sampleFrames = 0;
  let warmupFrames = 0;
  let finish = 0;
  let explosion = 0;
  let notified = false;
  let disposed = false;
  let stalled = false;
  let reportedFps = 60;

  const draw = (now: number) => {
    if (disposed || document.hidden || stalled) return;
    const delta = Math.min((now - lastTime) / 1000, 0.06);
    lastTime = now;
    const time = (now - startTime) / 1000;
    const still = state.reducedMotion;
    samplePose(state.progress, pose);
    if (still) { pose.rx = 0.1; pose.ry = -0.6; pose.rz = -0.08; pose.camera = state.progress > 0.46 && state.progress < 0.65 ? 7.4 : 6.4; }
    const introduction = !still && state.progress < 0.025 ? Math.sin(time * 0.23) * 0.075 : 0;
    const floating = still ? 0 : Math.sin(time * 0.7) * 0.018;
    const baseX = mobile || state.fullscreen ? 0 : pose.x;
    model.group.position.set(baseX, pose.y + floating + (mobile && !state.fullscreen ? -0.05 : 0), pose.z);
    model.group.rotation.set(pose.rx + state.dragY, pose.ry + state.dragX + introduction, pose.rz);
    const narrowScale = mobile ? Math.min(state.progress > 0.82 ? 0.56 : 0.67, width / 580) : 1;
    model.group.scale.setScalar(state.fullscreen ? 1 : narrowScale);
    camera.position.z = state.fullscreen ? 6.4 : pose.camera;
    if (mobile && state.progress > 0.46 && state.progress < 0.65) camera.position.z += 0.5;
    camera.position.y = state.fullscreen ? 0 : mobile ? 0.08 : 0;
    camera.lookAt(0, state.fullscreen ? 0 : mobile ? 0.08 : 0, 0);
    finish = THREE.MathUtils.damp(finish, state.finish, 9, delta);
    model.setFinish(finish);
    const desiredExplosion = state.manualExplosion ?? pose.explosion;
    explosion = state.manualExplosion === null ? desiredExplosion : THREE.MathUtils.damp(explosion, desiredExplosion, 9, delta);
    model.setExplosion(explosion);
    rim.intensity = 3 + pose.blue * 2;
    fill.intensity = 1.8 + pose.blue;
    sweep.position.x = still ? 2 : Math.sin(time * 0.34) * 5;
    halo.position.x = baseX;
    halo.visible = !state.fullscreen && pose.explosion < 0.1;
    halo.scale.setScalar(mobile ? 0.68 : 1);
    waveGroup.visible = pose.blue > 0.05;
    for (let index = 0; index < 4; index++) {
      const cycle = still ? index % 2 / 2 : ((time * 0.24 + index / 2) % 1);
      waveTransform.position.set((index < 2 ? -1 : 1) * (1.02 + cycle * 1.7), -0.45, 0);
      waveTransform.rotation.set(0, Math.PI / 2, 0);
      waveTransform.scale.setScalar(0.55 + cycle * 1.8);
      waveTransform.updateMatrix();
      waves.setMatrixAt(index, waveTransform.matrix);
    }
    waves.instanceMatrix.needsUpdate = true;
    waveMaterial.opacity = pose.blue * 0.13;
    particleMaterial.opacity = pose.blue * 0.45;
    particles.visible = quality > 0 && pose.blue > 0.05;
    particles.position.x = baseX;
    particles.rotation.y = still ? 0 : time * 0.018;

    canvas.dataset.explosion = explosion.toFixed(3);
    canvas.dataset.finish = finish.toFixed(3);
    canvas.dataset.rotation = model.group.rotation.y.toFixed(3);
    canvas.dataset.progress = state.progress.toFixed(4);
    canvas.dataset.quality = String(quality);
    scene.updateMatrixWorld();
    model.anchors.forEach((anchor, index) => {
      const element = hotspots()[index];
      if (!element) return;
      anchor.getWorldPosition(anchorPosition);
      projection.copy(anchorPosition).project(camera);
      cameraDirection.copy(anchorPosition).sub(camera.position).normalize();
      raycaster.set(camera.position, cameraDirection);
      const hits = raycaster.intersectObjects(filterList, false);
      const anchorDistance = camera.position.distanceTo(anchorPosition);
      const occluded = hits.length > 0 && hits[0].distance < anchorDistance - 0.28;
      const visible = state.progress > 0.31 && state.progress < 0.45 && projection.z < 1 && !state.fullscreen;
      element.style.display = visible && (!occluded || mobile) ? '' : 'none';
      element.style.left = `${Math.max(32, Math.min(width - 52, (projection.x * 0.5 + 0.5) * width))}px`;
      element.style.top = `${Math.max(height * 0.27, Math.min(height - 150, (-projection.y * 0.5 + 0.5) * height))}px`;
    });

    renderer.info.reset();
    if (mobile || quality < 2 || still) renderer.render(scene, camera);
    else composer.render();
    if (!notified) { notified = true; onReady(); }
    warmupFrames++;
    sampleFrames++;
    if (now - sampleTime > 2500) {
      reportedFps = sampleFrames * 1000 / (now - sampleTime);
      canvas.dataset.fps = reportedFps.toFixed(0);
      canvas.dataset.drawCalls = String(renderer.info.render.calls);
      canvas.dataset.triangles = String(renderer.info.render.triangles);
      if (warmupFrames > 120 && reportedFps < (mobile ? 28 : 40) && quality > 0) { quality--; resize(); }
      sampleTime = now;
      sampleFrames = 0;
    }
    frame = requestAnimationFrame(draw);
  };
  const visibility = () => {
    cancelAnimationFrame(frame);
    if (!document.hidden && !stalled) {
      lastTime = performance.now();
      sampleTime = lastTime;
      sampleFrames = 0;
      frame = requestAnimationFrame(draw);
    }
  };
  const contextLost = (event: Event) => { event.preventDefault(); stalled = true; cancelAnimationFrame(frame); onError(); };
  document.addEventListener('visibilitychange', visibility);
  canvas.addEventListener('webglcontextlost', contextLost);
  frame = requestAnimationFrame(draw);
  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    document.removeEventListener('visibilitychange', visibility);
    canvas.removeEventListener('webglcontextlost', contextLost);
    model.dispose();
    environment.dispose();
    ringGeometry.dispose();
    ringMaterial.dispose();
    shadowGeometry.dispose();
    shadowMaterial.dispose();
    planeFilter.geometry.dispose();
    if (Array.isArray(planeFilter.material)) planeFilter.material.forEach(item => item.dispose());
    else planeFilter.material.dispose();
    key.shadow.dispose();
    waveGeometry.dispose();
    waveMaterial.dispose();
    waves.dispose();
    particleGeometry.dispose();
    particleMaterial.dispose();
    composer.passes.forEach(pass => pass.dispose());
    composer.dispose();
    renderer.dispose();
  };
}
