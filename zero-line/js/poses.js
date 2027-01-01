// Motion library. Shahar: compact boxer, tired, economical. Glared: broken marionette. Lamplighter: slow, hauling dead weight.
import {P, sample, N} from './rig.js';
const S = Math.sin, C = Math.cos, TAU = Math.PI * 2;
// ---------- Shahar
const idle = P({hip: [0, -.025, 0], hl: [.14, -.93, .16], hr: [.14, -.93, .16], spine: [4, 0, 0], head: [5, 0, 0]});
const guard = P({hip: [0, -.11, 0], rot: [4, -28, 0], spine: [10, -6, 0], head: [-6, 30, 0], hl: [-.02, -.12, .62], el: [.5, -1, -.2], hr: [-.12, -.16, .42], er: [.55, -1, -.1], fl: [.06, 0, .27], flr: [0, 2], fr: [.16, .0, -.27], frr: [22, 38], grip: [1, 1], clav: [2, 2]});
const g = o => P(o, guard);
const jab = g({hip: [.03, -.13, .12], rot: [6, -44, 0], spine: [8, -20, 0], head: [-6, 58, 0], hl: [-.16, .0, .99], el: [.9, -.5, 0], hr: [-.1, -.1, .36], fl: [.06, 0, .42], clav: [5, 0]});
const crossW = g({rot: [2, -40, 0], spine: [6, -18, 0], head: [-4, 52, 0], hr: [.06, -.2, .2], hip: [0, -.13, -.04]});
const cross = g({hip: [-.02, -.15, .2], rot: [10, 34, 0], spine: [14, 26, 0], head: [-10, -52, 0], hr: [-.22, .04, .98], er: [.9, -.5, 0], hl: [-.02, -.1, .34], fl: [.08, 0, .46], fr: [.14, 0, -.22], frr: [48, 20], clav: [0, 6]});
const hookW = g({hip: [-.03, -.2, .06], rot: [8, 46, 4], spine: [10, 26, 6], head: [-6, -60, 0], hl: [.42, -.42, .22], el: [1, -.2, -.6], hr: [-.1, -.1, .36], fl: [.1, 0, .32], fr: [.14, 0, -.2], frr: [30, 10]});
const hook = g({hip: [.03, -.1, .18], rot: [0, -42, -4], spine: [-4, -34, -6], head: [6, 64, 0], hl: [-.52, .3, .62], el: [1, -.35, .2], hr: [-.1, -.12, .34], fl: [.1, 0, .42], fr: [.16, 0, -.2], frr: [34, 30], clav: [14, 0]});
const heavyW = g({hip: [-.02, -.24, -.12], rot: [6, -66, 0], spine: [8, -34, 4], head: [-4, 84, 0], hr: [.52, -.1, -.42], er: [.4, -.6, -1], hl: [-.1, -.02, .66], fl: [.06, 0, .3], fr: [.2, 0, -.36], frr: [10, 50]});
const heavy = g({hip: [0, -.2, .34], rot: [18, 46, 0], spine: [20, 30, -4], head: [-20, -68, 0], hr: [-.16, .02, 1], er: [1, -.2, 0], hl: [.3, -.5, -.1], el: [.5, -.3, -1], fl: [.08, 0, .66], fr: [.14, .02, -.24], frr: [62, 14], clav: [0, 10]});
const launchW = g({hip: [0, -.36, .02], rot: [20, 36, 0], spine: [18, 26, 4], head: [-18, -54, 0], hr: [.28, -.86, -.1], hl: [-.02, -.06, .4]});
const launch = g({hip: [0, .04, .2], rot: [-10, 24, 0], spine: [-16, 18, 0], head: [-4, -30, 0], hr: [-.2, .74, .58], er: [.8, -.6, .4], hl: [.12, -.6, .1], fl: [.07, 0, .34], flr: [24, 6], fr: [.12, .1, -.08], frr: [40, 10], clav: [0, 20]});
const spinK = g({hip: [0, .02, .16], rot: [-4, 0, 16], spine: [0, -20, 8], head: [0, 30, 0], hl: [.3, -.3, .3], hr: [.5, -.5, -.2], fl: [.02, 0, .16], flr: [14, 30], fr: [.3, .98, .78], frr: [-10, 60]});
const spinT = g({hip: [0, -.12, .08], rot: [6, 0, 0], fr: [.12, .32, .0], frr: [30, 20], hl: [.1, -.25, .4], hr: [.2, -.4, .2]});
const tuck = P({hip: [0, -.42, 0], rot: [40, 0, 0], spine: [56, 0, 0], head: [34, 0, 0], hl: [.02, -.62, .5], hr: [.02, -.62, .5], fl: [.1, .22, .22], flr: [20, 4], fr: [.1, .2, .12], frr: [24, 4], grip: [.6, .6]});
const crouch = P({hip: [0, -.3, .02], rot: [18, 0, 0], spine: [16, 0, 0], head: [-16, 0, 0], hl: [.24, -.78, -.2], hr: [.24, -.78, -.2], fl: [.1, 0, .12], fr: [.1, 0, -.12], frr: [24, 6]});
const jumpU = P({hip: [0, .03, 0], rot: [6, 0, 0], spine: [-4, 0, 0], hl: [.5, -.2, .4], hr: [.5, -.2, .4], fl: [.1, .34, .16], flr: [30, 4], fr: [.1, .06, -.16], frr: [50, 4], grip: [.7, .7]});
const jumpD = P({hip: [0, .02, 0], rot: [10, 0, 0], spine: [6, 0, 0], head: [8, 0, 0], hl: [.72, -.08, .1], hr: [.72, -.08, .1], fl: [.12, .12, .14], flr: [10, 6], fr: [.12, .2, -.12], frr: [26, 6], grip: [.4, .4]});
const hitA = g({hip: [0, -.1, -.1], rot: [-10, 10, 6], spine: [-20, 22, 6], head: [-22, 30, 8], hl: [.3, -.4, .3], hr: [.4, -.5, .1], fr: [.14, 0, -.42], frr: [20, 30]});
const hitB = g({hip: [0, -.16, -.08], rot: [16, -20, -6], spine: [30, -20, -6], head: [20, -10, -8], hl: [.1, -.5, .4], hr: [-.1, -.5, .4], fr: [.14, 0, -.4], frr: [24, 30]});
const air = P({hip: [0, -.2, 0], rot: [-50, 0, 0], spine: [20, 0, 0], head: [26, 0, 0], hl: [.6, -.1, .6], hr: [.6, -.1, .6], fl: [.14, .34, .5], flr: [-20, 8], fr: [.12, .5, .34], frr: [-20, 8]});
const lie = P({hip: [0, -.86, -.08], rot: [-84, 0, 0], spine: [0, 0, 0], head: [6, 14, 0], hl: [.62, -.6, -.1], hr: [.72, -.4, -.12], fl: [.14, .0, .92], flr: [-62, 24], fr: [.2, .0, .8], frr: [-60, 34], grip: [.35, .35]});
const sit = P({hip: [0, -.925, -.06], rot: [-22, 6, 0], spine: [26, -10, 0], head: [12, 8, 0], hl: [.42, -.72, -.42], el: [.6, .2, -1], hr: [.05, -.5, .66], fl: [.14, .0, .72], flr: [-16, 14], fr: [.12, .0, .5], frr: [0, 10], grip: [.2, .4]});
const kneel = P({hip: [0, -.55, 0], rot: [14, 0, 0], spine: [18, 0, 0], head: [-6, 0, 0], hl: [.02, -.62, .5], hr: [.18, -.86, .2], fl: [.12, 0, .36], fr: [.1, .03, -.36], frr: [66, 4], grip: [.7, 1]});
const soak = P({hip: [0, -.05, 0], rot: [-3, 0, 0], spine: [-12, 0, 0], head: [-16, 0, 0], hl: [.5, -.66, .34], el: [.4, -.4, -1], hr: [.5, -.66, .34], er: [.4, -.4, -1], grip: [.12, .12], wl: [-26, 10], wr: [-26, 10]});
const powerW = g({hip: [-.02, -.34, -.16], rot: [10, -78, 0], spine: [10, -40, 6], head: [-6, 100, 0], hr: [.5, -.34, -.5], er: [.5, .1, -1], hl: [-.2, .02, .7], fl: [.08, 0, .44], fr: [.22, 0, -.46], frr: [6, 60]});
const powerP = g({hip: [0, -.24, .5], rot: [22, 56, 0], spine: [18, 34, -4], head: [-22, -76, 0], hr: [-.14, .06, 1], er: [1, -.1, 0], hl: [.5, -.4, -.3], el: [.4, .2, -1], fl: [.1, 0, .86], fr: [.14, .02, -.2], frr: [66, 10], clav: [0, 12]});
const handUp = P({hip: [0, -.03, 0], spine: [6, 0, 0], head: [22, -8, 0], hr: [-.12, -.28, .62], er: [.6, -1, 0], hl: [.14, -.93, .14], grip: [.4, .25], wr: [-30, 20]});
const clutch = P({hip: [0, -.16, 0], rot: [12, 0, 4], spine: [24, 0, 4], head: [22, 6, 6], hr: [-.14, .3, .34], er: [.8, -.4, .6], hl: [.1, -.7, .4], grip: [.5, .4], fl: [.12, 0, .1], fr: [.12, 0, -.14], frr: [10, 14]});
const call = P({hip: [0, -.04, 0], spine: [-2, 12, 0], head: [-4, -10, 0], hr: [.2, -.86, .3], hl: [.1, -.5, .62], grip: [.3, .5]});
// ---------- Glared
const gIdle = P({hip: [0, -.1, 0], rot: [10, 0, 4], spine: [26, 0, 8], head: [-12, 6, 16], hl: [.12, -.94, .26], hr: [.2, -.9, .3], grip: [.3, .15], fl: [.12, 0, .08], fr: [.12, 0, -.12], frr: [8, 24]});
const o = k => P(k, gIdle);
const gReach = o({rot: [14, 0, 2], spine: [20, 0, 4], head: [-20, 0, 8], hl: [.1, -.28, .74], hr: [.24, -.4, .6]});
const clawW = o({hip: [0, -.18, -.08], rot: [4, -34, 0], spine: [4, -30, 0], head: [-4, 46, 0], hr: [.5, .42, -.1], er: [1, .2, -.6], hl: [.1, -.3, .5], grip: [.3, .05]});
const claw = o({hip: [0, -.2, .3], rot: [26, 30, 0], spine: [30, 30, 0], head: [-26, -44, 0], hr: [-.4, -.42, .8], hl: [.3, -.6, .1], grip: [.3, .3], fl: [.1, 0, .5], fr: [.12, .04, -.24], frr: [50, 10]});
const lungeW = o({hip: [0, -.4, -.1], rot: [26, 0, 0], spine: [26, 0, 0], head: [-36, 0, 0], hl: [.3, -.5, -.5], hr: [.3, -.5, -.5]});
const lunge = o({hip: [0, -.14, .3], rot: [46, 0, 0], spine: [10, 0, 0], head: [-44, 0, 0], hl: [.06, .1, .98], hr: [.06, .1, .98], grip: [.05, .05], fl: [.1, .2, -.1], flr: [60, 0], fr: [.12, .1, -.5], frr: [70, 0]});
const gHit = o({hip: [0, -.1, -.12], rot: [-16, 20, -8], spine: [-26, 26, -12], head: [-30, 30, -10], hl: [.6, -.3, .2], hr: [.6, -.3, .2]});
const gHit2 = o({hip: [0, -.2, -.1], rot: [24, -26, 8], spine: [40, -20, 12], head: [26, -20, 14], hl: [.3, -.7, .4], hr: [.1, -.7, .5]});
const gKneel = o({hip: [0, -.52, 0], rot: [10, 0, 0], spine: [30, 0, 10], head: [20, 10, 14], hl: [.2, -.9, .2], hr: [.3, -.86, .1], fl: [.12, .03, -.3], flr: [70, 4], fr: [.12, .03, -.34], frr: [70, 4]});
const gRise = o({hip: [0, -.02, 0], rot: [-10, 0, 0], spine: [-30, 0, 0], head: [-44, 0, 0], hl: [.66, -.4, -.1], hr: [.66, -.4, -.1], grip: [0, 0], wl: [-40, 0], wr: [-40, 0]});
// ---------- Lamplighter: post direction is in chest space, head of the lamp is +Y of the post
const lIdle = P({hip: [0, -.07, 0], rot: [4, 0, 0], spine: [13, 0, 0], head: [-6, 0, 0], hl: [.22, -.9, .2], hr: [.30, -.5, .48], er: [1, -.3, -.4], fl: [.19, 0, .06], flr: [0, 20], fr: [.19, 0, -.08], frr: [0, 22], grip: [.6, 1], post: [0, 1, -.16]});
const w = k => P(k, lIdle);
const slamW = w({hip: [0, .0, -.14], rot: [-10, -12, 0], spine: [-22, -10, 0], head: [10, 16, 0], hr: [.02, .86, .12], er: [1, .2, 0], two: 1, post: [.1, .5, -.9], fl: [.2, 0, .18], fr: [.2, 0, -.26], grip: [1, 1]});
const slam = w({hip: [0, -.34, .26], rot: [34, 6, 0], spine: [34, 6, 0], head: [-42, 0, 0], hr: [-.06, -.36, .88], two: 1, post: [0, .30, 1], fl: [.2, 0, .5], fr: [.2, .03, -.3], frr: [40, 20], grip: [1, 1]});
const sweepW = w({hip: [0, -.18, -.06], rot: [8, -56, 0], spine: [10, -40, 0], head: [-6, 84, 0], hr: [.66, -.18, -.1], er: [.6, -.6, -.6], post: [-.9, .1, -.5], hl: [-.1, -.3, .6], fl: [.22, 0, .22], fr: [.24, 0, -.24], grip: [.6, 1]});
const sweep = w({hip: [0, -.2, .14], rot: [14, 50, 0], spine: [14, 46, 0], head: [-12, -76, 0], hr: [-.34, -.1, .86], er: [1, .2, 0], post: [.5, .02, .8], hl: [.5, -.5, -.1], fl: [.22, 0, .34], fr: [.22, .02, -.26], frr: [34, 10], grip: [.6, 1]});
const thrustW = w({hip: [0, -.22, -.24], rot: [6, -50, 0], spine: [6, -22, 0], head: [-4, 66, 0], hr: [.3, -.5, -.3], er: [.6, .1, -1], two: .9, post: [-.55, .28, .9], fl: [.2, 0, .24], fr: [.24, 0, -.36], grip: [1, 1]});
const thrust = w({hip: [0, -.24, .44], rot: [16, 20, 0], spine: [12, 16, 0], head: [-16, -30, 0], hr: [-.1, -.2, .9], er: [1, -.2, 0], post: [.16, .1, 1], two: 0, hl: [.4, -.6, -.1], fl: [.2, 0, .74], fr: [.2, .03, -.26], frr: [52, 10], grip: [.6, 1]});
const roar = w({hip: [0, -.12, -.04], rot: [-8, 0, 0], spine: [-24, 0, 0], head: [-16, 0, 0], hl: [.72, -.24, .3], el: [.3, -1, -.4], hr: [.72, -.2, .3], post: [.25, 1, 0], fl: [.26, 0, .14], fr: [.26, 0, -.16], grip: [.9, 1]});
const roarW = w({hip: [0, -.3, 0], rot: [18, 0, 0], spine: [34, 0, 0], head: [16, 0, 0], hl: [.0, -.5, .5], hr: [.3, -.5, .44]});
const plant = w({hip: [0, -.16, .1], rot: [14, 0, 0], spine: [20, 0, 0], head: [-20, 0, 0], hr: [.0, -.26, .78], two: 1, post: [0, 1, .24], grip: [1, 1]});
const plantW = w({hip: [0, .01, 0], rot: [-4, 0, 0], spine: [-14, 0, 0], head: [-4, 0, 0], hr: [.0, .5, .58], two: 1, post: [0, 1, 0], grip: [1, 1]});
const lHit = w({hip: [0, -.1, -.12], rot: [-8, 14, 4], spine: [-10, 20, 6], head: [-10, 20, 6], hl: [.5, -.5, .3]});
const lKneel = w({hip: [0, -.52, 0], rot: [20, 0, 0], spine: [26, 0, 0], head: [14, 0, 0], hl: [.1, -.7, .4], hr: [.2, -.1, .68], post: [0, 1, .2], fl: [.2, 0, .4], fr: [.18, .03, -.4], frr: [66, 10]});
const lSit = w({hip: [0, -.72, -.1], rot: [-6, 0, 0], spine: [30, 0, 4], head: [16, 0, 4], hl: [.2, -.86, .34], hr: [.2, -.8, .4], fl: [.2, .0, .5], flr: [-10, 26], fr: [.2, 0, .44], frr: [-10, 30], post: [.8, .2, .6], grip: [.3, .2]});

export const POSES = {idle, guard, sit, kneel, soak, lie, handUp, clutch, call, jumpU, jumpD, crouch, air, gIdle, gReach, gKneel, lIdle, lKneel, lSit, roar, plant};
// clip: keys [time, pose, easing in]; hit = [from, to] active window; move = forward metres; next = when a combo may continue
export const CLIPS = {
  jab: {len: .36, keys: [[0, guard], [.07, jab, 'snap'], [.16, jab], [.36, guard]], hit: [.05, .13], next: .17, move: .5},
  cross: {len: .46, keys: [[0, crossW], [.06, crossW], [.13, cross, 'snap'], [.23, cross], [.46, guard]], hit: [.1, .19], next: .24, move: .7},
  hook: {len: .62, keys: [[0, guard], [.13, hookW, 'out'], [.22, hook, 'snap'], [.36, hook], [.62, guard]], hit: [.17, .28], next: .99, move: .7, spin: 0},
  spin: {len: .78, keys: [[0, guard], [.16, spinT, 'out'], [.30, spinK, 'snap'], [.44, spinK], [.58, spinT], [.78, guard]], hit: [.24, .40], next: .99, move: .9, spin: 360, spinT: [.04, .36]},
  heavy: {len: .86, keys: [[0, guard], [.28, heavyW, 'out'], [.34, heavyW], [.43, heavy, 'snap'], [.60, heavy], [.86, guard]], hit: [.37, .50], next: .62, move: 1.5},
  launch: {len: .8, keys: [[0, guard], [.2, launchW, 'out'], [.3, launch, 'snap'], [.5, launch], [.8, guard]], hit: [.23, .36], next: .99, move: .8},
  dodge: {len: .52, keys: [[0, crouch], [.1, tuck, 'out'], [.36, tuck], [.52, guard]], flip: [.04, .42]},
  hitA: {len: .42, keys: [[0, guard], [.06, hitA, 'snap'], [.16, hitA], [.42, guard]]}, hitB: {len: .42, keys: [[0, guard], [.06, hitB, 'snap'], [.16, hitB], [.42, guard]]},
  down: {len: 1.5, keys: [[0, hitA], [.12, air, 'out'], [.34, air], [.5, lie, 'in'], [.95, lie], [1.22, kneel], [1.5, guard]]},
  die: {len: 1.7, keys: [[0, hitB], [.3, clutch], [.8, kneel], [1.2, kneel], [1.7, lie, 'in']]},
  wake: {len: 3.4, keys: [[0, lie], [.5, lie], [1.5, sit], [3.4, sit]]}, stand: {len: 2.4, keys: [[0, sit], [.9, kneel], [1.3, kneel], [2.4, idle]]},
  power: {len: 1.9, keys: [[0, guard], [.35, soak, 'out'], [.62, powerW], [1.05, powerW], [1.14, powerP, 'snap'], [1.55, powerP], [1.9, guard]], hit: [1.08, 1.2], move: 3.2},
  gClaw: {len: 1.15, keys: [[0, gReach], [.42, clawW, 'out'], [.52, clawW], [.64, claw, 'snap'], [.8, claw], [1.15, gReach]], hit: [.55, .70], move: 1.3, tell: .5},
  gLunge: {len: 1.5, keys: [[0, gReach], [.5, lungeW, 'out'], [.6, lungeW], [.74, lunge, 'snap'], [.95, lunge], [1.15, gKneel, 'in'], [1.5, gIdle]], hit: [.62, .95], move: 4.2, tell: .58},
  gHit: {len: .45, keys: [[0, gIdle], [.05, gHit, 'snap'], [.16, gHit], [.45, gReach]]}, gHit2: {len: .45, keys: [[0, gIdle], [.05, gHit2, 'snap'], [.16, gHit2], [.45, gReach]]},
  gDown: {len: 1.9, keys: [[0, gHit], [.1, air, 'out'], [.3, air], [.46, lie, 'in'], [1.05, lie], [1.5, gKneel], [1.9, gReach]]},
  gDie: {len: 1.5, keys: [[0, gHit], [.35, gKneel], [.6, gKneel], [1.5, gRise]]}, gWake: {len: 1.6, keys: [[0, gKneel], [.5, gKneel], [1.1, gRise], [1.6, gReach]]},
  lSlam: {len: 2.3, keys: [[0, lIdle], [.75, slamW, 'out'], [.95, slamW], [1.1, slam, 'in'], [1.7, slam], [2.3, lIdle]], hit: [1.02, 1.16], move: 1.6, tell: .9, wave: 1.1},
  lSweep: {len: 1.9, keys: [[0, lIdle], [.55, sweepW, 'out'], [.72, sweepW], [.95, sweep, 'snap'], [1.35, sweep], [1.9, lIdle]], hit: [.74, .98], move: 1.4, tell: .7},
  lThrust: {len: 1.9, keys: [[0, lIdle], [.6, thrustW, 'out'], [.78, thrustW], [.9, thrust, 'snap'], [1.35, thrust], [1.9, lIdle]], hit: [.8, 1.0], move: 4.2, tell: .75},
  lPlant: {len: 2.6, keys: [[0, lIdle], [.8, plantW, 'out'], [1.0, plantW], [1.12, plant, 'in'], [2.1, plant], [2.6, lIdle]], tell: 1.0, ring: 1.12},
  lRoar: {len: 2.6, keys: [[0, roarW], [.6, roarW], [.95, roar, 'out'], [2.0, roar], [2.6, lIdle]]},
  lHit: {len: .5, keys: [[0, lIdle], [.06, lHit, 'snap'], [.2, lHit], [.5, lIdle]]}, lStun: {len: 3.2, keys: [[0, lHit], [.5, lKneel, 'in'], [2.5, lKneel], [3.2, lIdle]]},
  lDie: {len: 3, keys: [[0, lHit], [.7, lKneel, 'in'], [1.6, lKneel], [3, lSit]]},
};
export const at = (clip, t) => sample(new Float32Array(N), CLIPS[clip], t);
// walk / run. ph = cycle 0..1, v = m/s. Feet travel back exactly as fast as the body moves, so they do not slide.
export function gait(out, base, ph, v, k, kind) {
  out.set(base); const sp = Math.abs(v) / k, run = Math.min(1, Math.max(0, (sp - 2.2) / 2.4)), duty = .62 - run * .27, T = cadence(v, k, kind), stride = sp * T * duty, limp = kind === 'glared' ? .55 : 1;
  for (const s of [0, 1]) {
    let p = (ph + s * .5) % 1; const fi = s ? 29 : 24, r = s ? 32 : 27, lift = (.07 + run * .30) * (s ? limp : 1); let z, y, pitch;
    if (p < duty) { const u = p / duty; z = stride * (.5 - u); y = 0; pitch = u > .7 ? (u - .7) / .3 * (26 + run * 26) : u < .12 ? -(1 - u / .12) * 14 * (1 - run * .7) : 0; }
    else { const u = (p - duty) / (1 - duty), q = u * u * (3 - 2 * u); z = stride * (q - .5) + run * S(u * Math.PI) * .06; y = S(Math.min(1, u * 1.12) * Math.PI * .95) * lift * (1 - u * .25) + run * S(u * 3.14) * .12; pitch = (26 + run * 46) * (1 - u) ** 1.3 - 12 * u; if (s && limp < 1) y *= .4; }
    out[fi] = base[fi] * (1 - .25 * run); out[fi + 1] = Math.max(0, y); out[fi + 2] = z * Math.sign(v || 1) - run * .06; out[r] = pitch; out[r + 1] = 6 + 6 * (1 - run);
  }
  const a = TAU * ph, heavy = kind === 'lamp' ? 1.5 : 1;
  out[1] = base[1] - .03 * heavy - run * .075 + C(a * 2 - .6) * (.016 + run * .032) * heavy; out[0] = S(a) * (.022 - run * .01) * heavy * -1;
  out[3] += 3 + run * 13; out[4] += C(a) * (7 + run * 7); out[5] += S(a) * 2.4 * heavy; out[6] += run * 4; out[7] -= C(a) * (9 + run * 15); out[9] -= 3 + run * 12; out[10] += C(a) * (3 + run * 6);
  if (kind === 'glared') { out[5] += S(a) * 6; out[8] += S(a + 1) * 9; out[11] += S(a * 2) * 7; const sw = C(a) * .16; out[14] += sw; out[20] -= sw; }
  else if (kind === 'lamp') { out[14] += C(a) * .2; out[1] -= Math.abs(S(a)) * .02; out[18 + 2] += S(a * 2) * .03; }
  else { // arms counter-swing, elbows fold as he speeds up
    const sw = C(a) * (.34 + run * .42), f = run; out[12] = .16 - f * .1; out[18] = out[12]; out[13] = -.93 + f * .42 + Math.max(0, sw) * f * .34; out[19] = -.93 + f * .42 + Math.max(0, -sw) * f * .34; out[14] = .12 + f * .04 + sw * .9; out[20] = .12 + f * .04 - sw * .9; out[34] = out[35] = .5 + f * .4; }
  return out;
}
export const cadence = (v, k, kind) => { const sp = Math.abs(v) / k; return kind === 'lamp' ? 1.5 : Math.max(.56, 1.12 - sp * .095) * (kind === 'glared' ? 1.15 : 1); };
