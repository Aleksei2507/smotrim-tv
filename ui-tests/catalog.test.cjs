const test=require('node:test'),assert=require('node:assert/strict'),F=require('../app/src/main/assets/ui/features.js');
test('genres come from metadata and merge Russian/English duplicates',()=>{
 const labels={Action:'Боевик',Drama:'Драма',Comedy:'Комедия',Animation:'Анимация','Мультфильм':'Анимация'};
 const items=[{genres:['Action',' драма ','Drama']},{genres:['Comedy','комедия']},{genre:['Мультфильм','Animation']},{genres:[]},{genres:[null,4,'']}];
 assert.deepEqual(F.genreOptions(items,labels),['Все','Анимация','Боевик','Драма','Комедия']);
 assert.deepEqual(F.mediaGenres(items[0],labels),['Боевик','Драма']);
 assert.deepEqual(F.genreOptions([{genres:['Триллер']}],labels),['Все','Триллер']);
});
test('genre filters omit absent categories and retain unfamiliar genres',()=>{
 assert.deepEqual(F.genreOptions([]),['Все']);
 assert.deepEqual(F.genreOptions([{genre:'приключения'},{genres:[' приключения ','Спорт']}]),['Все','Приключения','Спорт']);
 const items=[{id:'a',genres:['Drama']},{id:'b',genres:['драма']},{id:'c',genres:['Comedy']}],labels={Drama:'Драма',Comedy:'Комедия'};
 assert.deepEqual(items.filter(m=>F.mediaGenres(m,labels).includes('Драма')).map(m=>m.id),['a','b']);
});
test('Russian card text, lookup aliases and active query survive English details and duplicates',()=>{
 const first={id:'kp:1',imdbId:'tt0232500',name:'Форсаж',description:'Брайан и Доминик',localized:true,aliases:['Форсаж 1'],searchHint:'форсаж'};
 const second={id:'tt0232500',name:'The Fast and the Furious',description:'Some English text',aliases:['Fast and Furious'],searchHint:'stale'};
 const merged=F.uniqueMedia([first,second])[0];
 assert.equal(merged.name,first.name);
 assert.equal(merged.description,first.description);
 assert.equal(merged.searchHint,first.searchHint);
 for(const name of [first.name,second.name,...first.aliases,...second.aliases])assert.ok(merged.aliases.includes(name));
 assert.equal(F.displayTitle(second,undefined,'Форсаж'),'Форсаж');
 assert.equal(F.displayTitle(second,undefined,'The Fast and the Furious'),second.name);
 assert.equal(F.displayTitle({...second,aliases:['Форсаж']},undefined,'Другое'),'Форсаж');
 assert.equal(F.displayTitle({...second,searchHint:'Форсаж'}),second.name);
 assert.equal(F.displayTitle({...first,name:'Точное название'},'Запасное'),'Точное название');
});
test('counted audio tracks rank ahead of language-unknown releases, subtitle counts do not',()=>{
 const unk={title:'The Fast and the Furious (2001) 1080p',seeds:255};
 const ru={title:'Форсаж / The Fast and the Furious (2001) 2xRus + Eng',seeds:61};
 assert.deepEqual(F.audioLanguages(ru),['ru','en']);
 assert.deepEqual(F.audioLanguages({title:'Film ENG + Sub (2xRus)'}),['en']);
 assert.deepEqual(F.audioLanguages({title:'Film 3хMVO'}),['ru']);
 assert.equal(F.rankedSources([unk,ru],{language:'ru',quality:'auto'})[0],ru);
});
test('Russian search hint survives selection without pretending to be a translated title',()=>{const m={id:'tt10466872',name:'Dune: Prophecy',type:'series'},selected=F.searchSelection(m,' ДЮНА ПРОРОЧЕСТВО ');assert.equal(selected.name,'Dune: Prophecy');assert.equal(selected.searchHint,'ДЮНА ПРОРОЧЕСТВО');assert.equal(selected.id,m.id);assert.equal(m.searchHint,undefined);assert.equal(F.searchSelection(m,'x'.repeat(101)).searchHint,undefined);});
test('audio hints do not infer Russian from title, dubbing or subtitles alone',()=>{for(const title of ['Дюна Пророчество 1080p','Dune DUB','Dune RUS SUB'])assert.deepEqual(F.audioLanguages({title}),[],title);assert.deepEqual(F.audioLanguages({title:'Dune ENG + Sub (Rus)'}),['en']);assert.deepEqual(F.audioLanguages({title:'Dune.RUS.ENG.MVO.1080p'}),['ru','en']);assert.equal(F.audioLabel({title:'Dune SuccessfulCrab'}),'Язык звука не указан');});
test('Russian season pack precedes foreign exact episode without admitting a wrong season',()=>{const sources=[{title:'Dune S01E03 ENG',seeds:1000,quality:'2160p'},{title:'Дюна S01 MVO',seeds:10,quality:'1080p'},{title:'Дюна S02E03 RUS',seeds:90},{title:'Дюна S01E03 RUS',seeds:0}],prefs={language:'ru',quality:'2160'};const rows=F.episodeSources(sources,{season:1,episode:3},prefs);assert.deepEqual(rows.map(r=>r.title),['Дюна S01 MVO','Dune S01E03 ENG','Дюна S01E03 RUS']);assert.equal(F.episodeSources(sources,{season:1,episode:3},{language:'en',quality:'auto'})[0].title,'Dune S01E03 ENG');});
test('provider aliases deduplicate without collapsing different works',()=>{const a={id:'kp:10',type:'series',ids:['kp:10','tt1234567']},b={id:'tt1234567',type:'series'},c={id:'kp:11',type:'series'};assert.equal(F.uniqueMedia([a,b,c]).length,2);assert.equal(F.uniqueMedia([a,b])[0].id,'kp:10');});
test('history identity remains stable across language and torrent changes',()=>{const a={id:'kp:10',type:'series',historyId:'tt1234567'},b={id:'tmdb:series:20',type:'series',historyId:'tt1234567'};assert.equal(F.seriesId({movie:a,url:'first'},{}),F.seriesId({movie:b,url:'second'},{}));assert.ok(F.sameMedia({id:'tt1234567'},{id:'kp:10',imdbId:'tt1234567',type:'movie'}));});
test('type and country filters do not guess unknown countries',()=>{const rows=[{type:'movie',origin:'ru'},{type:'series',kind:'show',origin:'ru'},{type:'series',origin:'other'},{type:'movie',origin:'unknown'}];assert.equal(F.filterMedia(rows,'all','all').length,4);assert.equal(F.filterMedia(rows,'show','ru').length,1);assert.equal(F.filterMedia(rows,'series').length,1);assert.equal(F.filterMedia(rows,'movie','other').length,0);});
test('named MovieDalen dub is discoverable in Russian results without treating every D as Russian',()=>{
 const dub={title:'Муфаса: Король Лев (2024) WEB-DLRip-AVC от DoMiNo & селезень | D | MovieDalen',quality:'480p',seeds:5};
 const unknown={title:'Муфаса: Король Лев | D | Other',quality:'1080p',seeds:50};
 assert.deepEqual(F.audioLanguages(dub),['ru']);
 assert.deepEqual(F.audioLanguages(unknown),[]);
 assert.equal(F.rankedSources([unknown,dub],{language:'ru',quality:'auto'})[0],dub);
});
test('curated Russian audio metadata is recognized without relying on English release title',()=>{const s={catalogSource:true,audioLanguage:'ru',title:'Film 1080p'};assert.deepEqual(F.audioLanguages(s),['ru']);assert.match(F.audioLabel(s),/Русский/);assert.deepEqual(F.audioLanguages({...s,catalogSource:false}),[]);});
test('curated partial pack is only offered for episodes it contains',()=>{const rows=[{catalogSource:true,season:1,episode:0,episodeFrom:1,episodeTo:2},{catalogSource:true,season:1,episode:3},{catalogSource:true,season:2,episode:3}];assert.equal(F.episodeSources(rows,{season:1,episode:3},{quality:'auto',language:'ru'}).length,1);});
