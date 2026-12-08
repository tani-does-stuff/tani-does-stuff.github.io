/* Night Market balance sim: every faction line-up played by simple bots. usage: node tools/nmsim.js [seed] [games per line-up] [players] */
const dir=require('path').join(__dirname,'../arcade/boardgames/nightmarket');process.argv.splice(2,0,dir);require(dir+'/core.js');for(const f of require('fs').readdirSync(dir+'/factions'))if(f.endsWith('.js'))require(dir+'/factions/'+f);
const NM=globalThis.NM,K=NM.K;
let seed=+process.argv[3]||7;const G=+process.argv[4]||200,P=process.argv[5]?[+process.argv[5]]:[2,3,4];
const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646};
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function candidates(s,f){
  const h=s.hands[f];
  if(s.phase==="setup")return NM.homeOptions(s,f).map(c=>({k:"home",c}));
  if(s.phase==="ride")return[{k:"ride",ok:rnd()<.75}];
  if(s.phase==="ambush"){const amb=h.find(c=>c.t==="ambush"&&K.cardFits(c,K.CL[s.battle.c].s));return amb?[{k:"ambush",card:amb.id},{k:"noambush"}]:[{k:"noambush"}]}
  if(s.phase==="discard"){const need=h.length-NM.HAND;return[{k:"discard",cards:h.slice(0,need).map(c=>c.id)}]}
  const A=[];for(const c of h)if(c.t!=="ambush")A.push({k:"craft",card:c.id,w:3});
  for(let i=0;i<12;i++){const n=K.war(s.cl[i],f);
    if(n){for(const x of s.facs){const rt=K.F[x].rules.routes&&K.F[x].rules.routes(s,f);if(!rt)continue;const prev={[i]:null},q=[[i,0]];while(q.length){const[c,d]=q.shift();if(d>=rt.max)continue;for(const j of K.ADJ[c])if(!(j in prev)&&rt.alleys.has(K.alleyKey(c,j))){prev[j]=c;q.push([j,d+1])}}
        for(const t in prev){if(+t===i)continue;const p=[];for(let c=+t;c!=null;c=prev[c])p.unshift(c);if(p.length>2&&h.length)A.push({k:"move",from:i,to:+t,n:Math.max(1,Math.ceil(n*rnd())),via:p,fare:x===f?null:h[Math.floor(rnd()*h.length)].id,w:.8})}}
      for(const j of K.ADJ[i])A.push({k:"move",from:i,to:j,n:Math.max(1,Math.ceil(n*rnd())),w:1});for(const vs of s.facs)if(vs!==f)A.push({k:"battle",c:i,vs,w:2});
      for(const vs of K.tramplable(s,i,f))A.push({k:"stamp",c:i,vs,w:K.F[vs].rules.pests(s,i)>=2||s.cl[i].b.some(b=>b.f===vs)?5:2})}}
  return A.concat(K.F[f].rules.bot?K.F[f].rules.bot(s,K,rnd):[]);
}
function step(s){
  const actor=s.phase==="ambush"?s.battle.def:s.phase==="ride"?s.ride.owner:s.turn,seat=s.seatOf[actor];
  const order=shuffle(candidates(s,actor).map(c=>[c,rnd()*(c.w||1)])).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
  for(const a of order){if(!NM.apply(s,seat,a,rnd))return a.k}
  const e=NM.apply(s,seat,{k:"end"},rnd);if(e)throw new Error("end refused: "+e+" phase "+s.phase);return "end";
}
function check(s){
  for(const f of s.facs){let w=s.fs[f].supply;for(const c of s.cl){if(c.w[f]<0)throw new Error("negative "+f);w+=c.w[f]}if(w!==K.F[f].rules.warriors)throw new Error("warriors "+f+" "+w)}
  s.cl.forEach((c,i)=>{if(c.b.length>K.CL[i].slots)throw new Error("slots")});
  if(s.fs.cats){const h=s.cl.reduce((a,c)=>a+c.b.filter(b=>b.f==="cats").length,0);if(h!==s.fs.cats.hideouts)throw new Error("hideouts")}
  if(s.fs.myco){let sp=s.fs.myco.spores,mu=0;for(const c of s.cl){const n=c.tk.myco||0;if(n<0||n>3)throw new Error("spore cap");sp+=n;mu+=c.b.filter(b=>b.f==="myco").length}if(sp!==20)throw new Error("spores "+sp);if(mu!==s.fs.myco.mushrooms)throw new Error("mushrooms")}
  const cards=s.deck.length+s.discard.length+s.facs.reduce((a,f)=>a+s.hands[f].length,0)+s.facs.reduce((a,f)=>a+s.fs[f].fx.length,0)+(s.fs.tram?s.fs.tram.fare.length:0);
  if(cards!==NM.DECK)throw new Error("cards "+cards);
}
function combos(arr,k){if(!k)return[[]];const out=[];arr.forEach((x,i)=>{for(const r of combos(arr.slice(i+1),k-1))out.push([x,...r])});return out}
for(const n of P){for(const line of combos(NM.ROSTER,n)){if(NM.checkLineup(line,n))continue;
  const src={};const res={none:0},sc={};for(const f of line){res[f]=0;sc[f]=0}let rounds=0;
  for(let g=0;g<G;g++){const order=line.slice();for(let r=0;r<g%n;r++)order.push(order.shift());
    const s=NM.newGame(order.map((f,i)=>({name:"P"+i,color:"#888888"})),{order,starts:process.env.STARTS||"classic"},rnd);
    let k=0;while(!s.winner&&s.turnNo<60&&k<40000){step(s);check(s);k++}
    if(process.env.DIAG)for(const l of s.log)if(l[0]==="pts"){const k=l[1]+':'+String(l[3]).replace(/^\d+ /,'').replace(/^(wrecked|built) .*/,'$1');src[k]=(src[k]||0)+l[2]/G}
    res[s.winner||"none"]++;rounds+=s.turnNo/G;for(const f of line)sc[f]+=s.score[f]/G}
  console.log(n+"p",line.join(" vs ").padEnd(26),line.map(f=>f+" "+Math.round(res[f]/G*100)+"%").join("  "),"| none",res.none,"| rounds",rounds.toFixed(1),"| avg",line.map(f=>sc[f].toFixed(0)).join("/"));if(process.env.DIAG)console.log("   ",Object.entries(src).filter(e=>e[1]>=.8).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+" "+v.toFixed(1)).join(", "))}}
