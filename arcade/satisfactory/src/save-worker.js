/* Production Line save reader (Web Worker).
   Parses a Satisfactory .sav in the browser with @etothepii/satisfactory-file-parser (MIT)
   and posts back only what the map needs. The file never leaves the device. */
import { Parser } from '@etothepii/satisfactory-file-parser/build/parser/parser.js';
import { ByteReader } from '@etothepii/satisfactory-file-parser/build/parser/byte/byte-reader.class.js';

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

self.onmessage = e => {
  const { buffer, name } = e.data;
  try {
    let last = 0;
    const save = Parser.ParseSave(name || 'save', buffer, {
      onProgressCallback: p => { if (p - last > 0.02 || p >= 1) { last = p; self.postMessage({ type: 'progress', p }); } },
    });
    const used = {}, overrides = {}, players = [], cells = new Set();
    let buildings = 0;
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
        const t = o.transform?.translation;
        if (!t || !Number.isFinite(t.x)) continue;
        if (tp.endsWith('Char_Player.Char_Player_C')) { players.push([Math.round(t.x), Math.round(t.y)]); continue; }
        if (tp.includes('/Buildable/')) { buildings++; cells.add(Math.round(t.x / CELL) + ',' + Math.round(t.y / CELL)); }
      }
    }
    const fp = new Int32Array(cells.size * 2); let i = 0;
    for (const c of cells) { const [x, y] = c.split(','); fp[i++] = +x; fp[i++] = +y; }
    self.postMessage({ type: 'done', name: save.header?.sessionName || name, playtime: save.header?.playDurationSeconds || 0,
      used, overrides, players, buildings, cell: CELL, footprint: fp }, [fp.buffer]);
  } catch (err) {
    self.postMessage({ type: 'error', message: String(err && err.message || err) });
  }
};
