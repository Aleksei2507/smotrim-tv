// Model an English-only search response followed by the TV's mixed-language releases.
module.exports=async page=>{
 const assert=require('node:assert/strict');
 await page.addInitScript(()=>{
  localStorage.clear();
  const movie={id:'tt0232500',imdbId:'tt0232500',type:'movie',year:'2001',name:'The Fast and the Furious'};
  const items=[
   {title:'The Fast and the Furious (2001) 1080p',quality:'1080p',seeds:255,source:'APIBay'},
   {title:'Форсаж / The Fast and the Furious (Роб Коэн / Rob Cohen) [2001] DVO + Dub + MVO',quality:'1080p',seeds:61,source:'JacRed'}
  ];
  window.Native={
   request(id,method,json){
    const args=JSON.parse(json);
    if(method==='torrents')window.searchArgs=args;
    const result={bootstrap:{movies:[],series:[],channels:[],customPlaylist:true,preferences:{language:'ru',quality:'auto'}},
     catalog:{items:args.query?[movie]:[]},'update-check':{status:'idle'},detail:{...movie,searchHint:'previous search'},
     'title-cast':{people:[]},'catalog-sources':{items:[]},torrents:{items,warnings:[]}};
    queueMicrotask(()=>window.nativeReply(id,result[method]||{},null));
   },publishHome(){},homeReady(){}
  };
 });
 await page.goto('http://127.0.0.1:8767/index.html');
 const click=k=>page.locator('[data-key="'+k+'"]').first().click();
 await page.locator('.glass-header').first().waitFor();
 await page.evaluate(()=>window.nativeEvent('voice-input',{kind:'search',value:'форсаж'}));
 await click('search-submit');
 assert.equal(await page.locator('.result-card strong').first().textContent(),'Форсаж');
 await click('movie-tt0232500');
 assert.equal(await page.locator('.detail-copy h1').textContent(),'Форсаж');
 await click('manual-sources');
 await page.locator('.source-list .source-description').first().waitFor();
 const args=await page.evaluate(()=>window.searchArgs);
 assert.equal(args.name,'Форсаж');
 assert.equal(args.year,'2001');
 assert.equal(args.imdbId,'tt0232500');
 assert.equal(args.searchHint,'форсаж');
 assert.ok(args.aliases.includes('The Fast and the Furious'));
 assert.match(await page.locator('.source-list .source-description').first().textContent(),/Форсаж.*RUS/);
 assert.doesNotMatch(await page.locator('.source-panel').textContent(),/Русский звук в названиях найденных раздач не указан/);
};
