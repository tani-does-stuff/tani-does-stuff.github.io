/* A simple Hexfield bot for headless games (rules.js + exp.js in Node). play(players, opts, seed) -> {s, turns, winner, errs}. Used by hexsim.js. */
const fs=require('fs'),D=require('path').join(__dirname,'../arcade/boardgames/hexfield')+'/';
global.window=globalThis;eval(fs.readFileSync(D+'exp.js','utf8'));eval(fs.readFileSync(D+'rules.js','utf8'));
const R=globalThis.HexRules,X=globalThis.HexExp;
const total=r=>r.reduce((a,b)=>a+b,0),has=(r,c)=>c.every((v,i)=>r[i]>=v);
function mkRand(seed){let s=seed>>>0||1;return()=>{s=s+0x6D2B79F5>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function vScore(s,v){const g=R.geo(s.layout);let sc=0;const seen=new Set();for(const h of g.verts[v].hexes){const x=s.hexes[h];if(x.t==='desert')continue;sc+=R.PIPS[x.num];seen.add(x.t)}return sc+seen.size*1.5}
function act(s,p,a,rand){const e=R.apply(s,p,a,rand);return e}
/* free building spots my roads could still reach (within 4 road lengths, not through other players' buildings) */
function homeSpots(s,p){const g=R.geo(s.layout);const start=new Set();s.vert.forEach((b,v)=>{if(b&&b.p===p)start.add(v)});s.edge.forEach((o,e)=>{if(o===p){start.add(g.edges[e].a);start.add(g.edges[e].b)}});
 const land=h=>s.hexes[h].t!=='sea'&&!s.hexes[h].fog;let fr=[...start],seen=new Set(fr),n=0;
 for(let d=0;d<=4&&fr.length;d++){const nx=[];for(const v of fr){if(!s.vert[v]&&g.verts[v].adj.every(a=>!s.vert[a])&&g.verts[v].hexes.some(land))n++;if(s.vert[v]&&s.vert[v].p!==p)continue;for(const e of g.verts[v].edges){if(s.edge[e]!==-1&&s.edge[e]!==p)continue;if(s.ship&&s.ship[e]!==-1)continue;if(!g.edges[e].hexes.some(land))continue;const w=g.edges[e].a===v?g.edges[e].b:g.edges[e].a;if(!seen.has(w)){seen.add(w);nx.push(w)}}}fr=nx}
 return n}
/* a free spot of land that one of my ships already touches */
function shipSpot(s,p){if(!s.ship)return 0;const g=R.geo(s.layout);let n=0;s.ship.forEach((o,e)=>{if(o!==p)return;for(const v of [g.edges[e].a,g.edges[e].b])if(!s.vert[v]&&g.verts[v].adj.every(a=>!s.vert[a])&&g.verts[v].hexes.some(h=>s.hexes[h].t!=='sea'&&!s.hexes[h].fog))n++});return n}
function want(s,p){const me=s.players[p],v=R.view(s,p);if(me.left.city&&s.vert.some(b=>b&&b.p===p&&!b.city))return v.cost.city;if(me.left.stall){if(s.ship&&me.left.ship&&homeSpots(s,p)<=3&&!shipSpot(s,p))return v.cost.ship;return v.cost.stall}return v.cost.dev}
function botStep(s,p,rand,opt){
  const v=R.view(s,p),me=s.players[p],L=v.legal,g=R.geo(s.layout);
  if(s.phase==='gold'&&s.gold&&s.gold[p]){const n=Math.min(s.gold[p],s.bank.reduce((a,b)=>a+b,0)),w=want(s,p),res=[0,0,0,0,0];for(let k=0;k<n;k++){let r=[0,1,2,3,4].filter(i=>s.bank[i]>res[i]).sort((a,b)=>(w[b]-me.res[b]-res[b])-(w[a]-me.res[a]-res[a]))[0];res[r]++}return act(s,p,{k:'gold',res},rand)}
  if(s.phase==='vote'&&s.vote&&!s.vote.votes[p]){const res=[0,0,0,0,0];const n=Math.min(rand()<.5?1:0,total(me.res));for(let k=0;k<n;k++){const r=me.res.indexOf(Math.max(...me.res.map((c,i)=>c-res[i])));res[r]++}return act(s,p,{k:'vote',id:s.vote.id,side:rand()<.5?'yes':'no',res},rand)}
  if(s.phase==='discard'&&s.discard[p]){const res=[0,0,0,0,0];let n=s.discard[p];while(n--){const r=me.res.map((c,i)=>c-res[i]).reduce((b,c,i,a)=>c>a[b]?i:b,0);res[r]++}return act(s,p,{k:'discard',res},rand)}
  if(s.trade&&s.trade.from!==p&&s.trade.resp[p]==null)return act(s,p,{k:'decline',id:s.trade.id},rand);
  if(s.turn!==p)return 'wait';
  switch(s.phase){
    case 'draft':{const pref=opt.pref||null;const o=s.draft.offer;const c=pref&&o.includes(pref[p])?pref[p]:o[Math.floor(rand()*o.length)];return act(s,p,{k:'pick',c},rand)}
    case 'setup':if(s.setup.need==='stall'){const g=R.geo(s.layout),coast=x=>s.ship&&s.setup.step>=s.n&&g.verts[x].hexes.some(h=>s.hexes[h].t==='sea')?4:0;const b=L.stall.sort((a,c)=>vScore(s,c)+coast(c)-vScore(s,a)-coast(a))[0];return act(s,p,{k:'place',v:b},rand)}return act(s,p,{k:'road',e:L.road[Math.floor(rand()*L.road.length)]},rand);
    case 'roll':return act(s,p,{k:'roll'},rand);
    case 'robber':{const lead=s.players.map((_,i)=>i).filter(i=>i!==p).sort((a,b)=>R.vpPublic(s,b)-R.vpPublic(s,a))[0];const sc=h=>{let x=0;for(const vv of g.hexes[h].v){const b=s.vert[vv];if(b)x+=(b.p===p?-3:b.p===lead?2:1)*(b.city?2:1)}return x*(R.PIPS[s.hexes[h].num]||0)};const t=L.robber.sort((a,b)=>sc(b)-sc(a))[0];return act(s,p,{k:'robber',h:t},rand)}
    case 'steal':return act(s,p,{k:'steal',p:s.steal[0]},rand);
    case 'roads':return L.road.length?act(s,p,{k:'road',e:L.road[0]},rand):L.ship&&L.ship.length?act(s,p,{k:'ship',e:L.ship[0]},rand):act(s,p,{k:'end'},rand);
    case 'propose':return act(s,p,{k:'propose',i:Math.floor(rand()*2)},rand);
    case 'sbp':{if(L.city.length)return act(s,p,{k:'city',v:L.city[0]},rand);if(L.stall.length)return act(s,p,{k:'stall',v:L.stall.sort((a,c)=>vScore(s,c)-vScore(s,a))[0]},rand);return act(s,p,{k:'pass'},rand)}
    case 'main':return mainStep(s,p,rand,v);
  }
  return 'stuck '+s.phase;
}
function mainStep(s,p,rand,v){
  const me=s.players[p],L=v.legal,g=R.geo(s.layout);
  if(s.trade)return act(s,p,{k:'cancel'},rand);
  if(v.canReroll){const got=s.log.slice(-12).some(l=>l[0]==='prod'&&l[1]===p);if(!got)return act(s,p,{k:'sig'},rand)}
  // signature moves (simple timing)
  if(me.ch&&!me.sig&&me.ch!=='gambler'){
    const c=me.ch;let a=null;
    if(c==='quartermaster'){if(me.res.reduce((a,b)=>a+b,0)>=7)a={k:'sig'}}
    else if(c==='surveyor'&&s.turnNo>8)a={k:'sig'};
    else if(c==='shepherd'&&g.hexes[s.robber].v.some(vv=>s.vert[vv]&&s.vert[vv].p===p))a={k:'sig'};
    else if(c==='scholar'&&s.turnNo>4)a={k:'sig'};
    else if(c==='smith'&&s.vert.some(b=>b&&b.p===p&&!b.city))a={k:'sig'};
    else if(c==='navigator'&&s.turnNo>6&&has(me.res,v.cost.stall))a={k:'sig'};
    else if(c==='marshal'&&s.players.filter((_,i)=>i!==p&&R.vpPublic(s,i)>R.vpPublic(s,p)).length>=2)a={k:'sig'};
    if(a&&!act(s,p,a,rand))return '';
  }
  if(v.orders&&!s.ordered){for(let i=0;i<3;i++){const o=v.orders.row[i];if(!o||v.orders.why[i]||!has(me.res,o.cost))continue;if(o.rw==='vp'||o.rw==='city'||o.rw==='stall'&&L.stall.length===0&&false||o.rw==='dev'||o.rw==='pick3'||o.rw==='roads'||o.rw==='stall'){const a={k:'fulfil',i};if(o.rw==='pick3'){const w=want(s,p);const pk=[0,0,0,0,0];let n=3;for(let r=0;r<5&&n;r++){while(n&&pk[r]<Math.max(0,w[r]-me.res[r]+o.cost[r])&&s.bank[r]>pk[r]){pk[r]++;n--}}for(let r=0;n;r=(r+1)%5)if(s.bank[r]>pk[r]){pk[r]++;n--}a.pick=pk}if(!act(s,p,a,rand))return ''}}}
  if(L.city.length)return act(s,p,{k:'city',v:L.city.sort((a,c)=>vScore(s,c)-vScore(s,a))[0]},rand);
  if(L.stall.length)return act(s,p,{k:'stall',v:L.stall.sort((a,c)=>vScore(s,c)-vScore(s,a))[0]},rand);
  // play cards
  const dv=(v.players[p].dev||[]).filter(d=>!d.fresh&&d.k!=='vp');
  if(!s.devPlayed&&dv.length){const d=dv[0];let a={k:'play',card:d.k};if(d.k==='plenty'){const w=want(s,p);const n=w.map((x,i)=>x-me.res[i]);const r1=n.indexOf(Math.max(...n));a.r1=r1;a.r2=r1}if(d.k==='monopoly')a.r=[0,1,2,3,4].sort((x,y)=>s.players.reduce((t,q,i)=>t+(i!==p?q.res[y]:0),0)-s.players.reduce((t,q,i)=>t+(i!==p?q.res[x]:0),0))[0];if(!act(s,p,a,rand))return ''}
  // roads toward a free good spot (only when no spot to build)
  // sail: no spot to settle, so build a ship toward free land on an island I haven't settled
  if(s.ship&&me.left.stall&&!L.stall.length&&L.ship.length&&has(me.res,v.cost.ship)&&homeSpots(s,p)<=3&&!shipSpot(s,p)){
    const tg=g.verts.map((_,i)=>i).filter(i=>!s.vert[i]&&g.verts[i].adj.every(a=>!s.vert[a])&&g.verts[i].hexes.some(h=>s.hexes[h].t!=='sea'&&!s.hexes[h].fog&&!me.home.includes(s.isle[h])));
    const fog=g.hexes.map((_,i)=>i).filter(i=>s.hexes[i].fog);
    const pts=tg.map(i=>g.verts[i]).concat(fog.map(i=>g.hexes[i]));
    if(pts.length){const d=e=>{const ed=g.edges[e];return Math.min(...pts.map(q=>Math.hypot(q.x-ed.mx,q.z-ed.mz)))};const e=L.ship.slice().sort((a,b)=>d(a)-d(b))[0];return act(s,p,{k:'ship',e},rand)}}
  if(L.road.length&&me.left.stall&&!R.legal(s,p).stall.length){const free=v.legal.road.map(e=>{const ed=g.edges[e];return[e,Math.max(...[ed.a,ed.b].map(x=>!s.vert[x]&&g.verts[x].adj.every(y=>!s.vert[y])?vScore(s,x):0))]}).sort((a,b)=>b[1]-a[1]);if(free.length&&(free[0][1]>0||rand()<.3))return act(s,p,{k:'road',e:free[0][0]},rand)}
  if(has(me.res,v.cost.dev)&&s.deck.length&&rand()<.6&&!has(me.res,v.cost.stall))return act(s,p,{k:'buy'},rand);
  // bank trade toward the goal
  const w=want(s,p),need=w.map((n,i)=>n-me.res[i]);const get=need.findIndex(x=>x>0);
  if(get>=0&&s.bank[get]){const give=me.res.findIndex((n,i)=>n-Math.max(0,w[i])>=v.rates[i]&&i!==get);if(give>=0)return act(s,p,{k:'bank',give,get},rand)}
  return act(s,p,{k:'end'},rand);
}
function play(n,opts,seed,o2){
  const rand=mkRand(seed),ps=[...Array(n)].map((_,i)=>({name:'B'+i,color:'#888888'}));
  const s=R.newGame(ps,JSON.parse(JSON.stringify(opts)),rand);let steps=0,errs=[];
  while(s.phase!=='over'&&steps<6000){steps++;
    if(s.phase==='vote'){let any=false;for(let p=0;p<n;p++){if(s.vote&&!s.vote.votes[p]){const e=botStep(s,p,rand,o2||{});if(e)errs.push('vote '+e);any=true;break}}if(any)continue}
    if(s.phase==='gold'){const p=+Object.keys(s.gold)[0];const e=botStep(s,p,rand,o2||{});if(e)errs.push('gold '+e);continue}
    if(s.phase==='discard'){const p=+Object.keys(s.discard)[0];const e=botStep(s,p,rand,o2||{});if(e)errs.push('discard '+e);continue}
    const e=botStep(s,s.turn,rand,o2||{});if(e&&e!=='wait'){errs.push(s.phase+': '+e);if(errs.length>30)break;
      // fall back to ending the turn
      R.apply(s,s.turn,s.phase==='main'?{k:'end'}:s.phase==='sbp'?{k:'pass'}:{k:'roll'},rand)}}
  return {s,steps,errs,winner:s.winner,turns:s.turnNo};
}
module.exports={play,R,X};
