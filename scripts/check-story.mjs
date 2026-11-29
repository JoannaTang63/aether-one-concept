import assert from 'node:assert/strict';
import { chapters, getChapter, poses, samplePose } from '../src/animation/story.ts';

const forward = [];
for (let index = 0; index <= 1000; index++) {
  const pose = { ...poses[0] };
  samplePose(index / 1000, pose);
  assert.ok(Object.values(pose).every(Number.isFinite));
  assert.ok(pose.explosion >= 0 && pose.explosion <= 1);
  assert.ok(pose.blue >= 0 && pose.blue <= 1);
  forward.push(pose);
}
for (let index = 1000; index >= 0; index--) {
  const pose = { ...poses[0] };
  samplePose(index / 1000, pose);
  assert.deepEqual(pose, forward[index]);
}
for (const [index, chapter] of chapters.entries()) assert.equal(getChapter(chapter.progress), index);
assert.equal(getChapter(0), 0);
assert.equal(getChapter(1), 5);
assert.equal(forward[540].explosion, 1);
assert.equal(forward[645].explosion, 0);
assert.equal(forward[0].explosion, 0);
assert.equal(forward[1000].explosion, 0);
console.log('PASS: 1001 reversible poses, six chapter destinations, explosion and reassembly.');
