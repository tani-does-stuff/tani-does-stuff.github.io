/* Belt and pipe check, and the hard drive advisor. Needs core.js. No page code, so tools can run it in node. */
const BELTS=[60,120,270,480,780,1200],PIPES=[300,600];
const capOf=(item,t)=>D.items[item].l?PIPES[t.pipe-1]:BELTS[t.belt-1];
/* every belt or pipe run of a solved plan, too-fast ones first. A run is one line between two places; where a
   step sends one item to several places, or takes it from several, the shared trunk is a run of its own. */
function beltLines(R,t){
 const by=new Map(R.rows.map(w=>[w.key,w]));
 const name=(k,i)=>by.has(k)?D.items[by.get(k).item].n:k.startsWith("in:")?(RAW.has(i)?"mine":"brought in"):k.startsWith("sup:")?"supply":k.startsWith("out:")?"target":"leftover";
 const out=new Map(),inn=new Map(),add=(m,k,e)=>(m.get(k)||m.set(k,[]).get(k)).push(e);
 for(const e of R.edges){add(out,e.src+"|"+e.item,e);add(inn,e.dst+"|"+e.item,e)}
 const lines=[],sum=l=>l.reduce((s,e)=>s+e.q,0),uniq=l=>[...new Set(l)].join(", ");
 const push=(item,q,from,to,keys)=>{const cap=capOf(item,t),n=Math.ceil(q/cap-1e-6),T=D.items[item].l?PIPES:BELTS,f=T.findIndex(c=>q<=c+1e-6);
  lines.push({item,q,from,to,keys,cap,n:Math.max(1,n),over:n>1,fix:n>1&&f>=0?f+1:0,pipe:!!D.items[item].l})};
 for(const e of R.edges)push(e.item,e.q,name(e.src,e.item),name(e.dst,e.item),[e.src,e.dst]);
 for(const l of out.values())if(l.length>1)push(l[0].item,sum(l),name(l[0].src,l[0].item),uniq(l.map(e=>name(e.dst,e.item))),[l[0].src]);
 for(const l of inn.values())if(l.length>1&&by.has(l[0].dst))push(l[0].item,sum(l),uniq(l.map(e=>name(e.src,e.item))),name(l[0].dst,l[0].item),[l[0].dst]);
 return lines.sort((a,b)=>b.over-a.over||b.q/b.cap-a.q/a.cap)}
/* steps where a single machine at 100% is already faster than the belt: clock it down to this */
function fastMachines(R,t){const l=[];for(const w of R.rows)for(const[item,a]of[...w.r.i,...w.r.p]){const one=perMin(w.r,a),cap=capOf(item,t),top=Math.max(0,...flatClocks(w.groups));
 if(one*top>cap+1e-6)l.push({w,item,clock:cap/one,cap})}return l}

/* ---- hard drive advisor: each alternate you haven't ticked, tried on its own ---- */
/* the plans it's judged against: the whole factory the plan is in, or just the plan */
const advScope=p=>inFactory(p)?partsOf(p.factory).filter(q=>q.targets.length):[p];
/* solve the scope with one more recipe ticked; factory parts are changed in place and put back */
function advEval(p,rid){
 const parts=advScope(p),books=parts.map(q=>q.book);
 try{if(rid)for(const q of parts)q.book={on:[...((q.book||{}).on||[]),rid],off:((q.book||{}).off)||[]};
  let raw,mach,power,z=0,miss=0,used=false,Rs;
  if(inFactory(p)){const F=factorySolve(p.factory);Rs=F.parts.map(x=>x.R).filter(Boolean);raw=F.raw;mach=F.mach;power=F.power}
  else{const R=solve(p);Rs=[R];raw=R.inputs||{};mach=R.mach;power=R.power}
  for(const R of Rs){if(R.status!=="ok")return null;z+=R.z||0;for(const q of Object.values(R.miss||{}))miss+=q;if(rid&&R.rows.some(w=>w.r.id===rid))used=true}
  const res={},total=Object.entries(raw).reduce((s,[i,q])=>{if(RAW.has(i)&&i!=="Water"&&q>1e-6){res[i]=q;return s+q}return s},0);
  return{res,total,w:Object.entries(res).reduce((s,[i,q])=>s+rawWeight(i)*q,0),mach,power,z,miss,used}}
 finally{parts.forEach((q,k)=>q.book=books[k])}}
/* alternates worth trying: not ticked yet, and making something this plan's chain could ever need */
function advCandidates(p){
 const items=new Set(),st=advScope(p).flatMap(q=>q.targets.map(t=>t[0]));
 while(st.length){const i=st.pop();if(items.has(i))continue;items.add(i);for(const r of BY[i]||[])if(!RAW.has(i))for(const[j]of r.i)st.push(j)}
 const on=new Set((p.book||{}).on||[]);
 return D.recipes.filter(r=>r.a&&!on.has(r.id)&&r.p.some(([i])=>items.has(i)))}
/* how much better than now, as a share: more output for MAX plans, otherwise what the plan aims to save */
function advGain(now,then,prio){
 if(!then||then.miss>now.miss+1e-3)return null;
 const less=(a,b)=>a>1e-9?(a-b)/a:0;
 if(now.z>1e-6)return then.z/now.z-1;
 return prio==="power"?less(now.power,then.power):prio==="bal"?(less(now.w,then.w)+less(now.power,then.power))/2:less(now.w,then.w)}
