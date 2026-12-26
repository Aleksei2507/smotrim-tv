// Keep D-pad selection in the same frame, even on a large list in a modal.
module.exports=async page=>{
 const assert=require('node:assert/strict');
 await page.addInitScript(()=>{
  localStorage.clear();
  const movie={id:'tt1234567',name:'Тестовый фильм',type:'movie',year:2025,localized:true,
   description:'Описание фильма. '.repeat(130),trailers:[{source:'abcdefghijk'},{source:'abcdefghijl'}]};
  const people=Array.from({length:80},(_,i)=>({id:'person'+i,name:'Актёр '+i}));
  window.Native={
   request(id,method){
    const data={bootstrap:{movies:[movie],series:[],channels:[],customPlaylist:true},
     catalog:{items:[movie]},'update-check':{status:'idle'},detail:movie,'title-cast':{people}};
    queueMicrotask(()=>window.nativeReply(id,data[method]||{},null));
   },publishHome(){},homeReady(){}
  };
 });
 await page.goto('http://127.0.0.1:8767/index.html');
 const click=k=>page.locator('[data-key="'+k+'"]').first().click();
 await click('home-detail');
 await page.locator('.cast-more').waitFor();
 const measure=async keys=>page.evaluate(async keys=>{
  const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  await frame();await frame();
  const saved=Element.prototype.getBoundingClientRect;
  let reads=0;
  Element.prototype.getBoundingClientRect=function(){reads++;return saved.call(this);};
  const transitions=new Set(),moved=[];
  try{
   for(const direction of keys){
    const old=document.activeElement;
    window.tvKey('Arrow'+direction);
    const current=document.activeElement;
    if(document.querySelectorAll('#tv .focused').length!==1||!current.matches('.focused'))throw Error('Focus mismatch');
    moved.push(current.dataset.key);
    for(const node of [old,current]){
     for(const a of node.getAnimations())if(a.transitionProperty)transitions.add(a.transitionProperty);
    }
    await frame();
   }
   return {transitions:[...transitions],reads,moved};
  }finally{Element.prototype.getBoundingClientRect=saved;}
 },keys);
 const film=await measure(['Right','Right','Left','Left']);
 await click('detail-trailer');
 const trailers=await measure(['Down','Up']);
 await page.evaluate(()=>window.tvKey('Escape'));
 await click('cast-all');
 const cast=await measure(Array(10).fill('Down'));
 assert(await page.locator('.cast-list').evaluate(e=>e.scrollTop>0),'Long list must scroll');
 console.log('Focus: layout reads per move, active CSS transitions', [film,trailers,cast].map(r=>[r.reads/r.moved.length,r.transitions.join(',')]));
 assert.deepEqual(film.moved,['manual-sources','detail-trailer','manual-sources','detail-watch']);
 assert.equal(new Set(trailers.moved).size,2);
 assert.equal(new Set(cast.moved).size,10);
 for(const result of [film,trailers,cast]){
  assert.deepEqual(result.transitions,[],'No fading outlines, backgrounds or transforms while moving focus');
  assert(result.reads<=result.moved.length*3,'List traversal must not measure every row');
 }
 await page.evaluate(()=>window.tvKey('Escape'));
 await click('film-info');
 await page.evaluate(()=>window.tvKey('ArrowDown'));
 assert(await page.locator('.film-notes').evaluate(e=>e.scrollTop>0),'Full description must scroll');
};
