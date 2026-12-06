/* Tiny PSX look kit on top of three.js r128:
   low internal resolution + nearest upscale, vertex snapping, Gouraud (Lambert) light,
   nearest-filtered canvas textures, ordered-dither overlay. */
(function () {
  const T = window.THREE;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* vertex snapping rounds to the nearest grid point (not floor): a seam vertex computed as 0 on one side and
     -0.0000000000000002 on the other (sin(2pi)) would otherwise land on two grid lines and open a one-pixel crack */
  function snap(mat, grid) {
    const g = (grid || 160).toFixed(1);
    mat.onBeforeCompile = function (s) {
      s.vertexShader = s.vertexShader.replace(
        "#include <project_vertex>",
        "#include <project_vertex>\n vec4 pp = gl_Position; pp.xyz /= pp.w; pp.xy = floor(pp.xy * vec2(" + g + "," + g + "*0.75) + 0.5) / vec2(" + g + "," + g + "*0.75); pp.xyz *= pp.w; gl_Position = pp;"
      );
    };
    return mat;
  }

  function tex(size, draw, repeat) {
    const c = document.createElement("canvas");
    c.width = size[0]; c.height = size[1];
    const x = c.getContext("2d");
    x.imageSmoothingEnabled = false;
    draw(x, c.width, c.height);
    const t = new T.CanvasTexture(c);
    t.magFilter = T.NearestFilter;
    t.minFilter = T.NearestFilter;
    t.generateMipmaps = false;
    if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    return t;
  }

  function mat(o) {
    o = o || {};
    const m = new T.MeshLambertMaterial(Object.assign({ flatShading: false }, o));
    return snap(m, o.grid);
  }
  function basic(o) { return snap(new T.MeshBasicMaterial(o || {}), (o && o.grid)); }

  /* seeded random so scenes are identical on every load */
  function rng(seed) { let s = seed || 7; return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; }; }

  function bayer(el, alpha) {
    const m = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const c = document.createElement("canvas"); c.width = c.height = 4;
    const x = c.getContext("2d");
    m.forEach(function (v, i) { x.fillStyle = "rgba(0,0,0," + (v / 16 * alpha).toFixed(3) + ")"; x.fillRect(i % 4, i >> 2, 1, 1); });
    el.style.backgroundImage = "url(" + c.toDataURL() + ")";
  }

  /* opts: { canvas, height (internal px), onFrame(t, dt) } */
  function stage(opts) {
    const canvas = opts.canvas;
    const renderer = new T.WebGLRenderer({ canvas: canvas, antialias: false, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(opts.fov || 60, 4 / 3, 0.1, 400);
    const H = opts.height || 240;
    function fit() {
      const r = canvas.parentElement.getBoundingClientRect();
      const a = Math.max(0.4, r.width / Math.max(1, r.height));
      const h = H, w = Math.round(h * a);
      renderer.setSize(w, h, false);
      camera.aspect = a; camera.updateProjectionMatrix();
    }
    const ro = new ResizeObserver(fit); ro.observe(canvas.parentElement); fit();
    let last = performance.now(), t = 0, acc = 0;
    function loop(now) {
      const dt = Math.min(0.1, (now - last) / 1000); last = now; acc += dt;
      if (opts.paused && opts.paused()) { acc = 0; } else if (acc >= 1 / 30) { t += acc; if (opts.onFrame) opts.onFrame(t, acc); acc = 0; renderer.render(scene, camera); }
      if (!reduce) requestAnimationFrame(loop);
    }
    requestAnimationFrame(function (n) { last = n; if (opts.onFrame) opts.onFrame(0.001, 0); renderer.render(scene, camera); if (!reduce) requestAnimationFrame(loop); });
    return { renderer: renderer, scene: scene, camera: camera, render: function () { renderer.render(scene, camera); } };
  }

  window.PSX = { T: T, snap: snap, tex: tex, mat: mat, basic: basic, rng: rng, bayer: bayer, stage: stage, reduce: reduce };
})();
