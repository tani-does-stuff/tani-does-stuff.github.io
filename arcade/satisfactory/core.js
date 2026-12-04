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
 read(){try{const s=JSON.parse(localStorage.getItem(KEY))||{};s.plans=s.plans||{};s.gone=s.gone||{};return s}catch(_){return{plans:{},gone:{},cur:null}}},
 merge(s){const cur=this.read(),gone={...cur.gone,...(s.gone||{})},plans={};
  for(const src of [cur.plans,s.plans||{}])for(const[id,p]of Object.entries(src)){const old=plans[id];if(!old||(p.updated||0)>=(old.updated||0))plans[id]=p}
  for(const[id,t]of Object.entries(gone)){if(plans[id]&&(plans[id].updated||0)<=t)delete plans[id];else if(plans[id])delete gone[id]}
  /* forget deletions after 60 days */
  for(const[id,t]of Object.entries(gone))if(Date.now()-t>5184e6)delete gone[id];
  s.plans=plans;s.gone=gone;return s},
 write(s){try{this.merge(s);localStorage.setItem(KEY,JSON.stringify(s));return true}catch(_){return false}}
};
/* ask the browser to keep this site's storage even when space runs low (Chrome grants it to sites you use) */
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persisted().then(p=>p||navigator.storage.persist())}catch(_){}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const blank=()=>({id:uid(),name:"",targets:[],choice:{},supplies:[],bundle:{},layout:{}});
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
const packOne=p=>{const o={v:2,id:p.id,n:p.name,t:p.targets,c:p.choice,s:p.supplies||[]},l={};
 for(const k of["h","v"])if(p.layout&&p.layout[k]&&Object.keys(p.layout[k]).length)l[k]=p.layout[k];
 if(Object.keys(l).length)o.l=l;return o};
/* withLinks bundles the linked plans so a share link or file carries the whole chain */
const pack=(p,withLinks)=>{const o=packOne(p);if(withLinks){const l=linked(p);if(Object.keys(l).length)o.b=Object.values(l).map(packOne)}return o};
function unpackOne(o){if(!o||!Array.isArray(o.t))throw 0;const p=blank();if(o.id)p.id=String(o.id).slice(0,40);p.name=String(o.n||"").slice(0,60);
 p.targets=o.t.filter(t=>Array.isArray(t)&&D.items[t[0]]&&+t[1]>0).map(t=>[t[0],+t[1]]);
 for(const[k,v]of Object.entries(o.c||{}))if(D.items[k]&&(v==="import"||D.recipes.some(r=>r.id===v)))p.choice[k]=v;
 p.supplies=(Array.isArray(o.s)?o.s:[]).filter(x=>x&&D.items[x.item]&&typeof x.src==="string").map(x=>({src:x.src.slice(0,40),item:x.item,q:Math.max(0,+x.q||0),keep:Math.max(0,+x.keep||0),unit:x.unit==="pct"?"pct":"min",left:!!x.left}));
 if(o.l&&typeof o.l==="object")for(const k of["h","v"]){const m=o.l[k];if(!m||typeof m!=="object")continue;p.layout[k]={};
  for(const[key,v]of Object.entries(m))if(Array.isArray(v)&&isFinite(v[0])&&isFinite(v[1]))p.layout[k][String(key).slice(0,80)]=[Math.round(+v[0]),Math.round(+v[1])]}
 return p}
function unpack(o){const p=unpackOne(o);if(Array.isArray(o.b))for(const b of o.b){try{const q=unpackOne(b);if(q.id!==p.id)p.bundle[q.id]=q}catch(_){}}return p}

/* ---------- solver ---------- */
const perMin=(r,amt)=>amt*60/r.t;
function defaultRecipe(item){
 const c=BY[item]||[];
 const ok=r=>!/^Unpackage/.test(r.n)&&!/^Packaged/.test(r.n);
 return (c.find(r=>!r.a&&r.p[0][0]===item&&ok(r))||c.find(r=>!r.a&&ok(r))||c.find(r=>r.p[0][0]===item&&ok(r))||c[0]||null);
}
function recipeFor(item,p=plan){
 const ch=p.choice[item];if(ch==="import")return null;
 if(ch){const r=D.recipes.find(r=>r.id===ch);if(r)return r}
 return RAW.has(item)?null:defaultRecipe(item);
}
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
function solve(p=plan,seen=new Set()){
 /* edges: every flow of an item between two nodes. Node keys:
    r:<recipe> a production step · in:<item> mined/imported · out:<item> a target · left:<item> a leftover · sup:<n> a supply */
 const rows=new Map(),inputs={},spare={},edges=new Map();let loops=false;
 const sup=(p.supplies||[]).map((x,k)=>({k,item:x.item,...supplyInfo(x,p,new Set([...seen,p.id])),used:0})),pool={};
 for(const x of sup)if(x.usable>1e-9)(pool[x.item]=pool[x.item]||[]).push(x);
 const edge=(src,dst,item,q)=>{const k=src+"|"+dst+"|"+item,e=edges.get(k)||{src,dst,item,q:0};e.q+=q;edges.set(k,e)};
 function need(item,qty,depth,dst){
  for(const s of spare[item]||[]){if(qty<=1e-9)break;const u=Math.min(s.q,qty);if(u>1e-9){s.q-=u;qty-=u;edge(s.src,dst,item,u)}}
  if(qty<=1e-9)return;
  if(depth>0)for(const x of pool[item]||[]){if(qty<=1e-9)break;const u=Math.min(x.usable-x.used,qty);if(u>1e-9){x.used+=u;qty-=u;edge("sup:"+x.k,dst,item,u)}}
  if(qty<=1e-9)return;
  const r=recipeFor(item,p);
  if(!r||depth>40){if(r)loops=true;inputs[item]=(inputs[item]||0)+qty;edge("in:"+item,dst,item,qty);return}
  const out=r.p.find(p=>p[0]===item),n=qty/perMin(r,out[1]),key="r:"+r.id;
  const row=rows.get(r.id)||{r,item,n:0,depth,key};row.n+=n;row.depth=Math.min(row.depth,depth);rows.set(r.id,row);
  edge(key,dst,item,qty);
  for(const p of r.p)if(p[0]!==item)(spare[p[0]]=spare[p[0]]||[]).push({src:key,q:perMin(r,p[1])*n});
  for(const[i,a]of r.i)need(i,perMin(r,a)*n,depth+1,key);
 }
 p.targets.forEach(([it,q])=>need(it,q,0,"out:"+it));
 const surplus={};
 for(const[item,list]of Object.entries(spare))for(const s of list)if(s.q>1e-6){surplus[item]=(surplus[item]||0)+s.q;edge(s.src,"left:"+item,item,s.q)}
 let power=0,mach=0;
 for(const row of rows.values()){
  const m=D.machines[row.r.m],base=row.r.pw??m.p,cnt=Math.ceil(row.n-1e-9),clk=cnt?row.n/cnt:0;
  row.cnt=cnt;row.clk=clk;row.mw=cnt*base*Math.pow(clk,1.321929);power+=row.mw;mach+=cnt;
 }
 return{rows:[...rows.values()].sort((a,b)=>a.depth-b.depth),inputs,surplus,power,mach,loops,sup,edges:[...edges.values()]};
}


/* load recipe data into the globals above */
function loadData(d){D=d;RAW=new Set(d.raw);BY={};NAME2ID={};
 for(const r of d.recipes)for(const[p]of r.p)(BY[p]=BY[p]||[]).push(r);
 for(const i in d.items)NAME2ID[d.items[i].n.toLowerCase()]=i}
