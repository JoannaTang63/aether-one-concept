export const chapters = [
  { id: 'intro', label: 'Introduction', progress: 0, start: 0, end: 0.13 },
  { id: 'arrival', label: 'The form', progress: 0.20, start: 0.13, end: 0.29 },
  { id: 'design', label: 'Industrial design', progress: 0.37, start: 0.29, end: 0.46 },
  { id: 'acoustics', label: 'Inside the sound', progress: 0.54, start: 0.46, end: 0.65 },
  { id: 'immersion', label: 'Immersion', progress: 0.73, start: 0.65, end: 0.82 },
  { id: 'configure', label: 'Make it yours', progress: 0.96, start: 0.82, end: 1 },
] as const;

export type ExperienceState = {
  progress: number;
  finish: number;
  manualExplosion: number | null;
  dragX: number;
  dragY: number;
  fullscreen: boolean;
  reducedMotion: boolean;
};

export const createExperienceState = (): ExperienceState => ({
  progress: 0, finish: 0, manualExplosion: null,
  dragX: 0, dragY: 0, fullscreen: false,
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
});

export function getChapter(progress: number) {
  return chapters.findIndex((chapter, index) => progress >= chapter.start && (progress < chapter.end || index === 5));
}

export type Pose = {
  p: number; x: number; y: number; z: number;
  rx: number; ry: number; rz: number; camera: number; explosion: number; blue: number;
};

export const poses: Pose[] = [
  { p: 0, x: 0.96, y: 0.05, z: 0, rx: 0.13, ry: -0.60, rz: -0.15, camera: 6.4, explosion: 0, blue: 0 },
  { p: 0.13, x: 0.94, y: 0.02, z: -0.25, rx: 0.05, ry: -0.18, rz: -0.07, camera: 6.6, explosion: 0, blue: 0 },
  { p: 0.24, x: 0.92, y: 0.03, z: 0, rx: 0.10, ry: 5.72, rz: -0.08, camera: 6.1, explosion: 0, blue: 0 },
  { p: 0.34, x: 0.96, y: 0.08, z: 0.16, rx: -0.06, ry: 4.80, rz: 0.10, camera: 6.0, explosion: 0, blue: 0 },
  { p: 0.44, x: 0.93, y: 0.03, z: 0.10, rx: 0.16, ry: 4.97, rz: 0.13, camera: 6.0, explosion: 0, blue: 0 },
  { p: 0.48, x: 0.84, y: 0.01, z: 0, rx: 0.20, ry: 5.85, rz: -0.05, camera: 7.4, explosion: 0, blue: 0 },
  { p: 0.54, x: 0.92, y: 0.01, z: 0, rx: 0.20, ry: 5.85, rz: -0.05, camera: 7.4, explosion: 1, blue: 0 },
  { p: 0.58, x: 0.92, y: 0.01, z: 0, rx: 0.20, ry: 5.85, rz: -0.05, camera: 7.4, explosion: 1, blue: 0 },
  { p: 0.645, x: 0.96, y: 0.02, z: 0, rx: 0.10, ry: 5.70, rz: -0.18, camera: 6.7, explosion: 0, blue: 0.6 },
  { p: 0.73, x: 1.0, y: 0.08, z: 0, rx: 0.15, ry: 5.60, rz: -0.22, camera: 6.5, explosion: 0, blue: 1 },
  { p: 0.81, x: 0.96, y: 0.05, z: 0, rx: 0.22, ry: 6.02, rz: -0.1, camera: 6.5, explosion: 0, blue: 0.6 },
  { p: 0.89, x: 0.97, y: 0.02, z: 0, rx: 0.1, ry: 5.70, rz: -0.08, camera: 6.35, explosion: 0, blue: 0 },
  { p: 1, x: 0.97, y: 0.02, z: 0, rx: 0.1, ry: 5.70, rz: -0.08, camera: 6.35, explosion: 0, blue: 0 },
];

export function samplePose(progress: number, target: Pose) {
  let next = poses.findIndex(pose => pose.p > progress);
  if (next < 0) next = poses.length - 1;
  const a = poses[Math.max(0, next - 1)];
  const b = poses[next];
  let t = Math.min(1, Math.max(0, (progress - a.p) / (b.p - a.p || 1)));
  t = t * t * (3 - 2 * t);
  for (const key of Object.keys(target) as (keyof Pose)[]) target[key] = a[key] + (b[key] - a[key]) * t;
}
