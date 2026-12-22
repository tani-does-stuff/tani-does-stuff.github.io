/* Production Line core: data model, storage, share packing and the solver.
   Shared by the planner (index.html) and the resource map (map.html).
   Classic script on purpose: the pages read these as globals (D, BY, RAW, S, plan …). */
const KEY="tds.arcade.satisfactory.v1";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=n=>{const a=Math.abs(n),s=a>=100?n.toFixed(0):a>=10?n.toFixed(1):n.toFixed(2);return s.includes(".")?s.replace(/\.?0+$/,""):s};
let D,BY={},RAW=new Set(),NAME2ID={};

/* ---------- storage: localStorage only, every access guarded ----------
   Several tabs can be open at once (two planners, the planner and the node map). Each keeps its own copy in
   memory, so a write never just overwrites: it merges with what's stored now. For each plan the newest version
   wins, and deleted plans are remembered (gone: id -> time) so a merge can't bring them back. */
const store={
 read(){try{const s=JSON.parse(localStorage.getItem(KEY))||{};s.plans=s.plans||{};s.gone=s.gone||{};s.factories=s.factories||{};return s}catch(_){return{plans:{},gone:{},factories:{},cur:null}}},
 merge(s){const cur=this.read(),gone={...cur.gone,...(s.gone||{})},plans={};
  for(const src of [cur.plans,s.plans||{}])for(const[id,p]of Object.entries(src)){const old=plans[id];if(!old||(p.updated||0)>=(old.updated||0))plans[id]=p}
  for(const[id,t]of Object.entries(gone)){if(plans[id]&&(plans[id].updated||0)<=t)delete plans[id];else if(plans[id])delete gone[id]}
  /* forget deletions after 60 days */
  for(const[id,t]of Object.entries(gone))if(Date.now()-t>5184e6)delete gone[id];
  const facs={};for(const src of [cur.factories,s.factories||{}])for(const[id,f]of Object.entries(src)){const old=facs[id];if(!old||(f.updated||0)>=(old.updated||0))facs[id]=f}
  for(const id in facs)if(gone[id]&&(facs[id].updated||0)<=gone[id])delete facs[id];
  s.factories=facs;s.plans=plans;s.gone=gone;return s},
 write(s){try{this.merge(s);localStorage.setItem(KEY,JSON.stringify(s));return true}catch(_){return false}}
};
/* ask the browser to keep this site's storage even when space runs low (Chrome grants it to sites you use) */
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persisted().then(p=>p||navigator.storage.persist())}catch(_){}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const blank=()=>({id:uid(),name:"",targets:[],lock:{},supplies:[],bundle:{},layout:{},prio:"res",clock:"fill",split:[],book:{on:[],off:[]},lim:{},noraw:[]});
/* a supply: something this plan gets instead of building it.
   src "manual" = you typed the rate (q); otherwise src is the id of a saved plan and the rate follows that plan,
   from its targets, or from its leftovers when left is set. keep = how much to hold back (unit "min" or "pct"). */
const clone=p=>JSON.parse(JSON.stringify(p));
let S=store.read(),plan=blank();

/* share links: plan packed into the URL hash, so the link alone carries it */
const b64e=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const b64d=s=>JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g,"+").replace(/_/g,"/")))));
const findPlan=(id,host)=>S.plans[id]||((host&&host.bundle)||{})[id]||(plan.bundle||{})[id]||null;
/* every saved plan this one draws from, directly or through other plans */
function linked(p,acc={}){for(const x of p.supplies||[])if(x.src!=="manual"&&x.src!==plan.id&&!acc[x.src]){const q=findPlan(x.src,p);if(q){acc[x.src]=q;linked(q,acc)}}return acc}
/* layout: boxes moved by hand in the flow view, per orientation (h = left to right, v = top to bottom) */
const packOne=p=>{p=upgrade(p);const o={v:2,id:p.id,n:p.name,t:p.targets,a:1,s:p.supplies||[]},l={};
 if(Object.keys(p.lock||{}).length)o.lk=p.lock;if(p.clock==="even")o.ck="even";if((p.split||[]).length)o.sp=p.split;if(p.prio&&p.prio!=="res")o.pr=p.prio;
 const b=p.book||{};if((b.on||[]).length||(b.off||[]).length)o.rb={on:b.on||[],off:b.off||[]};
 if(Object.keys(p.lim||{}).length)o.lm=p.lim;if((p.noraw||[]).length)o.nr=p.noraw;
 for(const k of["h","v"])if(p.layout&&p.layout[k]&&Object.keys(p.layout[k]).length)l[k]=p.layout[k];
 if(Object.keys(l).length)o.l=l;if(p.factory){o.f=p.factory;o.fo=p.ord||0}if((p.own||[]).length)o.ow=p.own;return o};
/* withLinks bundles the linked plans so a share link or file carries the whole chain */
const pack=(p,withLinks)=>{const o=packOne(p);if(withLinks){const l=linked(p);if(Object.keys(l).length)o.b=Object.values(l).map(packOne)}return o};
function unpackOne(o){if(!o||!Array.isArray(o.t))throw 0;const p=blank();if(o.id)p.id=String(o.id).slice(0,40);p.name=String(o.n||"").slice(0,60);
 p.targets=o.t.filter(t=>Array.isArray(t)&&D.items[t[0]]&&+t[1]>0).map(t=>t[2]?[t[0],+t[1],1]:[t[0],+t[1]]);
 p.prio=PRIO[o.pr]?o.pr:"res";p.clock=o.ck==="even"?"even":"fill";
 const ids=new Set(D.recipes.map(r=>r.id)),rb=o.rb||{};
 p.book={on:(Array.isArray(rb.on)?rb.on:[]).filter(x=>ids.has(x)),off:(Array.isArray(rb.off)?rb.off:[]).filter(x=>ids.has(x))};
 p.lim={};for(const[k,v]of Object.entries(o.lm||{}))if(D.items[k]&&+v>=0)p.lim[k]=+v;
 p.noraw=(Array.isArray(o.nr)?o.nr:[]).filter(x=>RAW.has(x));
 p.split=(Array.isArray(o.sp)?o.sp:[]).filter(x=>ids.has(x));
 /* plans from before Best mix (no a) picked one recipe per item by hand: those picks become its pins */
 p.lock={};for(const[k,v]of Object.entries({...(o.a?{}:o.c||{}),...(o.lk||{})}))if(D.items[k]&&(v==="import"||D.recipes.some(r=>r.id===v)))p.lock[k]=v;
 p.supplies=(Array.isArray(o.s)?o.s:[]).filter(x=>x&&D.items[x.item]&&typeof x.src==="string").map(x=>({src:x.src.slice(0,40),item:x.item,q:Math.max(0,+x.q||0),keep:Math.max(0,+x.keep||0),unit:x.unit==="pct"?"pct":"min",left:!!x.left}));
 if(typeof o.f==="string"){p.factory=o.f.slice(0,40);p.ord=+o.fo||0}
 p.own=(Array.isArray(o.ow)?o.ow:[]).filter(x=>D.items[x]);
 if(o.l&&typeof o.l==="object")for(const k of["h","v"]){const m=o.l[k];if(!m||typeof m!=="object")continue;p.layout[k]={};
  for(const[key,v]of Object.entries(m))if(Array.isArray(v)&&isFinite(v[0])&&isFinite(v[1]))p.layout[k][String(key).slice(0,80)]=[Math.round(+v[0]),Math.round(+v[1])]}
 return p}
function unpack(o){const p=unpackOne(o);if(Array.isArray(o.b))for(const b of o.b){try{const q=unpackOne(b);if(q.id!==p.id)p.bundle[q.id]=q}catch(_){}}return p}

/* ---------- solver ---------- */
const perMin=(r,amt)=>amt*60/r.t;
/* what one supply row can give: available, held back, usable */
function supplyInfo(x,p,seen){
 let avail=0,from="Typed in",missing=false,circular=false;
 if(x.src==="manual")avail=x.q;
 else{const q=findPlan(x.src,p);
  if(!q)missing=true;else if(seen.has(q.id))circular=true;
  else{const R=solve(q,new Set([...seen,p.id]));avail=x.left?(R.surplus[x.item]||0):q.targets.filter(t=>t[0]===x.item).reduce((s,t)=>s+t[1],0);
   from=(x.left?"Leftover of ":"From ")+(q.name||"Untitled factory")}}
 const keep=x.unit==="pct"?avail*Math.min(100,x.keep)/100:Math.min(avail,x.keep);
 return{avail,keep,usable:Math.max(0,avail-keep),from,missing,circular}}
/* every plan picks its own mix now; older saves (made "by hand") keep their picks as pins */
const upgrade=p=>p.auto===false||(p.choice&&Object.keys(p.choice).length&&p.auto==null)?{...p,lock:{...(p.choice||{}),...(p.lock||{})},choice:undefined,auto:undefined}:p;
function solve(p=plan,seen=new Set()){return optimise(inParts(upgrade(p),seen),seen)}

/* ---------- factories ----------
   A factory groups saved plans (its sub-factories): S.factories[id] = {id,name,updated}, plan.factory = id.
   Inside one, a part brings in whatever another part makes as a target, unless it targets that item itself,
   pins a recipe for it, or lists it in own ("make it here"). Each output is shared out once, in part order. */
const inFactory=p=>!!(p.factory&&S.factories&&S.factories[p.factory]);
const partsOf=fid=>Object.values(S.plans).filter(p=>p.factory===fid).sort((a,b)=>(a.ord||0)-(b.ord||0)||a.id.localeCompare(b.id));
/* item -> the sibling parts that make it */
function siblingMakes(p){const m={};if(!inFactory(p))return m;const mine=new Set(p.targets.map(t=>t[0])),own=new Set(p.own||[]),lock=p.lock||{};
 for(const q of partsOf(p.factory))if(q.id!==p.id)for(const[i]of q.targets)
  if(!mine.has(i)&&!own.has(i)&&!RAW.has(i)&&(!lock[i]||lock[i]==="import")&&!(m[i]=m[i]||[]).includes(q))m[i].push(q);
 return m}
/* how much of an item those parts make (a MAX target has to be solved to know) */
const madeBy=(i,parts,seen)=>parts.reduce((sum,q)=>sum+q.targets.filter(t=>t[0]===i).reduce((s,t)=>s+(t[2]?(seen.has(q.id)?0:solve(q,seen).z||0):t[1]),0),0);
/* the plan as the solver should see it inside its factory */
function inParts(p,seen){if(!inFactory(p))return p;
 const sib=siblingMakes(p),mx=p.targets.some(t=>t[2]),lock={...p.lock},lim={...p.lim},next=new Set([...seen,p.id]);
 /* a MAX target only gets what the factory makes and the other (fixed-rate) parts leave over */
 const rest=mx?partsOf(p.factory).filter(q=>q.id!==p.id&&!seen.has(q.id)&&q.targets.length&&!q.targets.some(t=>t[2])).map(q=>[siblingMakes(q),solve(q,next)]):[];
 for(const i in sib){lock[i]="import";if(mx){const used=rest.reduce((s,[m,R])=>s+(m[i]?(R.inputs||{})[i]||0:0),0);
  lim[i]=Math.min(lim[i]??Infinity,Math.max(0,madeBy(i,sib[i],next)-used))}}
 /* hand-made links to siblings are replaced by the automatic feed */
 const supplies=(p.supplies||[]).map(x=>x.src!=="manual"&&(S.plans[x.src]||{}).factory===p.factory?{...x,src:"manual",q:0}:x);
 return{...p,lock,lim,supplies}}
/* every part solved, and who sends what to whom */
function factorySolve(fid){
 const parts=partsOf(fid).map(p=>({p,R:p.targets.length?solve(p):null,needs:[],spare:[]}));
 const ok=x=>x.R&&x.R.status==="ok",pool={},edges=[],raw={},short={};
 for(const x of parts)if(ok(x))for(const t of x.p.targets){const q=t[2]?x.R.z||0:t[1];if(q>1e-6)(pool[t[0]]=pool[t[0]]||[]).push({x,left:q})}
 let mach=0,power=0;
 for(const x of parts){if(!ok(x))continue;mach+=x.R.mach;power+=x.R.power;const sib=siblingMakes(x.p);
  for(const[i,q]of Object.entries(x.R.inputs)){if(q<1e-6)continue;
   if(!sib[i]){raw[i]=(raw[i]||0)+q;continue}
   let need=q;for(const s of pool[i]||[]){if(s.x===x)continue;const v=Math.min(need,s.left);if(v>1e-6){edges.push({from:s.x.p.id,to:x.p.id,item:i,q:v});s.left-=v;need-=v}}
   if(need<=1e-4)need=0;else{short[i]=(short[i]||0)+need;edges.push({from:sib[i][0].id,to:x.p.id,item:i,q:0,short:need})}
   x.needs.push({item:i,want:q,short:need,from:sib[i]})}}
 /* what leaves the factory: unused targets and every part's leftovers */
 const spare={};const add=(x,i,q)=>{if(q>1e-4){spare[i]=(spare[i]||0)+q;x.spare.push([i,q])}};
 for(const i in pool)for(const s of pool[i])add(s.x,i,s.left);
 for(const x of parts)if(ok(x))for(const[i,q]of Object.entries(x.R.surplus))add(x,i,q);
 return{parts,edges,raw,short,spare,mach,power}}

/* ---------- linear programming: two-phase simplex on a dense tableau ----------
   minimise cost·x with x ≥ 0 and rows {a:[[col,val]…],op:"<="|">="|"=",b}. Dantzig's rule, switching to Bland's
   after a run of degenerate pivots so it can't cycle. Returns {status:"ok"|"infeasible"|"unbounded",x,value}. */
function simplex(nv,cons,cost){
 const m=cons.length,E=1e-9,PE=1e-7;let ns=0,na=0;
 /* a tiny nudge on every right-hand side stops degenerate pivots from cycling. It always loosens the row
    ("=" rows here are item balances with a free leftover column, so a lower right-hand side stays feasible) */
 const rows=cons.map((c,k)=>{const d=(Math.abs(c.b)+1)*1e-7*(1+((k*7919)%97)/97),bp=c.op==="<="?c.b+d:c.b-d;
  const sg=bp<0?-1:1;let op=c.op;if(sg<0)op=op==="<="?">=":op===">="?"<=":"=";
  const r={a:c.a.map(([j,v])=>[j,v*sg]),b:bp*sg,b0:c.b*sg,op};if(op!=="=")r.s=nv+ns++;return r});
 for(const r of rows)if(r.op!=="<=")r.art=na++;
 const nc=nv+ns+na,W=nc+2,RHS=nc,ORG=nc+1,T=rows.map(()=>new Float64Array(W)),B=new Int32Array(m);
 rows.forEach((r,i)=>{const t=T[i];for(const[j,v]of r.a)t[j]+=v;t[RHS]=r.b;t[ORG]=r.b0;
  if(r.op==="<="){t[r.s]=1;B[i]=r.s}else{if(r.op===">=")t[r.s]=-1;t[nv+ns+r.art]=1;B[i]=nv+ns+r.art}});
 const isArt=j=>j>=nv+ns&&j<nc;
 function pivot(o,r,c){const tr=T[r],pv=tr[c];for(let j=0;j<W;j++)tr[j]/=pv;
  for(let i=0;i<m;i++){if(i===r)continue;const ti=T[i],f=ti[c];if(Math.abs(f)>1e-12)for(let j=0;j<W;j++)ti[j]-=f*tr[j]}
  const f=o[c];if(Math.abs(f)>1e-12)for(let j=0;j<W;j++)o[j]-=f*tr[j];B[r]=c}
 function run(o,allowArt){let deg=0;const bad=new Set();
  for(let it=0;it<5e4;it++){let c=-1,best=-E;
   const can=j=>(allowArt||!isArt(j))&&!bad.has(j);
   if(deg<60){for(let j=0;j<nc;j++)if(can(j)&&o[j]<best){best=o[j];c=j}}
   else for(let j=0;j<nc;j++)if(can(j)&&o[j]<-E){c=j;break}
   if(c<0)return"ok";
   /* Harris ratio test: within a small tolerance of the tightest row, pivot on the largest entry (keeps it stable) */
   let lim=Infinity;for(let i=0;i<m;i++){const a=T[i][c];if(a>PE)lim=Math.min(lim,(Math.max(0,T[i][RHS])+1e-9)/a)}
   if(lim===Infinity){if(allowArt||bad.has(c)){bad.add(c);if(bad.size>nc)return"unbounded";continue}return"unbounded"}
   let r=-1,big=0;for(let i=0;i<m;i++){const a=T[i][c];if(a>PE&&Math.max(0,T[i][RHS])/a<=lim&&(a>big||(a===big&&B[i]<B[r]))){big=a;r=i}}
   const rt=Math.max(0,T[r][RHS])/big;deg=rt<1e-12?deg+1:0;bad.clear();pivot(o,r,c)}
  return"ok"}
 /* phase 1: minimise the artificials */
 if(na){const o=new Float64Array(W);for(let j=nv+ns;j<nc;j++)o[j]=1;
  for(let i=0;i<m;i++)if(isArt(B[i]))for(let j=0;j<W;j++)o[j]-=T[i][j];
  run(o,true);let sc=1;for(const r of rows)sc=Math.max(sc,Math.abs(r.b));
  if(-o[RHS]>1e-7*sc)return{status:"infeasible"};
  for(let i=0;i<m;i++)if(isArt(B[i])){let c=-1;for(let j=0;j<nv+ns;j++)if(Math.abs(T[i][j])>1e-5){c=j;break}if(c>=0)pivot(new Float64Array(W),i,c)}}
 /* phase 2; the cost row drifts over many pivots, so rebuild it and go on until it holds still */
 for(let pass=0;pass<4;pass++){const o=new Float64Array(W);for(let j=0;j<nv;j++)o[j]=cost[j]||0;
  for(let i=0;i<m;i++){const cb=B[i]<nv?cost[B[i]]||0:0;if(cb)for(let j=0;j<W;j++)o[j]-=cb*T[i][j]}
  let neg=false;for(let j=0;j<nc;j++)if(!isArt(j)&&o[j]<-1e-9)neg=true;if(!neg)break;
  if(run(o,false)==="unbounded")return{status:"unbounded"}}
 /* read the answer off the unnudged right-hand sides, which went through the same pivots */
 const x=new Float64Array(nv);for(let i=0;i<m;i++)if(B[i]<nv)x[B[i]]=Math.max(0,T[i][ORG]);
 let value=0;for(let j=0;j<nv;j++)value+=(cost[j]||0)*x[j];
 return{status:"ok",x,value}}

/* ---------- the optimiser ----------
   Recipes come from the plan's recipe book (alternates you ticked, base recipes you didn't untick) when it picks
   its own mix, or the one recipe per item you picked by hand. Aim: fewest resources (each raw weighted by how
   rare it is on the map), least power, or a balance of both. Targets marked max get as much as the limits allow. */
const WORLD={OreIron:92100,OreCopper:36900,Stone:69900,Coal:42300,OreGold:15000,RawQuartz:13500,Sulfur:10800,
 OreBauxite:12300,OreUranium:2100,LiquidOil:12600,NitrogenGas:12000,SAM:10200};
const rawWeight=i=>i==="Water"?0:WORLD[i]?1e4/WORLD[i]:1;
const recipePower=r=>r.pw??D.machines[r.m].p;
const PRIO={res:"Fewest resources",power:"Least power",bal:"Balanced"};
/* opt-in recipes: alternates, and the converter's ore swaps (they make one raw resource out of another) */
const optIn=r=>!!r.a||(r.m==="Converter"&&RAW.has(r.p[0][0]));
function inBook(r,p){const b=p.book||{};return optIn(r)?(b.on||[]).includes(r.id):!(b.off||[]).includes(r.id)}
function optimise(p=plan,seen=new Set()){
 const sup=(p.supplies||[]).map((x,k)=>({k,item:x.item,...supplyInfo(x,p,new Set([...seen,p.id])),used:0}));
 const supQ={};for(const x of sup)if(x.usable>1e-9)supQ[x.item]=(supQ[x.item]||0)+x.usable;
 /* the book, except items you pinned to one recipe (lock) */
 const lim=p.lim||{},off=new Set(p.noraw||[]),choice=p.lock||{};
 /* which recipes may run */
 const ok=r=>{const c=choice[r.p[0][0]];return c?c===r.id:inBook(r,p)};
 const make={};for(const r of D.recipes)if(ok(r))for(const[i]of r.p){if(choice[i]==="import"&&r.p[0][0]===i)continue;(make[i]=make[i]||[]).push(r)}
 /* scope: everything reachable from the targets */
 const items=new Set(),recs=new Set(),st=p.targets.map(t=>t[0]);
 while(st.length){const i=st.pop();if(items.has(i))continue;items.add(i);
  for(const r of make[i]||[])if(!recs.has(r)){recs.add(r);for(const[j]of[...r.i,...r.p])st.push(j)}}
 /* columns */
 const V=[],col=(type,o)=>{V.push({type,...o});return V.length-1};
 const xr=new Map();for(const r of recs)xr.set(r,col("r",{r}));
 const I=[...items],ix={};
 const maxT=p.targets.filter(t=>t[2]),fixed={};for(const t of p.targets)if(!t[2])fixed[t[0]]=(fixed[t[0]]||0)+t[1];
 const z=maxT.length?col("z",{}):-1;
 for(const i of I){const c=ix[i]={};
  if(RAW.has(i)&&!off.has(i))c.raw=col("raw",{i});
  else if(!RAW.has(i)&&(choice[i]==="import"||lim[i]!=null))c.imp=col("imp",{i});
  if(supQ[i])c.sup=col("sup",{i});
  c.left=col("left",{i});
  c.miss=col("miss",{i})}
 const cons=[];
 /* p.water "left": byproduct water isn't fed back into other steps; it all goes to leftovers (for wet concrete,
    say) and the machines that need water get fresh water. Two balances instead of one. */
 const noLoop=new Set(p.water==="left"?["Water"]:[]);
 for(const i of I){const a=[],c=ix[i],sep=noLoop.has(i),made=[];
  for(const r of recs){let v=0,m=0;for(const[j,n]of r.p)if(j===i)m+=perMin(r,n);for(const[j,n]of r.i)if(j===i)v-=perMin(r,n);
   if(sep){if(m)made.push([xr.get(r),m])}else v+=m;if(v)a.push([xr.get(r),v])}
  for(const k of["raw","imp","sup","miss"])if(c[k]!=null)a.push([c[k],1]);
  if(sep)cons.push({a:[...made,[c.left,-1]],op:"=",b:0});else a.push([c.left,-1]);
  for(const t of maxT)if(t[0]===i)a.push([z,-1]);
  cons.push({a,op:"=",b:fixed[i]||0});
  const cap=lim[i];if(cap!=null){const k=c.raw!=null?c.raw:c.imp;if(k!=null)cons.push({a:[[k,1]],op:"<=",b:cap})}
  if(c.sup!=null){cons.push({a:[[c.sup,1]],op:"<=",b:supQ[i]});
   /* supplies feed machines, not the targets themselves */
   const u=[[c.sup,1]];for(const r of recs)for(const[j,n]of r.i)if(j===i)u.push([xr.get(r),-perMin(r,n)]);cons.push({a:u,op:"<=",b:0})}}
 const nv=V.length,costs=(res,pow,M)=>V.map(v=>v.type==="raw"?res*rawWeight(v.i):v.type==="r"?pow*recipePower(v.r)+1e-6:v.type==="miss"?(RAW.has(v.i)?M/1e3:M):0);
 const out={rows:[],inputs:{},surplus:{},power:0,mach:0,loops:false,sup,edges:[],prio:p.prio||"res",miss:{},status:"ok"};
 let base=cons;
 if(maxT.length){
  /* first keep anything missing as small as it can be (only fixed targets can need it), then push the max up */
  const mc=V.map(v=>v.type==="miss"?(RAW.has(v.i)?1e-3:1):0),s0=simplex(nv,cons,mc);
  const mm=s0.status==="ok"?s0.value:0,mrow=V.map((v,j)=>[j,mc[j]]).filter(([,w])=>w);
  base=[...cons,{a:mrow,op:"<=",b:mm*(1+1e-6)+1e-9}];
  const c=new Array(nv).fill(0);c[z]=-1;const s=simplex(nv,base,c);
  if(s.status!=="ok"){out.status=s.status;out.maxItems=maxT.map(t=>t[0]);return out}
  out.z=s.x[z];base=[...base,{a:[[z,1]],op:">=",b:s.x[z]*(1-1e-7)}]}
 const go=c=>simplex(nv,base,c);let s;
 const prio=p.prio||"res";
 if(prio==="res")s=go(costs(1,1e-5,1e4));
 else if(prio==="power")s=go(costs(1e-4,1,1e6));
 else{const a=go(costs(1,0,1e4)),b=go(costs(0,1,1e6));
  if(a.status==="ok"&&b.status==="ok"){const val=(x,f)=>V.reduce((t,v,j)=>t+f(v)*x[j],0);
   const R0=Math.max(1e-6,val(a.x,v=>v.type==="raw"?rawWeight(v.i):0)),P0=Math.max(1e-6,val(b.x,v=>v.type==="r"?recipePower(v.r):0));
   s=go(costs(1/R0,1/P0,1e4/Math.min(R0,P0)))}else s=a}
 if(s.status!=="ok"){out.status=s.status;return out}
 const x=s.x,E=1e-7;
 /* turn the solution into steps and lines */
 const src={},snk={};const add=(o,i,e)=>{(o[i]=o[i]||[]).push(e)};
 for(const[r,j]of xr){const n=x[j];if(n<E)continue;const key="r:"+r.id;out.rows.push({r,item:r.p[0][0],n,depth:0,key});
  for(const[i,a]of r.p)add(src,i,{k:key,q:perMin(r,a)*n});
  for(const[i,a]of r.i)add(snk,i,{k:key,q:perMin(r,a)*n})}
 for(const i of I){const c=ix[i],g=k=>c[k]!=null?x[c[k]]:0;
  const inq=g("raw")+g("imp")+g("miss");if(inq>E){out.inputs[i]=inq;if(g("miss")>E)out.miss[i]=g("miss")}
  let sq=g("sup");
  const tq=(fixed[i]||0)+maxT.filter(t=>t[0]===i).length*(out.z||0);if(tq>E)add(snk,i,{k:"out:"+i,q:tq,t:1});
  if(g("left")>E){out.surplus[i]=g("left");add(snk,i,{k:"left:"+i,q:g("left"),t:1})}
  /* supplies first, into machines only */
  for(const y of sup){if(y.item!==i||sq<E)continue;let u=Math.min(sq,y.usable);sq-=u;y.used=u;
   for(const d of snk[i]||[]){if(u<E)break;if(d.t)continue;const v=Math.min(u,d.q);if(v>E){out.edges.push({src:"sup:"+y.k,dst:d.k,item:i,q:v});d.q-=v;u-=v}}}
  if(inq>E)add(src,i,{k:"in:"+i,q:inq})}
 /* depth: steps from a target */
 const dep={};const byKey=new Map(out.rows.map(w=>[w.key,w]));
 for(const t of p.targets)dep["out:"+t[0]]=0;
 for(let pass=0;pass<out.rows.length+2;pass++)for(const w of out.rows){let d=Infinity;
  for(const[i]of w.r.p)for(const s2 of snk[i]||[])if(s2.k in dep)d=Math.min(d,dep[s2.k]+1);if(d<Infinity&&d!==dep[w.key])dep[w.key]=d}
 for(const w of out.rows)w.depth=dep[w.key]??99;
 const dk=k=>k in dep?dep[k]:k.startsWith("in:")?999:-1;
 /* match makers to users, item by item: deep sources to deep sinks, skipping a step feeding itself */
 for(const i of new Set([...Object.keys(src),...Object.keys(snk)])){
  const S2=(src[i]||[]).filter(e=>e.q>E).sort((a,b)=>dk(b.k)-dk(a.k)),K=(snk[i]||[]).filter(e=>e.q>E).sort((a,b)=>dk(b.k)-dk(a.k));
  const sep=noLoop.has(i);
  for(const a of S2)for(const b of K){if(a.q<E)break;if(b.q<E||a.k===b.k||sep&&a.k.startsWith("r:")&&b.k.startsWith("r:"))continue;const v=Math.min(a.q,b.q);out.edges.push({src:a.k,dst:b.k,item:i,q:v});a.q-=v;b.q-=v}}
 out.rows.sort((a,b)=>a.depth-b.depth);
 clocks(out,p);
 out.score=Object.entries(out.inputs).reduce((t,[i,q])=>t+(RAW.has(i)?rawWeight(i)*q:0),0);
 return out}

/* ---------- machines and clocks ----------
   Fill up (default): as many machines at 100% as fit, plus one for the rest (4.5 → 4 × 100% + 1 × 50%).
   Even: every machine at the same clock (4.5 → 5 × 90%). A step in p.split gets its machines grouped by where
   its main product goes: one group per machine it feeds, each sized for that machine (and clocked as above). */
const clockList=(n,even)=>{if(n<1e-9)return[];
 if(even){const c=Math.ceil(n-1e-6);return[[c,n/c]]}
 let f=Math.floor(n+1e-6),r=n-f;if(r<1e-6)r=0;const l=[];if(f>0)l.push([f,1]);if(r)l.push([1,r]);return l};
const flatClocks=g=>g.flatMap(x=>x.list.flatMap(([c,k])=>Array(c).fill(k)));
function clocks(R,p){const even=p.clock==="even",split=new Set(p.split||[]),by=new Map(R.rows.map(w=>[w.key,w]));
 for(const w of R.rows)w.groups=[{to:null,list:clockList(w.n,even)}];
 for(const w of R.rows){const outs=R.edges.filter(e=>e.src===w.key&&e.item===w.item);
  /* the machines this step feeds: one share per consumer machine, sized by that machine's clock */
  const parts=[];
  for(const e of outs){const c=by.get(e.dst);
   if(!c){parts.push({to:e.dst.startsWith("out:")?"target":e.dst.startsWith("left:")?"leftover":D.items[e.item].n,q:e.q});continue}
   const cl=flatClocks(c.groups),tot=cl.reduce((a,b)=>a+b,0)||1;
   cl.forEach((k,j)=>parts.push({to:`${D.items[c.item].n}${cl.length>1?" "+(j+1):""}`,q:e.q*k/tot}))}
  w.canSplit=parts.length>1;
  if(!w.canSplit||!split.has(w.r.id))continue;
  const rate=perMin(w.r,w.r.p.find(x=>x[0]===w.item)[1]);
  w.groups=parts.map(x=>({to:x.to,list:clockList(x.q/rate,even)})).filter(g=>g.list.length);w.split=true}
 R.power=0;R.mach=0;
 for(const w of R.rows){const base=recipePower(w.r);w.cnt=0;w.mw=0;
  for(const g of w.groups)for(const[c,k]of g.list){w.cnt+=c;w.mw+=c*base*Math.pow(k,1.321929)}
  R.power+=w.mw;R.mach+=w.cnt}}

/* load recipe data into the globals above */
function loadData(d){D=d;RAW=new Set(d.raw);BY={};NAME2ID={};
 for(const r of d.recipes)for(const[p]of r.p)(BY[p]=BY[p]||[]).push(r);
 for(const i in d.items)NAME2ID[d.items[i].n.toLowerCase()]=i}
