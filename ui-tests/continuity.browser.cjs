// The production WebView UI with a fake bridge. No network or playback.
module.exports=async function continuityChecks(page){
 const assert=require('node:assert/strict');
 await page.clock.install();
 await page.addInitScript(()=>{
  localStorage.clear();
  const videos=[{season:2,episode:7},{season:2,episode:8}];
  const movie={id:'tt31510819',name:'Гангстерленд',type:'series',videos};
  const item={kind:'torrent',fileIndex:7,seriesEpisode:videos[0],movie,title:movie.name,url:'local:season',
    files:[{index:7,name:'Show.S02E07.mkv'},{index:9,name:'Show.S02E08.mkv'}]};
  const mode=location.search.slice(1);
  if(mode==='other')item.files.pop();
  if(mode==='learn')localStorage.setItem('episodeMarkers',JSON.stringify({
    a:{season:'tt31510819:2',episode:5,intro:{start:0,end:61500}},
    b:{season:'tt31510819:2',episode:6,intro:{start:100,end:61000}}}));
  window.plays=[];window.commands=[];
  window.emit=(position,extra={})=>window.nativeEvent('playback',{duration:3000000,position,playing:true,playWhenReady:true,...extra});
  window.Native={
   request(id,method,json){
    const args=JSON.parse(json);
    const values={bootstrap:{movies:[],series:[movie],channels:[],customPlaylist:true,restorePlayback:item},
     'catalog-sources':{items:[{season:2,episode:0,episodeFrom:1,episodeTo:8,catalogSource:true,magnet:'local:eight',quality:'1080p',seeds:4}]},
     'playback-segments':mode==='learn'?{}:{imdb_id:movie.id,media_type:'tv',season:2,episode:args.episode,
      outro:{start_ms:2870000,end_ms:3000000,submission_count:2,confidence:1},
      ...(mode==='post'?{post_credits:{start_ms:2980000,end_ms:3000000,submission_count:2,confidence:1}}:{})},
     catalog:{items:[]},'update-check':{status:'idle'},'github-refresh':{changed:false}};
    setTimeout(()=>window.nativeReply(id,values[method]||{},null),0);
   },
   publishHome(){},homeReady(){},command(cmd){window.commands.push(cmd);if(cmd.startsWith('file:'))setTimeout(()=>window.nativeEvent('selectedFile',+cmd.split(':')[1]),0)},
   play(json){
    const p=JSON.parse(json);window.plays.push(p);
    const files=p.url==='local:eight'?[{index:14,name:'Show.S02E07.mkv'},{index:10,name:'Show.S02E08.mkv'}]:p.files;
    setTimeout(()=>{window.nativeEvent('files',files);window.nativeEvent('choose-files',files);},0);
   }
  };
 });
 const open=async mode=>{
  await page.goto('http://127.0.0.1:8767/index.html?'+mode);
  await page.waitForFunction(()=>window.plays?.length===1&&localStorage.getItem('history'));
  await page.clock.runFor(200);
 };
 const emit=(ms,extra)=>page.evaluate(([n,s])=>window.emit(n,s),[ms,extra]);
 const state=()=>page.evaluate(()=>({n:plays.length,latest:plays.at(-1),button:!!document.getElementById('up-next'),
  completed:Object.values(JSON.parse(localStorage.getItem('history')))[0].completed}));
 const press=key=>page.evaluate(k=>window.tvKey(k),key);
 await open('shortcut');
 await emit(50000);
 await page.locator('[data-key="next-episode"]').click();
 assert.equal((await state()).latest.fileIndex,9);
 await open('pack');
 await emit(2870000);
 assert.equal((await state()).completed,true);
 assert.equal((await state()).button,true);
 await page.clock.runFor(3200);await emit(2873200,{playing:false});
 await page.clock.runFor(12000);
 assert.equal((await state()).n,1);
 await emit(2873200);await page.clock.runFor(7100);
 const next=await state();
 assert.equal(next.n,2);assert.equal(next.latest.fileIndex,9);assert.equal(next.latest.seriesEpisode.episode,8);
 assert.equal(next.completed,false);
 await emit(2998000);await page.clock.runFor(12000);
 assert.equal((await state()).n,2,'no new episode after last one');
 await open('cancel');await emit(2871000);await press('Escape');await page.clock.runFor(13000);
 assert.equal((await state()).n,1);assert.equal((await state()).button,false);
 await open('sleep');await emit(2871000,{sleepEpisode:true});await page.clock.runFor(12000);
 assert.equal((await state()).n,1);assert.equal((await state()).button,false);
 await open('post');await emit(2871000);await page.clock.runFor(12000);
 assert.equal((await state()).completed,true);assert.equal((await state()).n,1);
 await page.evaluate(()=>window.nativeEvent('finished',{}));await page.clock.runFor(10500);
 assert.equal((await state()).n,2);
 await open('other');await emit(2800000);await page.clock.runFor(500);await emit(2873000);await page.clock.runFor(10700);
 assert.equal((await state()).latest.url,'local:eight');
 assert.equal(await page.evaluate(()=>commands.filter(c=>c.startsWith('file:')).at(-1)),'file:10:0');
 await open('tools');await emit(61000);
 await page.locator('[data-key="player-tools"]').click();
 await page.locator('[data-key="save-opening:61000"]').click();
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('seasonOpenings'))['tt31510819:2']),61000);
 await emit(2500000);
 await page.locator('[data-key="player-tools"]').click();
 await page.locator('[data-key="mark-credits"]').click();
 assert.equal((await state()).completed,true);
 assert.equal((await state()).n,1);
 await open('disabled');await emit(90000);
 await page.locator('[data-key="player-tools"]').click();
 await page.locator('[data-key="toggle-autoplay"]').click();
 await press('Escape');await emit(2871000);await page.clock.runFor(11800);
 assert.equal((await state()).n,1);assert.equal((await state()).button,false);
 await open('learn');await emit(10000);
 assert.equal(await page.locator('#skip-intro').count(),1);
 assert.equal(await page.evaluate(()=>commands.some(c=>c.startsWith('seek:'))),false);
 await page.locator('#skip-intro').click();
 assert.equal(await page.evaluate(()=>commands.at(-1)),'seek:61000');
 await page.locator('[data-key="player-tools"]').click();
 await page.locator('[data-key="advance-episode"]').click();
 assert.equal((await state()).latest.fileIndex,9);
};
