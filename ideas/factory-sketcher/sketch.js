/* Factory sketcher: turns a solved plan (core.js solve) into a floor plan you could build, in metres.
   The shape is a main bus: belts run down the left, every step is a row of machines on the right, in build order.
   - A row only holds as many machines as one belt per ingredient can feed; the rest go in another row.
   - Feeding a row is a manifold (a splitter per machine) or a load balancer (a splitter tree, equal shares).
   - Output is only merged onto one belt; when that belt can't carry it, the row gets a second output belt.
   - Ingredients nobody makes come in at the top of the bus; targets and leftovers leave at the bottom.
   Needs core.js (D, perMin, flatClocks). sketch(R,opt) -> {W,H,rows,machines,segs,nodes,ends,lanes,bom,warn,...} */
const BELTS=[60,120,270,480,780,1200],PIPES=[300,600];
const SK={GAP:2,LV:4,TREE:6,LANE:4};
/* a pure splitter tree only makes 2s and 3s: the next count it can feed evenly, and the splits to get there */
function cleanCount(n){for(let m=Math.max(1,n);;m++){let k=m;const f=[];while(k%3===0){f.push(3);k/=3}while(k%2===0){f.push(2);k/=2}if(k===1)return{m,f}}}
function sketch(R,opt,sizes){
 const o={belt:3,pipe:1,feed:"man",odd:"round",max:8,tiers:"fit",...opt},cap=i=>D.items[i].l?PIPES[o.pipe-1]:BELTS[o.belt-1],E=1e-6;
 const warn=[],bal=o.feed==="bal",flu=i=>!!D.items[i].l;
 /* ---- 1. order the steps so makers come before users (loops are cut at the deepest step) ---- */
 const rowsIn=R.rows.slice(),need=new Map(rowsIn.map(w=>[w.key,new Set(R.edges.filter(e=>e.dst===w.key&&e.src.startsWith("r:")&&e.src!==w.key).map(e=>e.src))]));
 const steps=[],done=new Map();
 while(rowsIn.length){let ok=rowsIn.filter(w=>[...need.get(w.key)].every(k=>done.has(k)));
  if(!ok.length)ok=[rowsIn.slice().sort((a,b)=>b.depth-a.depth)[0]];
  /* of the ones that could go next, the one using the newest row keeps the belts short */
  const near=w=>Math.max(-1,...[...need.get(w.key)].map(k=>done.has(k)?done.get(k):-1));
  const w=ok.sort((a,b)=>near(b)-near(a)||b.depth-a.depth)[0];done.set(w.key,steps.length);steps.push(w);rowsIn.splice(rowsIn.indexOf(w),1)}
 /* ---- 2. split every step into rows ("banks") one belt per ingredient can feed ---- */
 const banks=[];
 steps.forEach((w,si)=>{const r=w.r,ins=r.i.map(([i,a])=>({i,a:perMin(r,a)})),even=bal||(w.groups[0]&&w.groups[0].list.length===1&&w.groups[0].list[0][1]<1);
  const N=Math.max(1,Math.ceil(w.n-E));let cut=null,forced=false;
  for(let k=1;k<=N&&!cut;k++){let cs;
   if(bal&&o.odd==="round"){const s=cleanCount(Math.ceil(N/k)).m;cs=Array.from({length:k},()=>Array(s).fill(w.n/(s*k)))}
   else{const all=even?Array(N).fill(w.n/N):[...Array(N-1).fill(1),w.n-(N-1)];cs=[];let at=0;for(let j=0;j<k;j++){const s=Math.floor(N/k)+(j<N%k?1:0);cs.push(all.slice(at,at+s));at+=s}}
   const fits=cs.every(c=>c.length<=o.max&&ins.every(x=>{const q=c.reduce((t,v)=>t+v*x.a,0),loop=bal&&!flu(x.i)?cleanCount(c.length).m/c.length:1;return q*loop<=cap(x.i)+1e-4}));
   if(fits)cut=cs;else if(k===N){cut=cs;forced=true}}
  if(forced){const x=ins.slice().sort((p,q)=>q.a/cap(q.i)-p.a/cap(p.i))[0];if(x&&x.a>cap(x.i))warn.push(`One ${D.machines[r.m].n} making ${r.n} takes ${fmt(x.a)} ${D.items[x.i].n}/min, more than your best ${flu(x.i)?"pipe":"belt"} carries.`)}
  const f=(sizes[r.m]||[-400,-400,400,400]),mw=(f[2]-f[0])/100,mh=(f[3]-f[1])/100;
  cut.forEach((c,j)=>banks.push({w,r,step:si,no:j+1,of:cut.length,clocks:c,mw,mh,ins:ins.map(x=>({i:x.i,q:c.reduce((t,v)=>t+v*x.a,0),each:c.map(v=>v*x.a),links:[]})),outs:r.p.map(([i,a])=>({i,each:c.map(v=>v*perMin(r,a)),chunks:[]}))}))});
 /* outputs: one collecting belt, or as few as the belt tier allows */
 for(const b of banks)for(const u of b.outs){const c=cap(u.i);let cur=null;
  u.each.forEach((q,j)=>{if(!cur||cur.q+q>c+1e-4){cur={a:j,b:j,q:0,i:u.i,bank:b,links:[]};u.chunks.push(cur)}cur.b=j;cur.q+=q});
  if(u.each.some(q=>q>c+1e-4))warn.push(`One ${D.machines[b.r.m].n} makes ${fmt(Math.max(...u.each))} ${D.items[u.i].n}/min, more than your best ${flu(u.i)?"pipe":"belt"} carries.`)}
 /* ---- 3. who feeds whom: made items first, in order; what's missing comes in on fresh lanes ---- */
 const src=[],items=new Set(banks.flatMap(b=>[...b.ins.map(x=>x.i),...b.outs.map(x=>x.i)]));
 for(const e of R.edges)items.add(e.item);
 const ends=[];
 for(const i of items){
  const mk=banks.flatMap(b=>b.outs.filter(u=>u.i===i).flatMap(u=>u.chunks.map(c=>({i,kind:"made",q:c.q,left:c.q,c,b,taps:[]}))));
  const sinks=banks.flatMap(b=>b.ins.filter(x=>x.i===i).map(x=>({b,x,q:x.q}))),out=(t,q)=>{if(q>1e-4)sinks.push({end:t,q})};
  const tq=R.edges.filter(e=>e.item===i&&e.dst.startsWith("out:")).reduce((s,e)=>s+e.q,0),lq=R.surplus[i]||0;
  /* byproduct water kept out of the loop goes straight to the leftovers */
  const keep=i==="Water"&&R.edges.some(e=>e.item===i&&e.dst.startsWith("left:"))&&!R.edges.some(e=>e.item===i&&e.src.startsWith("r:")&&e.dst.startsWith("r:"));
  const give=(s,k,q)=>{s.left-=q;k.q-=q;const l={s,q,k};s.taps.push(l);if(k.x)k.x.links.push(l)};
  const pass=(S2,K)=>{for(const s of S2)for(const k of K){if(s.left<1e-5)break;if(k.q<1e-5)continue;give(s,k,Math.min(s.left,k.q))}};
  if(keep)pass(mk,[{end:"left",q:lq}]);else{out("out",tq);out("left",lq);pass(mk,sinks)}
  /* fresh lanes: whole rows share a lane while it has room, so nothing needs merging */
  const fresh=[],kind=R.sup.some(x=>x.item===i&&x.used>E)?"sup":RAW.has(i)?"raw":"import";
  for(const k of sinks){while(k.q>1e-4){let l=fresh.find(z=>z.q+k.q<=cap(i)+1e-4);if(!l){l={i,kind,q:0,left:0,taps:[]};fresh.push(l)}const q=Math.min(k.q,cap(i)-l.q);l.q+=q;l.left+=q;give(l,k,q);if(q<1e-6)break}}
  src.push(...mk.filter(s=>s.taps.length),...fresh)}
 /* ---- 4. heights: every horizontal belt in the plan gets its own 4 m line, so belts only ever cross squarely ---- */
 const {LV,TREE,LANE,GAP}=SK;let y=10;
 for(const b of banks){const n=b.clocks.length;b.top=y;y+=7;
  for(const x of b.ins){x.links.sort((p,q)=>q.q-p.q);x.tree=bal&&!flu(x.i)&&n>1?cleanCount(n):null;
   x.links.forEach((l,k)=>{l.y=y+(x.links.length-1-k)*LV});y+=Math.max(0,x.links.length-1)*LV;
   if(x.tree&&x.tree.m>n){x.loop=y+0;y+=LV;if(x.links.length)x.links.forEach((l,k)=>{l.y=k?l.y-0:y});}
   x.y=y;y+=x.tree?x.tree.f.length*TREE:0;y+=LV}
  b.my=y;y+=b.mh+3;
  for(const u of b.outs)for(const c of u.chunks){c.y=y;y+=LV}
  y+=3}
 /* the loop line sits between the extra feeds and the main line: lift the extra feeds above it */
 for(const b of banks)for(const x of b.ins)if(x.loop!=null)x.links.forEach((l,k)=>{l.y=k?x.loop-k*LV:x.y});
 const bottom=y+4,H=Math.ceil((bottom+4)/8)*8;
 /* ---- 5. bus lanes: short hops sit nearest the machines; a lane is reused once its belt has ended ---- */
 for(const s of src){s.y=s.c?s.c.y:4;for(const t of s.taps)t.y=t.k.end?bottom:t.y;const ys=[s.y,...s.taps.map(t=>t.y)];s.a=Math.min(...ys);s.z=Math.max(...ys)}
 const cols=[];
 for(const s of src.slice().sort((p,q)=>(p.z-p.a)-(q.z-q.a))){let c=0;while(cols[c]&&cols[c].some(t=>s.a<t.z+LV&&t.a<s.z+LV))c++;(cols[c]=cols[c]||[]).push(s);s.col=c}
 const busW=cols.length*LANE+4,GX=busW+1,RX=busW+9;
 for(const s of src)s.x=busW-LANE*s.col-3;
 /* ---- 6. draw it ---- */
 const segs=[],nodes=[],machines=[];
 const seg=(x1,y1,x2,y2,i,q)=>{if(Math.abs(x1-x2)+Math.abs(y1-y2)<1e-6||q<1e-6)return;segs.push({x1,y1,x2,y2,i,q})};
 const node=(t,x,yy,i,note)=>nodes.push({t:flu(i)?"join":t,x,y:yy,i,note});
 let right=RX;
 for(const b of banks){const n=b.clocks.length,P=b.mw+GAP,ni=b.ins.length,no=b.outs.length,X=j=>RX+b.mw/2+j*P,port=(k,c)=>(k-(c-1)/2)*Math.min(4,b.mw/c);
  b.x=RX;b.right=RX+n*P;right=Math.max(right,b.right);
  b.clocks.forEach((c,j)=>machines.push({b,j,clock:c,x:X(j)-b.mw/2,y:b.my,w:b.mw,h:b.mh}));
  b.ins.forEach((x,k)=>{const p=port(k,ni),i=x.i,tot=x.q;
   /* gutter: extra feeds come down and merge into the main line */
   const L=x.links.slice().sort((a,c)=>a.y-c.y);let run=0;
   L.forEach((l,q)=>{if(L.length>1){seg(l.s.x,l.y,GX,l.y,i,l.q);if(q)node("merge",GX,l.y,i,"feeds join");run+=l.q;if(q<L.length-1)seg(GX,l.y,GX,L[q+1].y,i,run)}});
   const x0=L.length>1?GX:L.length?L[0].s.x:RX-6;
   if(!x.tree){for(let j=0,at=x0,left=tot;j<n;j++){seg(at,x.y,X(j)+p,x.y,i,left);seg(X(j)+p,x.y,X(j)+p,b.my,i,x.each[j]);if(j<n-1)node("split",X(j)+p,x.y,i);left-=x.each[j];at=X(j)+p}}
   else{const down=b.ins.slice(0,k).flatMap((_,h)=>b.clocks.map((_,j)=>X(j)+port(h,ni)));const{m,f}=x.tree,share=tot/n,lx=j=>j<n?X(j)+p:X(n-1)+b.mw/2+1+(j-n)*4,G=[m];for(const v of f)G.push(G[G.length-1]/v);
    const spare=(lv,c)=>c*G[lv]>=n,at=(lv,c)=>{if(lv===f.length)return lx(c);
      /* a 3-way splitter stands over its middle branch, a 2-way one between its two */
      if(f[lv]===3)return at(lv+1,c*3+1);const t=(at(lv+1,c*2)+at(lv+1,c*2+1))/2;
      /* and keeps clear of the belts dropping past from the trees above */
      for(let d=0;d<12;d+=.5)for(const z of[t-d,t+d])if(!down.some(v=>Math.abs(v-z)<3))return z;return t},xr=lx(m-1)+4,back=[];
    const ly=lv=>x.y+lv*TREE,rx=at(0,0);
    if(m>n){const mx=RX-3;seg(x0,x.y,mx,x.y,i,tot);node("merge",mx,x.y,i,"spare share loops back in");seg(mx,x.y,rx,x.y,i,share*m)}else seg(x0,x.y,rx,x.y,i,tot);
    const go=(lv,c)=>{const cx=at(lv,c);
     if(spare(lv,c)){back.push([cx,ly(lv),share*G[lv]]);return}
     if(lv===f.length){seg(cx,ly(lv),cx,b.my,i,share);return}
     node("split",cx,ly(lv),i);const mid=ly(lv)+3,ch=[];for(let j=0;j<f[lv];j++)ch.push(c*f[lv]+j);
     for(const d of ch){const dx=at(lv+1,d),q=share*G[lv+1];seg(cx,ly(lv),cx,mid,i,q);seg(cx,mid,dx,mid,i,q);seg(dx,mid,dx,ly(lv+1),i,q)}
     for(const d of ch)go(lv+1,d)};go(0,0);
    if(back.length){back.sort((a,c)=>c[1]-a[1]||a[0]-c[0]);let q=0,py=null;
     const by=new Map();for(const z of back)(by.get(z[1])||by.set(z[1],[]).get(z[1])).push(z);
     for(const[yy,l]of by){if(py!=null){seg(xr,py,xr,yy,i,q);node("merge",xr,yy,i,"spares join")}let s=0,px=null;for(const[cx,,v]of l){if(px!=null){seg(px,yy,cx,yy,i,s);node("merge",cx,yy,i,"spares join")}s+=v;px=cx}seg(px,yy,xr,yy,i,s);q+=s;py=yy}
     seg(xr,py,xr,x.loop,i,q);seg(xr,x.loop,RX-3,x.loop,i,q);seg(RX-3,x.loop,RX-3,x.y,i,q);right=Math.max(right,xr+2);b.right=Math.max(b.right,xr+2)}}});
  b.outs.forEach((u,k)=>{const p=port(k,no);for(const c of u.chunks){let q=0;for(let j=c.b;j>=c.a;j--){seg(X(j)+p,b.my+b.mh,X(j)+p,c.y,u.i,u.each[j]);if(j<c.b)node("merge",X(j)+p,c.y,u.i);q+=u.each[j];const s=src.find(z=>z.c===c);seg(X(j)+p,c.y,j>c.a?X(j-1)+p:s?s.x:RX-4,c.y,u.i,q)}}})}
 for(const s of src){const dn=s.taps.filter(t=>t.y>s.y).sort((a,b)=>a.y-b.y),up=s.taps.filter(t=>t.y<=s.y).sort((a,b)=>b.y-a.y);
  if(dn.length&&up.length)node("split",s.x,s.y,s.i,"one way up, one way down");
  for(const l of[dn,up]){let q=l.reduce((t,v)=>t+v.q,0),at=s.y;const ys=[...new Set(l.map(t=>t.y))];
   ys.forEach((yy,j)=>{seg(s.x,at,s.x,yy,s.i,q);const here=l.filter(t=>t.y===yy);q-=here.reduce((t,v)=>t+v.q,0);if(j<ys.length-1)node("split",s.x,yy,s.i,"off the bus");at=yy;
    for(const t of here){t.k.end?ends.push({kind:t.k.end,x:s.x,y:yy,i:s.i,q:t.q}):0;
     /* a single feed runs straight from its lane to the row; that belt is drawn with the row */}})}
  if(!s.c)ends.push({kind:s.kind,x:s.x,y:s.y,i:s.i,q:s.q})}
 /* target and leftover shares of one lane leave together */
 const em=new Map();for(const e of ends){const k=[e.x,e.y,e.i].join();if(em.has(k)){const z=em.get(k);z.q+=e.q;if(e.kind==="out")z.kind="out"}else em.set(k,e)}
 /* ---- 7. overlaps on a shared stub become one belt; then tiers, lengths, crossings ---- */
 const uniq=new Map();for(const s of segs){const k=[s.x1,s.y1,s.x2,s.y2,s.i].map(v=>typeof v==="number"?v.toFixed(2):v).join();uniq.has(k)?uniq.get(k).q+=s.q:uniq.set(k,s)}
 const S2=[...uniq.values()],bom={belts:{},pipes:{},split:0,merge:0,join:0,cross:0};
 for(const s of S2){const T=flu(s.i)?PIPES:BELTS,best=flu(s.i)?o.pipe:o.belt;let t=T.findIndex(c=>s.q<=c+1e-3)+1;s.over=!t||t>best;if(!t)t=T.length;s.t=s.over?t:o.tiers==="best"?best:t;s.fl=flu(s.i);
  const L=Math.abs(s.x1-s.x2)+Math.abs(s.y1-s.y2),B=s.fl?bom.pipes:bom.belts;B[s.t]=(B[s.t]||0)+L}
 for(const n of nodes)bom[n.t]++;
 const hor=S2.filter(s=>s.y1===s.y2),ver=S2.filter(s=>s.x1===s.x2),cross=[];
 for(const v of ver){const a=Math.min(v.y1,v.y2),z=Math.max(v.y1,v.y2);for(const h of hor)if(h.y1>a+.01&&h.y1<z-.01&&v.x1>Math.min(h.x1,h.x2)+.01&&v.x1<Math.max(h.x1,h.x2)-.01)cross.push({x:v.x1,y:h.y1,v,h})}
 bom.cross=cross.length;
 const W=Math.ceil((right+3)/8)*8;
 let mw=0;for(const m of machines)mw+=recipePower(m.b.r)*Math.pow(m.clock,1.321929);
 return{W,H,RX,busW,banks,steps,machines,segs:S2,nodes,ends:[...em.values()],lanes:src,cols:cols.length,cross,bom,warn:[...new Set(warn)],power:mw,opt:o}}
