/* Z-fighting scanner. usage (site served on :8765): node tools/zfight.js [page-name-prefix]; GAP=0.04 for a tighter check.
   Finds surfaces that sit almost on top of each other in every 3D scene of the site (the cause of the torn
   triangles): grab each scene as it's rendered, take every axis-aligned mesh's world box, and list pairs whose
   parallel faces overlap and are less than GAP apart without touching (same-facing faces within GAP count too). */
const {chromium}=require('playwright');const path=require('path');
const GAP=+process.env.GAP||0.06;
const AUDIT=(GAP)=>{
  const out=[],A=["x","y","z"];
  for(const sc of window.__scenes||[]){
    sc.updateMatrixWorld(true);
    const flats=[],faces=[];
    sc.traverse(o=>{
      if(!o.isMesh||!o.geometry)return;
      let v=o;while(v){if(!v.visible)return;v=v.parent}
      const m=Array.isArray(o.material)?o.material[0]:o.material;
      if(!m||m.polygonOffset||m.depthTest===false)return;
      const e=o.matrixWorld.elements,ax=[[e[0],e[1],e[2]],[e[4],e[5],e[6]],[e[8],e[9],e[10]]];
      if(!ax.every(a=>{const l=Math.hypot(...a);return a.filter(c=>Math.abs(c)/l>.001).length===1}))return;
      o.geometry.computeBoundingBox();const b=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
      const t=o.geometry.type,name=t.replace("Geometry","")+"#"+(m.color?m.color.getHexString():"")+(o.name?"("+o.name+")":"");
      const ext=A.map(a=>b.max[a]-b.min[a]);
      if(/Plane|Circle|Ring|Shape/.test(t)){
        /* a flat thing: which way it faces (local +z; double-sided counts both ways) */
        const n=[e[8],e[9],e[10]],k=n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs)));
        const signs=m.side===2?[1,-1]:[Math.sign(n[k])];
        flats.push({b,k,v:b.min[A[k]],signs,name,area:ext[(k+1)%3]*ext[(k+2)%3]});
      }else if(/Cylinder/.test(t)){
        /* a cylinder standing up: its top and bottom are flat faces */
        const k=[e[4],e[5],e[6]].map(Math.abs).indexOf(Math.max(...[e[4],e[5],e[6]].map(Math.abs)));
        faces.push({b,k,v:b.max[A[k]],sig:1,name,area:ext[(k+1)%3]*ext[(k+2)%3]});faces.push({b,k,v:b.min[A[k]],sig:-1,name,area:ext[(k+1)%3]*ext[(k+2)%3]});
      }else if(/Box/.test(t)){
        for(let k=0;k<3;k++){faces.push({b,k,v:b.max[A[k]],sig:1,name,area:ext[(k+1)%3]*ext[(k+2)%3]});faces.push({b,k,v:b.min[A[k]],sig:-1,name,area:ext[(k+1)%3]*ext[(k+2)%3]})}
      }
    });
    const ov=(p,q,k)=>{const a=A[(k+1)%3],c=A[(k+2)%3];return Math.min(p.b.max[a],q.b.max[a])-Math.max(p.b.min[a],q.b.min[a])>1e-4&&Math.min(p.b.max[c],q.b.max[c])-Math.max(p.b.min[c],q.b.min[c])>1e-4};
    /* flat in front of a box face, facing the same way (a decal), or a big flat just short of a box face (a lid) */
    for(const f of flats)for(const q of faces){
      if(q.k!==f.k||!ov(f,q,f.k))continue;
      const d=(f.v-q.v)*q.sig;
      for(const s of f.signs){
        if(s===q.sig&&d>=-1e-4&&d<GAP)out.push({kind:"decal",a:f.name,b:q.name,gap:+d.toFixed(3),at:[q.b.min.x,q.b.min.y,q.b.min.z].map(n=>+n.toFixed(2))});
        else if(s===-q.sig&&d>1e-4&&d<GAP&&f.area>1)out.push({kind:"lid",a:f.name,b:q.name,gap:+d.toFixed(3),at:[q.b.min.x,q.b.min.y,q.b.min.z].map(n=>+n.toFixed(2))});
      }
    }
    /* two flats facing the same way, one just in front of the other */
    for(let i=0;i<flats.length;i++)for(let j=i+1;j<flats.length;j++){const p=flats[i],q=flats[j];
      if(p.k!==q.k||!ov(p,q,p.k))continue;const d=Math.abs(p.v-q.v);
      if(d<GAP&&p.signs.some(s=>q.signs.includes(s)))out.push({kind:"flat-flat",a:p.name,b:q.name,gap:+d.toFixed(3),at:[p.b.min.x,p.b.min.y,p.b.min.z].map(n=>+n.toFixed(2))})}
  }
  return out;
};
const pages=[
  ["corridor","/?time=2130#about",null],
  ["corridor-day","/?time=1300#arcade",null],
  ["volley","/arcade/volley/",null],
  ["rooftop","/arcade/rooftop/",null],
  ["backroom-shelf","/arcade/boardgames/?net=local",null],
  ["hexfield","/arcade/boardgames/?net=local","hex"],
  ["nightmarket","/arcade/boardgames/?net=local","nm"],
  ["hexneon","/arcade/boardgames/?net=local","hexneon"],["hexfoundry","/arcade/boardgames/?net=local","hexfoundry"],["hexgun","/arcade/boardgames/?net=local","hexgun"],
  ["hexgame","/arcade/boardgames/?net=local","hexgame"]];
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--ignore-gpu-blocklist']});
const ctx=await b.newContext({viewport:{width:1440,height:900}});
await ctx.route(/cdnjs.*three/,r=>r.fulfill({path:path.join(__dirname,'node_modules/three/build/three.min.js')}));
await ctx.route(/jsdelivr.*peerjs/,r=>r.fulfill({body:'',contentType:'text/javascript'}));
await ctx.route(/cdnjs.*font-awesome/,r=>r.fulfill({body:'',contentType:'text/css'}));
const only=process.argv[2];
await ctx.addInitScript(()=>{window.__scenes=new Set();let T;
  Object.defineProperty(window,"THREE",{configurable:true,get(){return T},set(v){T=v;let real;
    Object.defineProperty(v,"WebGLRenderer",{configurable:true,enumerable:true,get(){return real&&wrap},set(r){real=r}});
    function wrap(...a){const r=new real(...a),o=r.render;r.render=function(s,c){window.__scenes.add(s);return o.call(this,s,c)};return r}}})});
for(const [name,url,game] of pages){
  if(only&&!name.startsWith(only))continue;
  const p=await ctx.newPage();await p.goto('http://localhost:8765'+url);await p.waitForTimeout(1200);
  if(game==="hex"||game==="hexneon"||game==="hexfoundry"||game==="hexgun"){await p.click('.gpick[data-g="hexfield"]');await p.click('#boxHost');await p.fill('#pHost .nameIn','T');await p.click('#hostGo');await p.waitForSelector('#pRoom:not([hidden])');
    const th={hex:"sky",hexneon:"neon",hexfoundry:"foundry",hexgun:"gunsmoke"}[game];await p.selectOption('#hxTheme',th);await p.waitForTimeout(400);
    /* a real game: fake two guests' worth of seats by starting the host's own engine directly */
    await p.evaluate(()=>{});await p.waitForTimeout(1500)}
  if(game==="hexgame"){
    await p.click('.gpick[data-g="hexfield"]');await p.click('#boxHost');await p.fill('#pHost .nameIn','T');await p.click('#hostGo');await p.waitForSelector('#pRoom:not([hidden])');
    const code=(await p.textContent('#roomCode')).trim();
    for(const n of ['A','B']){const g=await ctx.newPage();await g.goto('http://localhost:8765/arcade/boardgames/?net=local');await g.waitForTimeout(500);await g.fill('#pMain .nameIn',n);await g.fill('#joinCode',code);await g.click('#joinF .btn');await p.waitForSelector('#req[open]');await p.click('#reqYes');await g.waitForFunction(()=>!document.getElementById('gExtra').hidden);await g.check('#ready')}
    await p.waitForTimeout(500);await p.click('#startGo');await p.waitForSelector('#pGame:not([hidden])');
    await p.evaluate(()=>{const h=window.__bg.hx(),s=h.state;for(let i=0;i<40&&s.phase==="setup";i++){const L=HexRules.legal(s,s.turn);HexRules.apply(s,s.turn,s.setup.need==="stall"?{k:"place",v:L.stall[0]}:{k:"road",e:L.road[0]})}const v=s.vert.findIndex(b=>b);if(v>=0)s.vert[v].city=true;h.publish()});
    await p.waitForTimeout(2000)}
  if(game==="nm"){await p.click('.gpick[data-g="nightmarket"]');await p.click('#boxHost');await p.fill('#pHost .nameIn','T');await p.click('#hostGo');await p.waitForSelector('#pRoom:not([hidden])');await p.click('#nmPracticeBtns [data-pn="4"]');await p.waitForTimeout(2500)}
  await p.waitForTimeout(800);
  const res=await p.evaluate(AUDIT,GAP);const nm=await p.evaluate(()=>{let n=0;for(const s of window.__scenes)s.traverse(o=>{if(o.isMesh)n++});return [window.__scenes.size,n]});console.log('scenes/meshes',nm);
  console.log(`\n== ${name}: ${res.length} close pairs`);
  const groups={};for(const r of res){const k=[r.kind,r.a,r.b,r.gap].join(" ~ ");(groups[k]=groups[k]||[]).push(r.at)}
  Object.entries(groups).sort((x,y)=>y[1].length-x[1].length).slice(0,40).forEach(([k,v])=>console.log(`${v.length}x  ${k}   e.g. at ${JSON.stringify(v[0])}`));
  await p.close();
}
await b.close()})();
