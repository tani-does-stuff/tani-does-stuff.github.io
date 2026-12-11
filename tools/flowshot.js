// Production Line flow diagram screenshots: the whole diagram for a few test plans (steel, aluminium with its
// water loop, a plastic/rubber recycle loop, oil). Needs the site served on :8765.
// usage: node tools/flowshot.js tag [width=1400; under 640 = top-to-bottom layout] [smooth|jagged]
const {chromium}=require('playwright');
const PLANS={
 steel:{t:[["ModularFrame",10],["SteelPlate",20],["SteelPipe",20],["IronPlateReinforced",10]]},
 alu:{t:[["AluminumPlate",30],["AluminumPlateReinforced",10]]},
 loop:{t:[["Plastic",60],["Rubber",60]],c:{Plastic:"Alternate_Plastic_1",Rubber:"Alternate_RecycledRubber"}},
 alu2:{t:[["AluminumIngot",120]],c:{AluminumScrap:"Alternate_ElectroAluminumScrap"}},
 oil:{t:[["Computer",5],["ModularFrameHeavy",3],["Plastic",30]]},
};
(async()=>{const tag=process.argv[2]||'x',w=+(process.argv[3]||1400),lines=process.argv[4]||'smooth';const b=await chromium.launch();const errs=[];
for(const [k,p] of Object.entries(PLANS)){
 const pg=await b.newPage({viewport:{width:w,height:1700}});pg.on('pageerror',e=>errs.push(k+': '+e.message));
 await pg.addInitScript(([k,p,lines])=>{const KEY="tds.arcade.satisfactory.v1";localStorage.setItem(KEY,JSON.stringify({plans:{},gone:{},draft:{v:2,id:"t"+k,n:k,t:p.t,c:p.c||{},s:[]},draftId:"t"+k}));localStorage.setItem(KEY+".view","flow");localStorage.setItem(KEY+".lines",lines)},[k,p,lines]);
 await pg.goto('http://localhost:8765/arcade/satisfactory/');await pg.waitForSelector('.flow svg',{timeout:15000});await pg.waitForTimeout(400);
 await pg.addStyleTag({content:'.flow{height:'+(+(process.argv[5]||900))+'px!important}'});await pg.waitForTimeout(100);await pg.click('[data-fz="fit"]').catch(()=>{});await pg.waitForTimeout(200);
 await pg.mouse.move(0,0);const dims=await pg.evaluate(()=>{const svg=document.querySelector('.flow svg'),vp=svg.querySelector('.vp');vp.removeAttribute('transform');svg.classList.remove('hl');const sr=svg.getBoundingClientRect();let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const el of vp.children){const r=el.getBoundingClientRect();x0=Math.min(x0,r.left-sr.left);y0=Math.min(y0,r.top-sr.top);x1=Math.max(x1,r.right-sr.left);y1=Math.max(y1,r.bottom-sr.top)}const b={x:x0,y:y0,width:x1-x0,height:y1-y0};svg.setAttribute('viewBox',`${b.x-20} ${b.y-20} ${b.width+40} ${b.height+40}`);const f=document.querySelector('.flow');const w=Math.round(b.width+40),h=Math.round(b.height+40);f.style.cssText=`position:fixed;left:0;top:0;z-index:999;width:${w}px;height:${h}px;margin:0;background:#07110b`;f.querySelector('.fz').style.display='none';f.querySelector('.zl').style.display='none';return[w,h]});
 await pg.waitForTimeout(150);
 await (await pg.$('.flow')).screenshot({path:require('path').join(__dirname,'out',`flow-${tag}-${k}.png`)});
 await pg.close()}
console.log('errors',errs);await b.close()})();
