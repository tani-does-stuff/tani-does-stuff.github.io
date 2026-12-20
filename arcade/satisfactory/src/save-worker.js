/* Production Line save reader (Web Worker).
   Parses a Satisfactory .sav in the browser with @etothepii/satisfactory-file-parser (MIT)
   and posts back only what the map needs: tapped nodes, node overrides, players, and the factory's
   geometry (every building's type, position, heading and full rotation, beam lengths; belt, pipe, hypertube and rail curves; power lines).
   The file never leaves the device. */
import { Parser } from '@etothepii/satisfactory-file-parser/build/parser/parser.js';
import { ByteReader } from '@etothepii/satisfactory-file-parser/build/parser/byte/byte-reader.class.js';
import { addMarkers } from './markers.js';
import { jumpStart } from './jumpstart.js';

/* readBytes copies byte by byte through JS arrays in this version; copy the slice directly so big saves fit in memory */
ByteReader.prototype.readBytes = function (count) {
  const v = this.bufferView, out = new Uint8Array(count);
  out.set(new Uint8Array(v.buffer, v.byteOffset + this.currentByte, count));
  this.currentByte += count;
  return out;
};

const PURITY = { RP_Inpure: 0, RP_Normal: 1, RP_Pure: 2 };
const NODE_TYPES = /BP_(ResourceNode|FrackingSatellite|FrackingCore)\./;
const tail = s => (typeof s === 'string' ? s.split('.').pop() : '');
const CELL = 1000; // footprint grid: 10 m
const short = tp => tail(tp);
/* heading (yaw, radians) from a quaternion */
const yaw = q => Math.atan2(2 * (q.w * q.z + q.x * q.y), 1 - 2 * (q.y * q.y + q.z * q.z));
/* rotate a local point by a quaternion, then move it to the actor */
function toWorld(q, t, v) {
  const ux = q.y * v.z - q.z * v.y, uy = q.z * v.x - q.x * v.z, uz = q.x * v.y - q.y * v.x;
  const wx = q.y * uz - q.z * uy, wy = q.z * ux - q.x * uz;
  return [t.x + v.x + 2 * (q.w * ux + wx), t.y + v.y + 2 * (q.w * uy + wy)];
}
/* line kinds: 0 belt, 1 pipe, 2 hypertube, 3 rail */
const lineKind = n => /Conveyor/.test(n) ? 0 : /Pipeline|Pipe_/.test(n) && !/Hyper/.test(n) ? 1 : /Hyper/.test(n) ? 2 : /Railroad/.test(n) ? 3 : 0;

/* write a changed copy: read the save again, edit it, and send back a new file (the original is never changed).
   Used for waypoints (markers) and for Jump-start */
function rewrite({ type, buffer, name, ...opts }) {
  try {
    const save = Parser.ParseSave(name || 'save', buffer, { onProgressCallback: p => self.postMessage({ type: 'progress', p: p * .7 }) });
    const result = type === 'markers' ? { added: addMarkers(save, opts.markers) } : { report: jumpStart(save, opts.size) };
    let head = null; const parts = [];
    Parser.WriteSave(save, h => { head = h }, c => parts.push(c));
    const all = [head, ...parts], out = new Uint8Array(all.reduce((t, a) => t + a.byteLength, 0));
    let o = 0; for (const a of all) { out.set(new Uint8Array(a.buffer || a, a.byteOffset || 0, a.byteLength), o); o += a.byteLength }
    /* read the new file back once, so a broken file is never handed out */
    Parser.ParseSave('check', out.buffer.slice(0));
    self.postMessage({ type, ...result, file: out.buffer }, [out.buffer]);
  } catch (err) {
    self.postMessage({ type: 'error', message: String(err && err.message || err) });
  }
}

self.onmessage = e => {
  if (e.data.type === 'markers' || e.data.type === 'jumpstart') return rewrite(e.data);
  const { buffer, name } = e.data;
  try {
    let last = 0;
    const save = Parser.ParseSave(name || 'save', buffer, {
      onProgressCallback: p => { if (p - last > 0.02 || p >= 1) { last = p; self.postMessage({ type: 'progress', p }); } },
    });
    const used = {}, overrides = {}, players = [], cells = new Set();
    let buildings = 0;
    /* geometry */
    const types = [], typeIx = new Map(), B = [], Q = [], X = [], L = [], LO = [], LK = [], wires = [], pos = new Map();
    const tix = n => { let k = typeIx.get(n); if (k == null) { k = types.length; types.push(n); typeIx.set(n, k) } return k };
    /* B: type, x, y, heading. Q: the full rotation (tilted pillars and beams lie on their side). X: a beam's length */
    const addB = (n, t, q, len) => { B.push(tix(n), t.x, t.y, q ? yaw(q) : 0); Q.push(q ? q.x : 0, q ? q.y : 0, q ? q.z : 0, q ? q.w : 1); X.push(len || 0) };
    for (const level of Object.values(save.levels)) {
      for (const o of level.objects) {
        const tp = o.typePath;
        if (typeof tp !== 'string') continue;
        const props = o.properties || {};
        if (NODE_TYPES.test(tp)) {
          const res = tail(props.mResourceClassOverride?.value?.pathName);
          const pur = PURITY[props.mPurityOverride?.value?.value];
          if (res || pur != null) overrides[tail(o.instanceName)] = [res ? res.replace(/^Desc_|_C$/g, '') : null, pur ?? null];
          continue;
        }
        const ref = props.mExtractableResource?.value?.pathName;
        if (ref) {
          used[tail(ref)] = { by: tail(tp).replace(/^Build_|_C$/g, ''), clock: props.mCurrentPotential?.value ?? props.mPendingPotential?.value ?? 1 };
        }
        /* foundations, walls and ramps live in the lightweight subsystem since 1.0 */
        const lw = o.specialProperties?.buildables;
        if (Array.isArray(lw)) for (const g of lw) {
          const n = short(g.typeReference?.pathName);
          for (const inst of g.instances || []) { const tr = inst.transform; if (tr?.translation) { addB(n, tr.translation, tr.rotation, inst.instanceSpecificData?.properties?.BeamLength?.value); buildings++; cells.add(Math.round(tr.translation.x / CELL) + ',' + Math.round(tr.translation.y / CELL)) } }
        }
        const t = o.transform?.translation;
        if (!t || !Number.isFinite(t.x)) continue;
        if (tp.endsWith('Char_Player.Char_Player_C')) { players.push([Math.round(t.x), Math.round(t.y)]); continue; }
        if (tp.includes('/Buildable/')) {
          buildings++; cells.add(Math.round(t.x / CELL) + ',' + Math.round(t.y / CELL));
          const n = short(tp), q = o.transform.rotation || { x: 0, y: 0, z: 0, w: 1 };
          pos.set(o.instanceName, [t.x, t.y]);
          const sp = props.mSplineData?.values;
          if (sp && sp.length > 1) {
            /* a curve: sample the Hermite spline between its points (Unreal's spline maths) */
            LO.push(L.length / 2); LK.push(lineKind(n));
            for (let k = 0; k < sp.length - 1; k++) {
              const a = sp[k].properties, b = sp[k + 1].properties;
              const p0 = a.Location.value, p1 = b.Location.value, m0 = a.LeaveTangent.value, m1 = b.ArriveTangent.value;
              const len = Math.hypot(p1.x - p0.x, p1.y - p0.y), straight = Math.abs(m0.x * (p1.y - p0.y) - m0.y * (p1.x - p0.x)) < 1e-3 * (Math.hypot(m0.x, m0.y) * len + 1);
              const steps = straight ? 1 : Math.max(2, Math.min(10, Math.round(len / 300)));
              for (let j = k ? 1 : 0; j <= steps; j++) {
                const u = j / steps, u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
                const v = { x: h00 * p0.x + h10 * m0.x + h01 * p1.x + h11 * m1.x, y: h00 * p0.y + h10 * m0.y + h01 * p1.y + h11 * m1.y, z: h00 * p0.z + h10 * m0.z + h01 * p1.z + h11 * m1.z };
                const w = toWorld(q, t, v); L.push(w[0], w[1]);
              }
            }
          } else if (o.specialProperties?.type === 'PowerLineSpecialProperties') {
            const s = o.specialProperties.source?.pathName, d = o.specialProperties.target?.pathName;
            if (s && d) wires.push(s.replace(/\.[^.]*$/, ''), d.replace(/\.[^.]*$/, ''));
          } else addB(n, t, q, props.mLength?.value);
        }
      }
    }
    /* power lines: from one pole (or building) to another */
    const W = [];
    for (let k = 0; k < wires.length; k += 2) { const a = pos.get(wires[k]), b = pos.get(wires[k + 1]); if (a && b) W.push(a[0], a[1], b[0], b[1]) }
    LO.push(L.length / 2);
    const geo = { types, B: new Float32Array(B), Q: new Float32Array(Q), X: new Float32Array(X), L: new Float32Array(L), LO: new Uint32Array(LO), LK: new Uint8Array(LK), W: new Float32Array(W) };
    const fp = new Int32Array(cells.size * 2); let i = 0;
    for (const c of cells) { const [x, y] = c.split(','); fp[i++] = +x; fp[i++] = +y; }
    self.postMessage({ type: 'done', name: save.header?.sessionName || name, playtime: save.header?.playDurationSeconds || 0,
      used, overrides, players, buildings, cell: CELL, footprint: fp, geo }, [fp.buffer, geo.B.buffer, geo.Q.buffer, geo.X.buffer, geo.L.buffer, geo.LO.buffer, geo.LK.buffer, geo.W.buffer]);
  } catch (err) {
    self.postMessage({ type: 'error', message: String(err && err.message || err) });
  }
};
