import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { IMU_HEAD_ANATOMY as profile, IMU_GUIDE_CLEARANCE as gap } from '../../src/imu/imu-head-anatomy.js';
import { createHeadRelativeGuideGeometry, deriveHeadVisualMetrics, deriveGuideScreenLayout, placeGuideLabels } from '../../src/imu/imu-spatial-guides.js';

const metrics = deriveHeadVisualMetrics({min:{x:-1.519,y:-.757,z:-.729},max:{x:1.519,y:1.443,z:.729}});
test('profile identifies actual vertices of the exact shipped GLB', async () => {
  const b = await readFile(new URL('../../assets/models/imu-neutral-head.glb', import.meta.url));
  assert.equal(createHash('sha256').update(b).digest('hex'), profile.sha256);
  const n = b.readUInt32LE(12), gltf = JSON.parse(b.subarray(20,20+n));
  const a = gltf.accessors[gltf.meshes[0].primitives[0].attributes.POSITION];
  const view = gltf.bufferViews[a.bufferView];
  const offset = 28+n+(view.byteOffset||0)+(a.byteOffset||0);
  for (const [name,index] of Object.entries(profile.vertexIndices)) {
    assert.deepEqual(profile.anchors[name], [0,4,8].map(k=>b.readFloatLE(offset+index*12+k)), name);
  }
});
test('anatomical sagittal Pitch, crown Roll and front-only nonhorizontal Yaw share continuous dividers', () => {
  const g = createHeadRelativeGuideGeometry();
  const add = (p,d) => p.map((v,i)=>v+d[i]);
  const a = profile.anchors;
  for (const axis of ['pitch','roll','yaw']) assert.deepEqual(g[axis].positive.points[0],g[axis].negative.points[0]);
  assert.deepEqual(g.pitch.positive.points[0],add([0,a.eyeLevelFront[1],a.noseFront[2]],gap.pitch));
  assert.deepEqual(g.pitch.positive.points[3],add(a.chinFront,gap.pitch));
  assert.deepEqual(g.pitch.negative.points[3],add(a.foreheadFront,gap.pitch));
  for (const half of Object.values(g.pitch)) for (const p of half.points) {
    assert.equal(p[0] - gap.pitch[0], 0, 'anatomy is central sagittal; clearance is independent');
    assert.ok(Math.abs(p[0]) < Math.abs(a.leftEar[0]) / 2, 'not an outer side frame');
  }
  assert.deepEqual(g.roll.positive.points[0],add(a.crown,gap.crown));
  assert.deepEqual(g.roll.negative.points[3],add(a.leftEar,gap.leftEar));
  assert.deepEqual(g.roll.positive.points[3],add(a.rightEar,gap.rightEar));
  assert.deepEqual(g.yaw.positive.points[0],add(a.noseFront,gap.nose));
  assert.deepEqual(g.yaw.positive.points[3],add(a.leftEar,gap.leftEar));
  assert.deepEqual(g.yaw.negative.points[3],add(a.rightEar,gap.rightEar));
  assert.ok(g.yaw.positive.points[0][1] < g.yaw.positive.points[3][1]);
  for (const half of Object.values(g.yaw)) for (const p of half.points) assert.ok(p[2] >= a.leftEar[2]+gap.leftEar[2], 'never goes behind ears');
  for (const axis of ['pitch','roll','yaw']) {
    const n=g[axis].negative.points,p=g[axis].positive.points;
    for(let i=0;i<3;i++) assert.ok(Math.abs((n[1][i]-n[0][i])+(p[1][i]-p[0][i]))<1e-12,'C1 join without cusp');
  }
});
test('geometry depends on authored anatomy, not bbox or telemetry; model transform is applied once', () => {
  const g=createHeadRelativeGuideGeometry();
  const shifted=Object.fromEntries(Object.entries(profile.anchors).map(([k,p])=>[k,p.map((v,i)=>v+[1,2,3][i])]));
  const other=createHeadRelativeGuideGeometry(shifted);
  for (const axis of ['pitch','roll','yaw']) for (const direction of ['positive','negative']) {
    other[axis][direction].points.forEach((p,j)=>p.forEach((v,i)=>assert.ok(Math.abs(v-g[axis][direction].points[j][i]-[1,2,3][i])<1e-12)));
  }
  let projected=[];
  deriveGuideScreenLayout(390,480,{headMetrics:metrics,modelOffset:[1,2,3],projectPoint:p=>{projected.push(p);return {x:p[0],y:p[1]};}});
  assert.deepEqual(projected[0],g.pitch.negative.points[0].map((v,i)=>v+[1,2,3][i]));
});
test('base includes both entire halves with one move; emphasis does not replace the base', () => {
  const layout = deriveGuideScreenLayout(390,480);
  for (const guide of Object.values(layout.guides)) {
    assert.equal((guide.basePath.match(/M /g)||[]).length,1);
    assert.equal((guide.basePath.match(/L /g)||[]).length,96);
    assert.equal((guide.positivePath.match(/L /g)||[]).length,48);
    assert.equal((guide.negativePath.match(/L /g)||[]).length,48);
  }
});
test('label candidates avoid head, strokes, arrow tips and each other when nearby space exists', () => {
  const hull=[{x:120,y:100},{x:260,y:100},{x:260,y:300},{x:120,y:300}];
  const guides={
    pitch:{anchor:{x:120,y:210}, samples:[{x:120,y:210}],ends:[{x:110,y:210}]},
    roll:{anchor:{x:190,y:100},samples:[{x:190,y:100}],ends:[]},
    yaw:{anchor:{x:260,y:210},samples:[{x:260,y:210}],ends:[{x:270,y:210}]},
  };
  const labels=placeGuideLabels(guides,390,480,hull);
  assert.ok(labels.pitch.x < 90);
  assert.ok(labels.roll.y < 80);
  assert.ok(labels.yaw.x > 290);
  const previous={guides:Object.fromEntries(Object.entries(labels).map(([axis,label])=>[axis,{label}]))};
  assert.deepEqual(placeGuideLabels(guides,390,480,hull,previous),labels);
  const moved=Object.fromEntries(Object.entries(guides).map(([axis,g])=>[axis,{...g,anchor:{x:g.anchor.x+.1,y:g.anchor.y+.1}}]));
  const next=placeGuideLabels(moved,390,480,hull,previous);
  for (const axis of Object.keys(labels)) {
    assert.equal(next[axis].candidate,labels[axis].candidate);
    assert.ok(Math.hypot(next[axis].x-labels[axis].x,next[axis].y-labels[axis].y)<1);
  }
});
