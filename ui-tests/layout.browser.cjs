// Local Android bridge fixture. Optional catalogue assets are used only for screenshots.
module.exports=async(page,{all=[],cat,output,large=false}={})=>{
 const assert=require('node:assert/strict');
 function title(id,name,type='movie'){
  const m=all.find(x=>x.id===id);
  if(m&&cat){const copy={...m,...require(cat+'/'+m.card)};delete copy.sources;return copy;}
  return {id,name,type,year:2024,genres:['Drama'],description:'Описание фильма. '.repeat(24),imdbRating:8,localized:true};
 }
 const movies=['tt0816692','tt15239678','tt1375666','tt0120689','tt13186482','tt0468569','tt1160419','tt0095016'].map((id,i)=>title(id,'Фильм '+i));
 const show=title('tt9140554','Локи','series');
 if(!show.videos)show.videos=[1,2].flatMap(season=>Array.from({length:6},(_,i)=>({season,episode:i+1})));
 await page.addInitScript(({movies,show,large})=>{
  localStorage.clear();
  if(large)localStorage.setItem('readability',JSON.stringify({size:'largest'}));
  const now=Date.now();
  localStorage.setItem('favorites',JSON.stringify(Object.fromEntries(movies.map(m=>[m.id,m]))));
  localStorage.setItem('history',JSON.stringify(Object.fromEntries(movies.map((movie,i)=>[movie.id,{movie,url:'local:'+i,fileIndex:2,files:[],position:4300000+i*500000,duration:10140000,completed:i===3,updated:now-i*10000}]))));
  const channels=['Первый канал','Россия 1','Культура','Матч ТВ','Карусель','Россия 24','Пятница'].map((name,i)=>({name,id:'tv'+i,url:'local:'+i,group:['General','General','Culture','Sports','Kids','News','Entertainment'][i]}));
  const programs=['Вечерние новости','Вести','Большая опера','Футбол. Чемпионат России','Смешарики','Вести. Регионы','Мир наизнанку'];
  const epg={channels:Object.fromEntries(channels.map((c,i)=>[c.url,{programs:[
   {title:programs[i],start:now-1200000,end:now+2100000},
   ...Array.from({length:12},(_,n)=>({title:'Путешествие по России',start:now+2100000+n*2700000,end:now+4800000+n*2700000}))
  ]}]))};
  window.Native={request(id,method,json){
   const args=JSON.parse(json);
   const names=args.item?.id===show.id?['Том Хиддлстон','Оуэн Уилсон','София Ди Мартино']:['Мэттью Макконахи','Энн Хэтэуэй','Джессика Честейн'];
   const values={bootstrap:{movies,series:[show],channels,customPlaylist:true,bufferMb:96},epg,
    catalog:{items:args.type==='series'?[show]:movies},'github-refresh':{},'update-check':{status:'idle',installedVersion:'0.8.1'},
    detail:movies.find(x=>x.id===args.id)||movies[0],'series-detail':show,'title-cast':{people:names.map((name,i)=>({id:'person'+i,name}))}};
   queueMicrotask(()=>window.nativeReply(id,values[method]||{},null));
  },publishHome(){},homeReady(){},play(){},command(){}};
 },{movies,show,large});
 const key=k=>page.locator('[data-key="'+k+'"]').first();
 const click=k=>key(k).click();
 const press=k=>page.evaluate(k=>window.tvKey(k),k);
 const active=()=>page.evaluate(()=>document.activeElement.dataset.key);
 await page.goto('http://127.0.0.1:8767/index.html');
 await key('nav-home').waitFor();
 const frame=()=>page.locator('.glass-header button').evaluateAll(bs=>bs.map(b=>[b.offsetLeft,b.offsetTop,...['x','y'].map(k=>Math.round(b.parentNode.getBoundingClientRect()[k]))]));
 const home=await frame();
 const check=async name=>{
  await page.waitForTimeout(360);
  assert.deepEqual(await frame(),home,name+' header moved');
  const overlap=await page.evaluate(()=>{
   const header=document.querySelector('.glass-header').getBoundingClientRect();
   const bad=[...document.querySelectorAll('.main button,.source-panel button')].find(e=>{
    const rect=e.getBoundingClientRect();return rect.height&&!e.closest('.scroll')&&(rect.top<header.bottom-1||rect.right>innerWidth||rect.bottom>innerHeight);
   });
   return bad?.dataset.key;
  });
  assert.equal(overlap,undefined,name+' overflow '+overlap);
  if(output)await page.screenshot({path:output+(large?'/large-':'/layout-')+name+'.png'});
 };
 await click('history');await key('history-item:'+movies[0].id).waitFor();
 await check('history');
 await press('ArrowDown');assert.equal(await active(),'history-item:'+movies[4].id);
 await press('ArrowUp');await press('Enter');await click('history-detail:'+movies[0].id);
 await key('detail-watch').waitFor();await check('film');
 await press('ArrowUp');assert.equal(await active(),'nav-catalog');
 await press('ArrowDown');assert.equal(await active(),'detail-watch');
 await press('ArrowDown');assert.match(await active(),/^actor:/);
 await press('ArrowUp');assert.equal(await active(),'detail-watch');
 await click('film-info');await key('film-notes').waitFor();await press('Escape');
 await press('Escape');assert.equal(await active(),'history-item:'+movies[0].id);
 await click('nav-tv');await key('channel-0').waitFor();await check('tv');
 await press('ArrowUp');await press('ArrowUp');assert.equal(await active(),'channel-search');
 await press('ArrowUp');assert.equal(await active(),'nav-tv');
 await press('ArrowDown');assert.equal(await active(),'channel-search');
 await click('channels-filter:Все');await press('ArrowDown');assert.equal(await active(),'channel-0');
 await press('ArrowDown');await press('ArrowDown');assert.equal(await active(),'channel-2');
 await press('ArrowRight');assert.equal(await active(),'channel-watch');
 await press('ArrowRight');assert.equal(await active(),'channel-save');
 await press('Enter');assert.equal(await key('channel-save').getAttribute('aria-pressed'),'true');
 await press('ArrowRight');assert.equal(await active(),'guide');
 await press('Enter');await page.locator('.guide-sheet').waitFor();
 assert.equal(await active(),'guide-programs');await press('ArrowDown');
 assert(await key('guide-programs').evaluate(e=>e.scrollTop>0));await press('Escape');
 assert.equal(await active(),'guide');
 await click('nav-series');await page.locator('.library-card').first().click();
 await key('catalog-season:1').waitFor();await check('series');
 await press('ArrowLeft');assert.equal(await active(),'catalog-season:1');
 await press('ArrowDown');await press('Enter');await key('catalog-episode:2:1').waitFor();
 assert.equal(await active(),'catalog-season:2');await press('ArrowRight');
 assert.equal(await active(),'catalog-episode:2:1');await press('ArrowRight');
 assert.equal(await active(),'catalog-watched:2:1');
 await press('Enter');assert.equal(await key('catalog-watched:2:1').getAttribute('aria-pressed'),'true');
 await click('nav-saved');await key('gallery-main').waitFor();await check('saved');
 const moving=await page.evaluate(()=>{
  const hdr=document.querySelector('.glass-header'),before=document.querySelector('.cover.chosen').dataset.cover;
  window.tvKey('ArrowRight');
  const card=document.querySelector('.cover.chosen');
  const frames=card.getAnimations().map(anim=>anim.effect.getKeyframes().map(f=>f.transform));
  return {connected:hdr.isConnected,changed:card.dataset.cover!==before,frames};
 });
 assert(moving.connected&&moving.changed&&moving.frames.some(([start,end])=>start&&start!==end),JSON.stringify(moving));
 await press('ArrowRight');await press('ArrowLeft');assert.equal(await active(),'gallery-main');
 await page.emulateMedia({reducedMotion:'reduce'});await press('ArrowLeft');
 assert.equal(await page.locator('.cover.chosen').evaluate(el=>el.getAnimations().length),0);
 for(const section of ['catalog','search','settings','home']){
  await click('nav-'+section);await check(section);
 }
};
