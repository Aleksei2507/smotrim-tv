const test=require('node:test');
const assert=require('node:assert/strict');
const f=require('../app/src/main/assets/ui/features.js');
const seven={season:2,episode:7},eight={season:2,episode:8};
const pack={kind:'torrent',fileIndex:11,seriesEpisode:seven,
 movie:{type:'series',videos:[seven,eight]},
 files:[{index:4,name:'Show.S02E08.mkv'},{index:11,name:'Show.S02E07.mkv'}]};
test('next episode uses the actual episode number, not torrent order',()=>{
 assert.equal(f.followingEpisode(pack,2).file.index,4);
 assert.equal(f.followingEpisode({...pack,movie:{type:'series'}},2).file.index,4);
 assert.equal(f.followingEpisode({...pack,movie:{type:'movie'}},2),null);
 assert.equal(f.followingEpisode({...pack,kind:'live'},2),null);
 const ambiguous=f.followingEpisode({...pack,files:[...pack.files,{index:8,name:'Show.S02E08 Dub.mkv'}]},2);
 assert.equal(ambiguous.ambiguous,true);assert.equal(ambiguous.file,null);
});
test('no automatic jump across holes, future episodes, specials or unrelated shows',()=>{
 const gap={...pack,movie:{videos:[seven,{season:2,episode:9}]},files:[]};
 assert.equal(f.followingEpisode(gap,2),null);
 assert.equal(f.followingEpisode({...pack,movie:{videos:[seven,{...eight,released:'2035-01-01'}]}},2,0),null);
 assert.equal(f.followingEpisode({...pack,seriesEpisode:{season:0,episode:1}},2),null);
 assert.equal(f.followingEpisode({...pack,movie:{},seriesEpisode:null,files:[pack.files[1],{index:9,name:'Other.S02E08.mkv'}]},2),null);
});
test('next season must be listed and start at episode one',()=>{
 const other={...pack,movie:{videos:[seven,{season:3,episode:1}]},files:[pack.files[1]]};
 assert.equal(f.followingEpisode(other,2).target.season,3);
 assert.equal(f.followingEpisode(other,2).file,null);
 assert.equal(f.followingEpisode({...other,movie:{videos:[seven,{season:3,episode:2}]}},2),null);
});
test('auto source only accepts explicitly matched catalogue entries',()=>{
 const ok={...eight,catalogSource:true,magnet:'episode8',seeds:-1};
 const unsafe=[{...ok,episode:7},{...ok,season:3},{...ok,catalogSource:false},{...ok,seeds:0},{...ok,magnet:'now'}];
 assert.equal(f.autoSource(unsafe,eight,'now'),undefined);
 assert.equal(f.autoSource([...unsafe,ok],eight,'now'),ok);
 const pack={...ok,episode:0,episodeFrom:1,episodeTo:8,magnet:'magnet:?xt=urn:btih:ABCD&dn=first'};
 assert.equal(f.autoSource([pack],eight,'now'),pack);
 assert.equal(f.autoSource([pack],eight,'magnet:?xt=urn:btih:abcd&dn=other'),undefined);
 for(const change of [{episodeTo:7},{episodeFrom:9},{episodeFrom:null},{episodeTo:undefined},{season:3}])
  assert.equal(f.autoSource([{...pack,...change}],eight,'now'),undefined);
});
test('intro hints require two distinct matching early openings in the same season',()=>{
 const a={start:0,end:61500},b={start:200,end:60700};
 assert.deepEqual(f.seasonIntro({2:a,3:b},4),{start:200,end:60700,estimated:true});
 assert.equal(f.seasonIntro({2:a},4),null);
 assert.equal(f.seasonIntro({2:a,3:b},3),null);
 assert.equal(f.seasonIntro({2:a,3:b},1),null);
 assert.equal(f.seasonIntro({2:a,3:b},10),null);
 assert.equal(f.seasonIntro({2:a,3:{...b,end:86000}},4),null);
 assert.equal(f.seasonIntro({2:a,3:{...b,start:36000}},4),null);
});
test('real credits override the movie estimate even when they start later',()=>{
 const state={duration:7200000,position:6840000};
 assert.equal(f.creditsReached(null,state,'movie'),true);
 assert.equal(f.creditsReached(null,state,'series'),false);
 assert.equal(f.creditsReached(null,{duration:14400000,position:13800000},'movie'),false);
 const marker={start:7100000,matchEnd:7200000};
 assert.equal(f.creditsReached(marker,state,'movie'),false);
 assert.equal(f.creditsReached(marker,{...state,position:7100000},'movie'),true);
 assert.equal(f.exactCredits(marker,7500000),false);
});
