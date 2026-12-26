const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../app/src/main/assets/ui/cinema.js');
const F=require('../app/src/main/assets/ui/features.js');
const ep={season:2,episode:5},prefs={language:'ru',quality:'1080'};
const good={magnet:'magnet:?xt=urn:btih:AAAA&tr=one',audioLanguage:'ru',quality:'1080p',catalogSource:true,seeds:2,season:2,episodeFrom:3,episodeTo:6};
const choice=(items,tried=new Set())=>C.choose(items,ep,prefs,'lostfilm',tried,F.audioLanguages);
test('automatic selection rejects other seasons, partial packs, dead sources and wrong languages',()=>{
 const bad=[{season:3},{episodeFrom:6},{episodeTo:4},{episode:1},{audioLanguage:'en'},{seeds:0}].map(m=>({...good,...m}));
 assert.equal(choice(bad),undefined);
 assert.equal(choice([...bad,good]),good);
 assert.equal(choice([good],new Set(['aaaa'])),undefined);
});
test('studio and preferred resolution break ties, including 4K labels',()=>{
 const dubbed={...good,magnet:'other',title:'LostFilm'};
 assert.equal(choice([good,dubbed]),dubbed);
 const uhd={...good,quality:'4K'};
 assert.equal(C.choose([good,uhd],ep,{...prefs,quality:'2160'},'',new Set(),F.audioLanguages),uhd);
});
test('same torrent on a different tracker keeps verified pack range and receives live count',()=>{
 const fresh={magnet:'magnet:?xt=urn:btih:aaaa&tr=two',seeds:15};
 const merged=C.merge([good],[fresh]);assert.equal(merged.length,1);
 assert.equal(merged[0].seeds,15);assert.equal(merged[0].episodeFrom,3);
});
test('stall timer resets on resume, pause, sufficient buffer and seek',()=>{
 const data={position:30000,loading:true,playWhenReady:true};
 let s=C.stalled(data,{},0,100);s=C.stalled(data,s,0,500);assert.equal(s.since,100);
 for(const change of [{position:41000},{playing:true},{playWhenReady:false},{loading:false}])assert.equal(C.stalled({...data,...change},s,0,600).since,0);
 assert.equal(C.stalled(data,s,5,600).since,0);
});
test('recap requires matching episode, duration and evidence',()=>{
 const q={season:2,episode:5,imdbId:'tt1234567'};
 const d={imdb_id:q.imdbId,media_type:'tv',season:2,episode:5,recap:{start_ms:2000,end_ms:58000,confidence:1,submission_count:1}};
 assert.equal(C.recap(d,q,F).end,58000);
 assert.equal(C.recap({...d,episode:6},q,F),null);
 assert.equal(C.recap({...d,recap:{...d.recap,confidence:.2}},q,F),null);
});
test('subscription and latest completed episode are separate, no source URL in plan',()=>{
 const m={id:'abc',type:'series',after:200008};
 const h={movie:m,seriesEpisode:ep,completed:true,url:'private'};
 assert.deepEqual(C.plans([h],{abc:m}),[{id:'abc',after:200008,subscribed:true,next:200005}]);
 assert.equal(C.plans([{...h,completed:false}],{})[0].next,0);
});
test('recommendations exclude history, rank shared actors, order franchise by release',()=>{
 const first={id:'a',name:'Дюна',year:2021,genres:['Drama']},second={id:'b',name:'Дюна: Часть вторая',year:2024};
 const items=[second,first,{id:'c',genres:['Drama']}];
 assert.deepEqual(C.collections(items)[0].items,[first,second]);
 assert.deepEqual(C.recommendations(items,[{movie:first}],{a:['actor'],b:['actor']}).items.map(m=>m.id),['b','c']);
});
