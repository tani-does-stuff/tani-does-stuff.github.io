/* Checks the factory sketcher (sketch.js here) on many items, belt tiers and feeds:
   every machine gets what it needs, no belt over its tier, no two belts or machines on the same spot.
     node ideas/factory-sketcher/check.js [items] [shard/of]   (default 60; e.g. 60 1/4 runs a quarter, so shards can run side by side) */
const fs=require("fs"),path=require("path"),vm=require("vm"),dir=path.join(__dirname,"../../arcade/satisfactory/");
const ctx={console,localStorage:{getItem:()=>null,setItem(){}}};vm.createContext(ctx);
vm.runInContext([dir+"core.js",path.join(__dirname,"sketch.js")].map(f=>fs.readFileSync(f,"utf8")).join("\n")+";this.A={solve,sketch,blank,loadData,get BY(){return BY},get D(){return D}}",ctx);
const A=ctx.A;A.loadData(JSON.parse(fs.readFileSync(dir+"data.json")));const B=JSON.parse(fs.readFileSync(dir+"buildings.json")).b;
const max=+process.argv[2]||60,[sh,of]=(process.argv[3]||"1/1").split("/").map(Number),ids=Object.keys(A.BY).filter(i=>!A.D.raw.includes(i)),pick=ids.filter((_,k)=>k%Math.max(1,Math.floor(ids.length/max))===0).filter((_,k)=>k%of===sh-1);
const lo=s=>[Math.min(s.x1,s.x2),Math.max(s.x1,s.x2),Math.min(s.y1,s.y2),Math.max(s.y1,s.y2)];
let n=0,bad={},slow=0;const fail=(k,m)=>{(bad[k]=bad[k]||[]).push(m)};
for(const id of pick)for(const q of[7,45])for(const belt of[1,3,6])for(const feed of["man","bal"])for(const odd of["round","loop"]){if(feed==="man"&&odd==="loop")continue;
 const R=A.solve({...A.blank(),targets:[[id,q]],water:q===7?"left":"loop"});if(R.status!=="ok"||R.mach>250)continue;const tag=`${id} ${q}/min Mk.${belt} ${feed} ${odd}`,t0=Date.now();let S;
 try{S=A.sketch(R,{belt,pipe:belt>3?2:1,feed,odd},B)}catch(e){fail("crash",tag+" "+e.stack.split("\n").slice(0,2).join(" "));continue}
 n++;slow=Math.max(slow,Date.now()-t0);
 if([...S.segs,...S.nodes,...S.machines].some(o=>Object.values(o).some(v=>typeof v==="number"&&!isFinite(v))))fail("NaN",tag);
 /* a belt may only be over its tier when one machine alone is too fast for it, which gives a warning */
 if(!S.warn.length&&S.segs.some(s=>s.over)){const s=S.segs.find(s=>s.over);fail("over tier",`${tag}: ${s.i} ${s.q.toFixed(1)}`)}
 for(const b of S.banks)for(const x of b.ins){const g=x.links.reduce((t,l)=>t+l.q,0);if(Math.abs(g-x.q)>.02*Math.max(1,x.q))fail("underfed",`${tag}: ${x.i} ${g.toFixed(2)} of ${x.q.toFixed(2)}`)}
 for(const s of S.steps){const c=S.banks.filter(b=>b.w===s).reduce((t,b)=>t+b.clocks.reduce((u,v)=>u+v,0),0);if(Math.abs(c-s.n)>1e-4||S.banks.some(b=>b.clocks.some(v=>v>1.0001)))fail("clocks",tag)}
 const out=S.ends.filter(e=>["out","left"].includes(e.kind)&&e.i===id).reduce((t,e)=>t+e.q,0);if(out<q*.98)fail("target",`${tag}: ${out.toFixed(2)}`);
 /* what goes into every junction comes out again; only machines and the ends of the bus may add or take */
 const net=new Map(),add=(x,y,i,q)=>{const k=x.toFixed(1)+","+y.toFixed(1)+","+i;net.set(k,(net.get(k)||0)+q)};for(const s of S.segs){add(s.x1,s.y1,s.i,-s.q);add(s.x2,s.y2,s.i,s.q)}
 const got=new Map(),end=new Set(S.ends.map(e=>e.x.toFixed(1)+","+e.y.toFixed(1)+","+e.i));
 for(const[k,v]of net){if(Math.abs(v)<.02||end.has(k))continue;const[x,y,i]=k.split(","),m=S.machines.find(m=>+x>m.x-.1&&+x<m.x+m.w+.1&&(Math.abs(m.y-y)<.1||Math.abs(m.y+m.h-y)<.1));if(!m){fail("flow lost",`${tag}: ${k} ${v.toFixed(2)}`);break}const g=S.banks.indexOf(m.b)+"|"+m.j+"|"+i+"|"+(Math.abs(m.y-y)<.1?"in":"out");got.set(g,(got.get(g)||0)+v)}
 S.banks.forEach((b,n)=>{for(const[d,l]of[["in",b.ins],["out",b.outs]])for(const u of l)u.each.forEach((q,j)=>{const g=Math.abs(got.get(`${n}|${j}|${u.i}|${d}`)||0);if(Math.abs(g-q)>.03+.005*q)fail("machine flow",`${tag}: ${d} ${u.i} ${g.toFixed(2)} of ${q.toFixed(2)}`)})});
 /* belts lying on top of each other */
 for(let i=0;i<S.segs.length;i++)for(let j=i+1;j<S.segs.length;j++){const p=S.segs[i],r=S.segs[j],h=p.y1===p.y2;if(h!==(r.y1===r.y2))continue;const a=lo(p),b=lo(r);
  if(h?Math.abs(p.y1-r.y1)<1.9&&Math.min(a[1],b[1])-Math.max(a[0],b[0])>.6:Math.abs(p.x1-r.x1)<1.9&&Math.min(a[3],b[3])-Math.max(a[2],b[2])>.6){fail("belts overlap",`${tag}: ${p.i}/${r.i} ${h?"h":"v"} ${a.map(v=>v.toFixed(1))} / ${b.map(v=>v.toFixed(1))}`);i=1e9;break}}
 for(const m of S.machines)for(const s of S.segs){const a=lo(s);if(a[1]>m.x+.1&&a[0]<m.x+m.w-.1&&a[3]>m.y+.1&&a[2]<m.y+m.h-.1){fail("belt through machine",tag);break}}
 for(let i=0;i<S.nodes.length;i++)for(let j=i+1;j<S.nodes.length;j++)if(Math.abs(S.nodes[i].x-S.nodes[j].x)<3.9&&Math.abs(S.nodes[i].y-S.nodes[j].y)<3.9){fail("splitters overlap",`${tag}: ${S.nodes[i].t} ${S.nodes[i].i} ${S.nodes[i].x.toFixed(1)},${S.nodes[i].y} / ${S.nodes[j].t} ${S.nodes[j].i} ${S.nodes[j].x.toFixed(1)},${S.nodes[j].y}`);i=1e9;break}}
console.log(`${n} layouts, slowest ${slow} ms`);for(const[k,l]of Object.entries(bad)){console.log(`${k}: ${l.length}`);l.slice(0,4).forEach(x=>console.log("   "+x))}
if(!Object.keys(bad).length)console.log("OK");else process.exitCode=1;
