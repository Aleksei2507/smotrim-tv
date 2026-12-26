// Playwright with isolated responses and a virtual clock. No live trackers.
module.exports=async page=>{
 const assert=require('node:assert/strict');
 await page.clock.install();
 await page.addInitScript(()=>{
  localStorage.clear();
  const movies=Array.from({length:9},(_,i)=>({id:'tt123456'+i,type:'movie',name:'Фильм '+i,genres:['Drama'],imdbRating:8,year:2020+i,localized:true}));
  const show={id:'tt7654321',type:'series',name:'Тестовый сериал',videos:[{season:2,episode:3},{season:2,episode:4}]};
  const source={quality:'1080p',catalogSource:true,audioLanguage:'ru',seeds:8,magnet:'local:a',title:'Тест',source:'First'};
  const sources=[source,{...source,source:'Second',magnet:'local:b',seeds:7}];
  window.plays=[];window.commands=[];
  window.Native={
   request(id,method,json){
    const args=JSON.parse(json);
    const list=args.season?sources.map(s=>({...s,season:2,episode:3})):sources;
    const values={bootstrap:{movies,series:[show],channels:[],customPlaylist:true,preferences:{quality:'1080',language:'ru'}},
     'catalog-state':{},catalog:{items:args.type==='series'?[show]:movies},'github-refresh':{},'update-check':{status:'idle'},
     'catalog-sources':{items:list},'torrents':{items:[]},'series-torrents':{items:[]},detail:movies[0],'series-detail':show,
     'title-cast':{people:[{id:'p1',name:'Актёр',photo:'https://example.test/actor.jpg'}]},
     'cinema-feed':{films:[movies[1].id],updates:[{id:show.id,season:2,episode:3}]}
    };
    queueMicrotask(()=>window.nativeReply(id,values[method]||{},null));
   },
   homeReady(){},publishHome(){},
   play(json){const item=JSON.parse(json);plays.push(item);queueMicrotask(()=>window.nativeEvent('selectedFile',1));},
   command(cmd){commands.push(cmd);}
  };
 });
 const press=k=>page.evaluate(key=>window.tvKey(key),k);
 const click=k=>page.locator('[data-key="'+k+'"]').first().click();
 const go=async()=>{
  await page.goto('http://127.0.0.1:8767/index.html');
  await page.locator('[data-key="home-watch"]').waitFor();await page.clock.runFor(450);
 };
 const emit=loading=>page.evaluate(loading=>window.nativeEvent('playback',{duration:600000,position:45000,buffered:loading?45000:62000,playWhenReady:true,playing:!loading,loading}),loading);
 await go();
 await press('ArrowDown');assert.match(await page.locator('.shelf-spot h1').innerText(),/Тестовый сериал/i);
 await press('ArrowUp');assert.equal(await page.evaluate(()=>document.activeElement.dataset.key),'home-watch');
 await press('ArrowDown');await press('Enter');await page.clock.runFor(100);
 assert.equal(await page.evaluate(()=>plays[0].seriesEpisode.episode),3);
 await emit(true);await page.clock.runFor(19000);await emit(true);await page.clock.runFor(100);
 const retry=await page.evaluate(()=>plays[1]);
 assert.equal(retry.url,'local:b');assert.equal(retry.position,45000);assert.equal(retry.seriesEpisode.episode,3);
 await emit(true);await page.clock.runFor(19000);await emit(true);
 assert.equal(await page.evaluate(()=>plays.length),2,'no loop back to failed source');
 await go();await click('home-watch');await page.clock.runFor(100);
 assert.equal(await page.evaluate(()=>plays[0].url),'local:a');
 await emit(false);await page.evaluate(()=>dispatchEvent(new Event('offline')));await emit(true);
 await page.clock.runFor(25000);await emit(true);assert.equal(await page.evaluate(()=>plays.length),1);
 await page.evaluate(()=>dispatchEvent(new Event('online')));await page.clock.runFor(2500);
 assert.equal(await page.evaluate(()=>plays[1].position),45000);
 await go();
 for(let i=0;i<4;i++)await press('ArrowDown');
 for(let i=0;i<6;i++)await press('ArrowRight');
 await page.clock.runFor(250);
 const edge=await page.evaluate(()=>{
  const el=document.activeElement,strip=el.closest('.recent-strip');
  if(!strip)return null;
  const r=el.getBoundingClientRect(),view=strip.getBoundingClientRect();
  return {left:r.left-view.left,right:view.right-r.right};
 });
 assert.ok(edge&&edge.right>=4&&edge.left>=4,'card and focus border visible '+JSON.stringify(edge));
 await go();await click('shelf-options');await click('lower-row:recent');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.shelfOrder)[0]),'newEpisodes');
 await click('hide-row:recent');await press('Escape');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.hiddenShelves).includes('recent')),true);
 await click('home-detail');await click('later');
 assert.equal(await page.evaluate(()=>Object.keys(JSON.parse(localStorage.watchLater)).length),1);
 await press('Escape');await click('nav-series');await page.locator('.library-card').first().click();
 await click('follow');assert.ok(await page.evaluate(()=>JSON.parse(localStorage.subscriptions).tt7654321));
};
