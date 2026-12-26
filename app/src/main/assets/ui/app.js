(() => {
'use strict';
const tv=document.getElementById('tv'),wrap=document.getElementById('stage-wrap');
const native=typeof window.Native!=='undefined';
let requestId=0,requests=new Map(),movies=[],channels=[],catalog=[],sources=[],sourceWarnings=[],sourceCurated=false,sourceUpdated='',sourceNotice='';
let searchMode='all',searchKeyboard=false,channelQuery='',queryCursor=0,channelQueryCursor=0;
let screen='home',movie=null,channel=0,page=0,genre='Все',channelFilter='Все',query='',sourceBusy=false,sourceError='',status='Загружаем фильмы и каналы…',freeBytes=0;
let stack=[],focusMemory={},lastContent={},lastFocus='',sourceTicket=0,controls=true,hideTimer,toastTimer,playing=null,playState={},playError='',loadingMessage='',keyboard='ru',lastSaved=0,playerExit='back';
const storage={get(k,f){try{return JSON.parse(localStorage.getItem(k))||f;}catch(_){return f;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(_){}if(['history','channels','favoriteOrder','channelOrder'].includes(k))scheduleHomeFeed();}};
let homeFeedReady=false,homeFeedTimer;
let segmentTicket=0,segmentState=null;
let bufferMb=96,bufferStorage='ram',bufferSaving=false;
let update={status:'idle',installedVersion:'0.8.3',autoCheck:true,repository:'Aleksei2507/smotrim-tv'};
let favorites=storage.get('favorites',{}),favoriteChannels=storage.get('channels',{}),history=storage.get('history',{});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={nextEpisode:'M5 4 17 12 5 20ZM19 4V20',bookmark:'M6 4Q6 2 8 2H16Q18 2 18 4V22L12 18L6 22Z',info:'M12 2a10 10 0 1 0 .01 0M12 11v6M12 7v.25',mic:'M9 4a3 3 0 0 1 6 0v8a3 3 0 0 1-6 0ZM5 10v2a7 7 0 0 0 14 0v-2M12 19v4M8 23h8',backspace:'M22 4H9L2 12l7 8h13ZM12 9l6 6M18 9l-6 6',home:'M3 11 12 3l9 8M5 10v11h14V10M9 21v-7h6v7',tv:'M3 6h18v14H3zM8 2l4 4 4-4',film:'M3 3h18v18H3zM7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4',search:'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',heart:'M20 4c-3-2-6 0-8 2-2-2-5-4-8-2-6 5 4 12 8 16 4-4 14-11 8-16',settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',play:'M7 4l14 8-14 8Z',pause:'M8 4v16M16 4v16',plus:'M12 4v16M4 12h16',check:'M4 12l5 5L21 5',back:'M15 5l-7 7 7 7',audio:'M4 9h4l5-5v16l-5-5H4zM17 8q6 4 0 8',sub:'M3 5h18v14H3zM6 12h4M14 12h4M6 16h12',pip:'M3 4h18v16H3zM12 11h7v7h-7z',rewind:'M3 9a9 9 0 1 1 1 9M3 4v5h5',forward:'M21 9a9 9 0 1 0-1 9M21 4v5h-5',video:'M4 3h13v14H4zM9 7h12v14H9',more:'M5 12h.01M12 12h.01M19 12h.01',arrow:'M8 5l7 7-7 7'};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]||paths.film}"/>${['rewind','forward'].includes(k)?'<text x="12" y="16" text-anchor="middle" fill="currentColor" stroke="none" font-size="8" font-weight="600">10</text>':''}</svg>`;
const btn=(a,label,cls='button',key=a,extra='')=>`<button class="${cls}" data-action="${esc(a)}" data-key="${esc(key)}" ${extra}>${label}</button>`;
const bundledArtwork=new Set(["tt22084616", "tt6933238", "tt15047880", "tt37287335", "tt26657236", "tt36983905", "tt32393988", "tt22526100", "tt36064406", "tt27543632", "tt0074285", "tt27165187", "tt36429458", "tt12042730", "tt31349844", "tt14173636", "tt27369017", "tt37969426", "tt11561116", "tt28014327", "tt1756855", "tt35298123", "tt31170389", "tt0111161", "tt29355505", "tt35672862", "tt26581740", "tt0107120", "tt27681354", "tt33296751"]);
const safeImage=s=>{if(typeof s!=='string')return '';const match=s.match(/\/(tt\d+)\//);if(match&&bundledArtwork.has(match[1]))return 'artwork/'+match[1]+'.jpg';return s.startsWith('https://')&&!/["'\\<>]/.test(s)?s:'';};
const art=s=>`style="background-image:url('${esc(safeImage(s))}')"`;
const russianTitles={"tt0232500": "Форсаж", "tt0482571": "Престиж", "tt0111161": "Побег из Шоушенка", "tt0407887": "Отступники", "tt0107688": "Кошмар перед Рождеством", "tt0107120": "Фокус-покус", "tt0120791": "Практическая магия", "tt0074285": "Кэрри", "tt0327597": "Коралина в Стране Кошмаров", "tt0048028": "К востоку от рая", "tt28014327": "Мэйдэй", "tt27165187": "На краю Оук-стрит", "tt26657236": "Закулисье реальности", "tt5177120": "Министерство неджентельменских дел", "tt27369017": "Надежда", "tt27681354": "Грязные деньги", "tt4154796": "Мстители: Финал", "tt8367814": "Джентльмены", "tt31193180": "Грешники", "tt1341338": "Удачи, веселья, не сдохни", "tt32565993": "Следствие ведут овечки", "tt26581740": "Орудия", "tt15047880": "День разоблачения", "tt37281055": "Приятель", "tt6933238": "Унабомбер", "tt34385135": "Колония", "tt35298123": "Подростковый секс и смерть в лагере «Миазма»", "tt36983905": "Восставший", "tt37853455": "Только на одну ночь", "tt9620292": "Девушка, подающая надежды", "tt1756855": "Хитрый Койот", "tt32547691": "Давление", "tt33296751": "Настройщик (фильм, 2025)", "tt27543632": "Горничная", "tt32588798": "Практическая магия 2", "tt37287335": "Обсессия", "tt32393988": "Астрал 6: Они уже здесь", "tt22526100": "Гипотеза любви", "tt12042730": "Проект «Конец света»", "tt14230458": "Бедные-несчастные", "tt31170389": "Зловещие мертвецы: Пекло", "tt35672862": "Хокум", "tt31349844": "Курьер", "tt11561116": "Человек-шёпот", "tt14173636": "Приглашение", "tt22084616": "Человек-паук: Новый день", "tt29355505": "История игрушек 5"};
const title=m=>F.displayTitle(m,russianTitles[m?.imdbId]||russianTitles[m?.id],castDetails.get(m?.id)?.workLabel);
function trailers(m){const ids=new Set();for(const item of [...(Array.isArray(m?.trailerStreams)?m.trailerStreams:[]),...(Array.isArray(m?.trailers)?m.trailers:[])]){if(!item||item.type&&item.type!=='Trailer')continue;const id=item.ytId||item.source;if(typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id))ids.add(id);}return [...ids];}
const year=m=>String(m?.year||m?.releaseInfo||'').slice(0,4);
const genres={Biography:'Биография',Action:'Боевик',Adventure:'Приключения',Animation:'Анимация',Comedy:'Комедия',Crime:'Криминал',Documentary:'Документальный',Drama:'Драма',Family:'Семейный',Fantasy:'Фэнтези',History:'История',Horror:'Ужасы',Music:'Музыка',Mystery:'Детектив',Romance:'Мелодрама','Sci-Fi':'Фантастика',Thriller:'Триллер',War:'Военный',Western:'Вестерн',Sport:'Спорт',Short:'Короткометражный',Musical:'Мюзикл','Science Fiction':'Фантастика','TV Movie':'Телефильм',Reality:'Реалити-шоу','Reality-TV':'Реалити-шоу','Talk-Show':'Ток-шоу','Game-Show':'Телеигра','Мультфильм':'Анимация','Мультфильмы':'Анимация'};
const groups={Cooking:'Кулинария',Animation:'Анимация',Auto:'Авто',Business:'Бизнес',Classic:'Классика',Comedy:'Комедия',Culture:'Культура',Documentary:'Познание',Education:'Образование',Entertainment:'Развлечения',Family:'Семейные',General:'Общие',Kids:'Детям',Legislative:'Общество',Lifestyle:'Стиль жизни',Movies:'Кино',Music:'Музыка',News:'Новости',Outdoor:'Путешествия',Relax:'Отдых',Religious:'Религия',Science:'Наука',Series:'Сериалы',Shop:'Магазины',Sports:'Спорт',Travel:'Путешествия',Weather:'Погода',Undefined:'Другое'};
const genreText=m=>F.mediaGenres(m,genres).slice(0,2).join(' · ');
const size=b=>b>0?(b/1073741824).toFixed(2)+' ГБ':'Размер неизвестен';
const time=ms=>{const s=Math.max(0,Math.floor((ms||0)/1000));return(s>=3600?Math.floor(s/3600)+':':'')+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0');};
const loading=label=>`<div class="loading"><span class="spinner"></span><span class="loading-label">${esc(label)}</span></div>`;
const hints=items=>`<footer class="hints">${items.map(([k,t])=>`<span><kbd>${k}</kbd>${t}</span>`).join('')}<span class="footer-time">Смотрим · 0.8.3</span></footer>`;
const clockText=()=>new Date().toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit'});
function updateClocks(){const value=clockText();document.querySelectorAll('[data-wall-clock]').forEach(e=>{if(e.textContent!==value)e.textContent=value;});}

function meta(m){return `<div class="meta">${m.imdbRating?`<span class="rating">★ ${esc(m.imdbRating)}</span>`:''}<span>${esc(year(m))}</span><span>${esc(genreText(m))}</span>${m.runtime?`<span class="tag">${esc(m.runtime.replace('min','мин'))}</span>`:''}</div>`;}
// Library tiles and their art are rendered from local catalogue data.
function movieList(){return screen==='saved'?Object.values(favorites):catalog;}
const libraryLinks=[
 ['search','search','Поиск'],['home','home','Главная'],['catalog','film','Фильмы'],
 ['series','video','Сериалы'],['tv','tv','ТВ'],['saved','bookmark','Избранное']
];
function currentSection(){
 if(screen==='results')return 'search';
 if(screen==='updates')return 'settings';
 if(screen==='history')return 'home';
 if(['series-detail','detail','sources','actor'].includes(screen)){
  const from=[...stack].reverse().find(p=>['saved','series','catalog','search','results','history','home'].includes(p.screen))?.screen;
  if(from==='saved'||from==='search'||from==='results')return from==='results'?'search':from;
  return screen==='series-detail'||movie?.type==='series'?'series':'catalog';
 }
 return screen;
}
function libraryHeader(){
 const current=currentSection();
 const links=libraryLinks.map(([id,glyph,label])=>{
  const compact=id==='search'||id==='saved';
  return btn('nav:'+id,compact?icon(glyph):label,'glass-link'+(id===current?' current':''),'nav-'+id,
   `aria-label="${label}" ${current===id?'aria-current="page"':''}`);
 }).join('');
 const settings=btn('nav:settings',icon('settings'),'glass-link'+(current==='settings'?' current':''),'nav-settings',
  'aria-label="Настройки"'+(current==='settings'?' aria-current="page"':''));
 return `<header class="glass-header"><div class="wordmark"><i></i>Смотрим</div>
  <nav class="glass-nav glass-tabs" aria-label="Разделы">${links}</nav>
  <div class="glass-clock"><span data-wall-clock>${clockText()}</span>${settings}</div></header>`;
}
function artworkFor(m,portrait=false,lazy=false){
 const src=safeImage(portrait?m.poster:m.background)||safeImage(portrait?m.background:m.poster);
 const fallback=safeImage(portrait?m.background:m.poster);
 return src?`<img class="film-art" alt="" ${lazy?'loading="lazy"':''} src="${esc(src)}" data-fallback="${fallback!==src?esc(fallback):''}">`:'';
}
function viewingProgress(r){
 if(!r?.duration)return '';
 const width=Math.min(100,Math.max(0,100*(r.position||0)/r.duration));
 return `<span class="watch-progress"><i style="width:${width}%"></i></span>`;
}
function remaining(r){
 if(!(r.duration>r.position))return 'С '+time(r.position);
 const mins=Math.ceil((r.duration-r.position)/60000);
 return 'Осталось '+(mins>=60?Math.floor(mins/60)+' ч ':'')+(mins%60?mins%60+' мин':'');
}
function durationLabel(m){
 return String(m.runtime||'').replace(/^(\d+)\s*(?:min|мин)\.?$/i,(_,n)=>n>=60?Math.floor(n/60)+' ч'+(n%60?' '+n%60+' мин':''):n+' мин');
}
function filmInfo(m){
 const runtime=durationLabel(m);
 return [year(m),genreText(m),runtime].filter(Boolean).map(esc).join('　·　');
}
function spotlight(){
 const recent=hidden.has('recent')?[]:historyRows().filter(r=>r.movie&&r.url);
 return {recent,item:recent[0]?.movie||movies[0]};
}
function home(){
 const {recent,item:m}=spotlight(),head=libraryHeader();
 if(!m)return head+`<section class="main">${loading(status)}${btn('reload','Повторить','button','reload','data-initial')}</section>`;
 const r=recent[0], saved=!!favorites[m.id],hasPage=!r||F.historyCard(r);
 buildRows(recent,m);
 const name=title(m);
 return `<div class="cinema-bg">${artworkFor(m)}</div>${head}
 <section class="spotlight">
  <div class="kicker">${r?'Продолжить просмотр':'Выбор Смотрим'}</div>
  <h1 class="${name.length>27?'long-title':''}">${esc(name)}</h1>
  <div class="spot-meta">${r?.episode?esc(r.episode):filmInfo(m)}${m.imdbRating?`<b>★ ${esc(m.imdbRating)}</b>`:''}</div>
  <div class="spot-actions">
   ${btn(r?'resume:'+r.key:'smart-movie:'+m.id,icon('play')+(r?'Продолжить':'Смотреть'),'glass-play','home-watch','data-initial')}
   ${hasPage&&m.id?btn('spot-save',icon(saved?'check':'plus'),'glass-round','home-save',`aria-label="${saved?'Убрать из избранного':'В избранное'}" aria-pressed="${saved}"`):''}
   ${hasPage?btn(r?'history-detail:'+r.key:'movie:'+m.id,icon('info'),'glass-round','home-detail','aria-label="Открыть страницу"'):''}
  </div>
  ${r?`<div class="spot-progress">${viewingProgress(r)}${esc(remaining(r))}</div>`:''}
 </section>
 <section class="recent-shelf">
  ${shelfMarkup()}
 </section>`;
}
function libraryGrid(items){
 const batch=items.slice(page*9,page*9+9);
 const part=(m,i)=>btn('movie:'+m.id,
  `${artworkFor(m,i>=3)}<span class="library-caption"><strong>${esc(title(m))}</strong>
   <small>${esc([year(m),i<3?genreText(m):'',m.imdbRating?'★ '+m.imdbRating:''].filter(Boolean).join(' · '))}</small></span>`,
  'library-card','movie-'+m.id,`data-film="${esc(m.id)}" data-grid="${i}" ${i===0?'data-initial':''}`);
 return `<div class="library-grid">${batch.map(part).join('')}</div>`;
}
function savedGallery(items){
 if(!items.length)return '';
 const m=items[page],record=historyRows().find(r=>r.movie?.id===m.id&&r.url);
 const cycle=items.length>=5;
 const offsets=[-2,-1,0,1,2].filter(i=>cycle||page+i>=0&&page+i<items.length);
 const covers=offsets.map(offset=>{
  const item=items[(page+offset+items.length)%items.length];
  const image=artworkFor(item,true);
  const caption=`<span class="cover-fallback">${esc(title(item))}</span>`;
  if(!offset)return btn('movie:'+item.id,caption+image+viewingProgress(record),'cover chosen','gallery-main',
    `data-initial data-cover="${esc(item.id)}" aria-label="${esc(title(item))}, ${page+1} из ${items.length}"`);
  return btn('cover-shift:'+offset,caption+image,'cover','cover-'+offset,`data-cover="${esc(item.id)}" data-offset="${offset}" tabindex="-1" aria-label="${esc(title(item))}"`);
 }).join('');
 return `<div class="cover-flow">${covers}</div><div class="gallery-info">
  <h1>${esc(title(m))}</h1>
  <div class="gallery-description">${record?esc([record.episode,remaining(record)].filter(Boolean).join(' · ')):filmInfo(m)}</div>
  <div class="spot-actions">${btn(record?'resume:'+record.key:'smart-movie:'+m.id,icon('play')+(record?'Продолжить':m.type==='series'?'Выбрать серию':'Смотреть'),'glass-play','gallery-watch')}
  ${btn('movie:'+m.id,icon('info'),'glass-round','gallery-detail','aria-label="Открыть страницу"')}
  ${btn('gallery-remove',icon('bookmark'),'glass-round marked','gallery-remove','aria-label="Убрать из избранного"')}</div>
 </div>`;
}
function selectedFavorites(){
 return movieList().filter(m=>genre==='Все'||F.mediaGenres(m,genres).includes(genre));
}
// Keep the menu and genre strip mounted. Measure the actual pose, including
// a transition in flight when the remote sends another repeat.
function moveCover(step,pager=false){
 const items=selectedFavorites(),next=items.length>=5?(page+step+items.length)%items.length:Math.max(0,Math.min(items.length-1,page+step));
 if(!items.length||next===page)return;
 const flow=tv.querySelector('.cover-flow'),bg=tv.querySelector('.gallery-bg');
 if(!flow||!bg)return;
 const animate=!readability.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&typeof flow.animate==='function';
 const poses=new Map();
 if(animate)for(const card of flow.children){
  const style=getComputedStyle(card);
  poses.set(card.dataset.cover,{transform:style.transform,opacity:style.opacity,offset:Number(card.dataset.offset||0)});
 }
 page=next;
 const template=document.createElement('template');template.innerHTML=savedGallery(items);
 const fresh=template.content.querySelector('.cover-flow'),info=template.content.querySelector('.gallery-info');
 flow.replaceWith(fresh);tv.querySelector('.gallery-info').replaceWith(info);
 const previous=bg.querySelector('img');
 bg.innerHTML=artworkFor(items[page]);
 const prev=findKey('page:-1'),forward=findKey('page:1');
 if(prev)prev.disabled=page===0;
 if(forward)forward.disabled=page===items.length-1;
 const count=tv.querySelector('.pager .count');if(count)count.textContent=(page+1)+' из '+items.length;
 const target=pager&&findKey('page:'+step);
 focus(target&&!target.disabled?target:findKey('gallery-main'));
 if(!animate)return;
 const duration=300,easing='cubic-bezier(.22,.74,.24,1)';
 for(const card of fresh.children){
  const old=poses.get(card.dataset.cover),offset=Number(card.dataset.offset||0);
  const from=old&&old.offset===offset+step?{transform:old.transform,opacity:old.opacity}:
    {transform:'translateX('+Math.sign(step)*898+'px) scale(.67)',opacity:0};
  const style=getComputedStyle(card);
  card.animate([from,{transform:style.transform,opacity:style.opacity}],{duration,easing});
 }
 if(previous){
  bg.appendChild(previous);
  previous.animate([{opacity:1},{opacity:0}],{duration,easing,fill:'forwards'}).onfinish=()=>previous.remove();
 }
 info.animate([{opacity:.25,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:225,easing});
}
function catalogScreen(){
 const saved=screen==='saved',available=F.filterMedia(movieList(),'all',saved?'all':catalogOrigin);
 const categories=F.genreOptions(available,genres);
 if(!categories.includes(genre)){genre='Все';page=0;}
 const all=available.filter(m=>genre==='Все'||F.mediaGenres(m,genres).includes(genre));
 const pages=Math.max(1,Math.ceil(all.length/(saved?1:9)));page=Math.min(page,pages-1);
 const current=all[page];
 const chips=categories.map(g=>btn('genre:'+g,esc(genres[g]||g),'chip '+(genre===g?'selected':''),undefined,`aria-pressed="${genre===g}"`)).join('');
 const empty=`<div class="empty"><h2>${saved?'Здесь пока нет фильмов':'Нет фильмов с этими фильтрами'}</h2><p>${saved?'Добавьте фильм или сериал в избранное.':'Измените жанр или страну.'}</p>${btn(saved?'nav:catalog':'catalog-all',saved?'Выбрать фильм':'Все фильмы','button','empty-movies','data-initial')}</div>`;
 return `${saved&&current?`<div class="cinema-bg gallery-bg">${artworkFor(current)}</div>`:''}${libraryHeader()}
 <section class="main catalog ${saved?'collection':'library'}">
 <div class="section-heading"><h1 class="page-title">${saved?'Избранное':'Фильмы'}</h1>
 ${saved?btn('saved-channels',icon('tv')+'Избранные каналы','button section-search','saved-channels'):btn('open-search:movies',icon('search')+'Поиск фильмов и шоу','button section-search','catalog-search')}</div>
 ${!saved||all.length?`<div class="page-bar"><div class="chips genre-chips" aria-label="Жанры">${chips}</div>${pages>1?`<div class="pager">${btn('page:-1','←','button',undefined,`aria-label="Назад" ${page===0?'disabled':''}`)}<span class="count">${page+1} из ${pages}</span>${btn('page:1','→','button',undefined,`aria-label="Дальше" ${page===pages-1?'disabled':''}`)}</div>`:''}</div>`:''}
 ${saved?'':catalogNotice()}
 ${!all.length?empty:saved?savedGallery(all):libraryGrid(all)}
 </section>`;
}
const transliteration={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
const normalizeSearch=s=>String(s||'').toLowerCase().replace(/[а-яё]/g,c=>transliteration[c]).replace(/[^a-z0-9]+/g,'');
const channelAliases={'russia1':'Россия 1','russia24':'Россия 24','russiak':'Россия Культура','channelone':'Первый канал','carousel':'Карусель','friday':'Пятница','ctc':'СТС','ren':'РЕН ТВ'};
function matchesChannel(c,text){const name=normalizeSearch(c.name+' '+c.id);const aliases=Object.entries(channelAliases).filter(([key])=>name.includes(key)).map(([,value])=>value).join(' ');return normalizeSearch(c.name+' '+c.id+' '+aliases).includes(normalizeSearch(text));}
function channelIndices(useCategory=true){const order=F.orderedChannels(channels,channelFilter==='Избранные'?favoriteOrder:channelOrder),ranks=new Map(order.map((c,i)=>[c.url,i]));const q=normalizeSearch(channelQuery);const score=i=>normalizeSearch(channels[i].name).startsWith(q)?0:normalizeSearch(channels[i].id).startsWith(q)?1:2;return channels.map((_,i)=>i).filter(i=>matchesChannel(channels[i],channelQuery)&&(!useCategory||channelFilter==='Все'||(channelFilter==='Избранные'?favoriteChannels[channels[i].url]:channels[i].group.includes(channelFilter)))).sort((a,b)=>score(a)-score(b)||ranks.get(channels[a].url)-ranks.get(channels[b].url));}
function stationGroup(c){return String(c.group||'').split(';').map(g=>groups[g]||g).filter(Boolean).join(' · ');}
function stationLogo(c,large=false){
 const url=safeImage(c.logo);
 return url?`<img class="${large?'channel-big-logo':'network-logo'}" src="${esc(url)}" alt="" ${large?'':'loading="lazy"'}>`:
  `<span class="${large?'channel-initial':'channel-logo'}">${esc(c.name.charAt(0))}</span>`;
}
function stationSchedule(c){
 const raw=epg.channels?.[c.url],at=Date.now(),items=[raw?.current,...(raw?.programs||[])].filter(Boolean);
 return {now:items.find(p=>p.start<=at&&p.end>at),next:items.find(p=>p.start>at)};
}
function stationLine(c){
 const {now}=stationSchedule(c);
 return `<small>${esc(now?.title||stationGroup(c)||'Прямой эфир')}</small>`;
}
function refreshProgrammes(){
 if(screen!=='tv')return;
 const block=tv.querySelector('.now-next');
 if(block&&channels[channel])block.outerHTML=channelGuide(channels[channel]);
 tv.querySelectorAll('[data-channel]').forEach(row=>{
  const c=channels[+row.dataset.channel],line=row.querySelector('.station-copy small');
  if(c&&line)line.outerHTML=stationLine(c);
 });
}
function preview(){
 const c=channels[channel];if(!c)return '';
 const saved=!!favoriteChannels[c.url];
 return `<div class="station-hero"><div class="station-emblem">${stationLogo(c,true)}</div>
  <div class="station-title"><span class="live-pill">Прямой эфир</span>
   <h2>${esc(c.name)}</h2><p>${esc(stationGroup(c))}</p></div></div>
  ${channelGuide(c)}
  <div class="actions station-actions">
   ${btn('channel:'+channel,icon('play')+'Смотреть','glass-play','channel-watch')}
   ${btn('channel-favorite',icon(saved?'check':'plus')+(saved?'В избранном':'В избранное'),'button','channel-save',`aria-pressed="${saved}"`)}
   ${btn('guide','Программа','button','guide','aria-label="Программа передач"')}
  </div>`;
}
function tvScreen(){
 const ids=channelIndices();if(ids.length&&!ids.includes(channel))channel=ids[0];
 const filters=[['Все','Все каналы'],['Избранные','Избранные'],['Movies','Кино'],['News','Новости'],['Kids','Детям'],['Music','Музыка']];
 const favorite=channelFilter==='Избранные';
 const list=ids.map(i=>{
  const c=channels[i];
  return btn('channel:'+i,`<span class="guide-name"><span class="station-icon">${stationLogo(c)}</span>
   <span class="station-copy"><strong>${esc(c.name)}</strong>${stationLine(c)}</span></span>
   ${favoriteChannels[c.url]?'<span class="channel-favorite-mark" aria-label="В избранном">★</span>':''}${icon('arrow')}`,
   'guide-row '+(i===channel?'selected':''),'channel-'+i,`data-channel="${i}" ${i===channel?'data-initial':''}`);
 }).join('');
 const empty=`<div class="empty"><h2>${favorite&&!channelQuery?'Нет избранных каналов':'Каналы не найдены'}</h2>
  <p>${favorite&&!channelQuery?'Выберите канал и нажмите →, чтобы добавить его в избранное.':'Попробуйте другое название или категорию.'}</p>
  ${btn(channelQuery?'clear-channels':'channels-filter:Все',channelQuery?'Сбросить поиск':'Все каналы','button','empty-channels','data-initial')}</div>`;
 return `${libraryHeader()}<section class="main broadcast">
  <div class="section-heading"><h1 class="page-title">Телеканалы</h1>
   ${btn('open-search:channels',icon('search')+'<span>'+esc(channelQuery||'Поиск каналов')+'</span>','button section-search','channel-search')}
   ${btn('voice-search:channels',icon('mic'),'button voice-button','channel-voice','aria-label="Голосовой поиск телеканалов"')}
   ${channelQuery?btn('clear-channels','Сбросить поиск','button small'):''}</div>
  <div class="page-bar"><div class="chips">${filters.map(([g,n])=>btn('channels-filter:'+g,n,'chip '+(channelFilter===g?'selected':''),undefined,`aria-pressed="${channelFilter===g}"`)).join('')}</div>
   ${btn('channel-order',favorite?'↕ Порядок избранных':'↕ Порядок каналов','button small','channel-order')}</div>
  <div class="tv-layout"><div class="guide-list scroll">${list||empty}</div>
  ${list?`<div id="tv-preview" class="tv-preview glass-panel">${preview()}</div>`:''}</div>
 </section>${hints([['↑ ↓','каналы'],['OK','смотреть'],['→','действия'],['Назад','вернуться']])}`;
}
function detail(){
 const m=movie,clips=trailers(m),name=title(m),saved=!!favorites[m.id],queued=!!later[m.id],down=castDown(m);
 const director=Array.isArray(m.director)?m.director.join(', '):m.director;
 const record=historyRows().find(r=>r.movie?.id===m.id&&r.url);
 return `<div class="cinema-bg feature-bg">${artworkFor(m)}</div>${libraryHeader()}
 <section class="main feature-page">
  <div class="detail-copy">
   <div class="kicker">${esc([year(m),genreText(m)].filter(Boolean).join('　·　')||'Фильм')}</div>
   <h1 class="${name.length>27?'long-title':''}">${esc(name)}</h1>
   <div class="spot-meta">${m.imdbRating?`<b>★ ${esc(m.imdbRating)}</b>`:''}
     ${esc(durationLabel(m))}
     ${director?`<span>Режиссёр　${esc(director)}</span>`:''}</div>
   <p class="synopsis">${esc(m.description||'Описание пока недоступно.')}</p>
   ${movieDetailError?'<p class="catalog-notice">'+esc(movieDetailError)+'</p>':''}${metadataLanguageNotice(m)}
   <div class="actions title-actions">
    ${btn(record?'resume:'+record.key:'smart-watch',icon('play')+(record?'Продолжить':'Смотреть'),'glass-play','detail-watch','data-initial'+down)}
    ${btn('sources','Варианты','button','manual-sources',down)}
    ${clips.length?btn('trailers',icon('film')+'Трейлер'+(clips.length>1?'ы · '+clips.length:''),'button','detail-trailer',down):''}
    ${btn('later',icon(queued?'check':'plus')+(queued?'В списке':'Смотреть позже'),'button','later',`aria-pressed="${queued}"`+down)}
    ${btn('favorite',icon('bookmark'),'glass-round'+(saved?' marked':''),'detail-save',`aria-pressed="${saved}" aria-label="${saved?'Убрать из избранного':'В избранное'}"`+down)}
    ${btn('film-info',icon('info'),'glass-round','film-info','aria-label="Полное описание"'+down)}
   </div>
   ${record?`<div class="spot-progress">${viewingProgress(record)}${esc(remaining(record))}</div>`:''}
  </div>
  <section class="detail-info">${castBlock(m)}</section>
 </section>`;
}
function showFilmInfo(){
 const m=movie;
 modal(title(m),`<div class="film-notes scroll" tabindex="0" data-initial data-key="film-notes">
  <p>${filmInfo(m)}</p><p>${esc(m.description||'Описание пока недоступно.')}</p>
  <small>Буфер просмотра · ${bufferSize(bufferMb)} · ${bufferStorageLabel()}</small></div>
  ${btn('close-overlay','Закрыть','button')}`,'film-info');
}
// Retain alternate releases opened in this session when they drop out of playback history.
const recentFileLists=new Set();
function receiveFileList(files){
 if(!playing)return;
 playing.files=files;
 if(!files?.length)return;
 recentFileLists.delete(playing);
 recentFileLists.add(playing);
 if(recentFileLists.size>8)recentFileLists.delete(recentFileLists.values().next().value);
}
function viewingSizes(media){
 return F.sourceSizeLabels(media,[...new Set([playing,...Array.from(recentFileLists).reverse(),...Object.values(history)])]);
}
function sourceScreen(){
 const sizeLabel=viewingSizes(movie);
 const warning=[sourceNotice,sourceWarnings.join(' · '),preferences.language==='ru'&&sources.length&&!sources.some(s=>F.audioLanguages(s).includes('ru'))?'Русский звук в названиях найденных раздач не указан. Проверьте дорожки в плеере.':''].filter(Boolean).join(' ');
 return `${libraryHeader()}<section class="source-panel"><div class="source-heading">${esc(title(movie))} ${movie.selectedEpisode?' · '+esc(episodeLabel(movie.selectedEpisode)):esc(year(movie))}</div><h1>${sourceBusy?'Загружаем варианты…':sourceCurated?'Выберите качество':'Варианты просмотра'+(sources.length?' · '+sources.length:'')}</h1><p class="source-note">${sourceCurated?'Готовые варианты с русским звуком. Если они не подойдут, нажмите «Найти другие варианты».':movie.selectedEpisode?'Подойдёт отдельная серия или сезон целиком.':'Если видео тормозит, попробуйте файл поменьше. Число раздающих по данным трекера может устареть.'}</p><div class="source-tools">${btn('edit-source-query','Изменить поиск','button small')}${btn('sources-reload',sourceBusy?'Загрузка…':sourceCurated?'Найти другие варианты':'Повторить поиск','button small',undefined,sourceBusy?'disabled':'')}${btn('preferences','Качество и язык','button small')}${btn('magnet','Своя ссылка','button small')}${warning&&!sourceBusy&&sources.length?`<span class="source-warning">${esc(warning)}</span>`:''}</div><div class="source-list scroll">${sourceBusy?loading('Проверяем торрент-источники…'):sourceError?`<div class="empty"><h2>Не удалось найти видео</h2><p>${esc(sourceError)}</p></div>`:sources.length?sources.map((s,i)=>btn('torrent:'+i,`<span class="res">${esc(s.quality)}</span><span class="source-description"><strong>${esc(sourceCurated?(s.label||'Русская озвучка'):s.title)}</strong><small>${esc(sizeLabel(s))} · ${esc(s.source)} · ${esc(F.audioLabel(s))}${movie.selectedEpisode?' · '+['Номер серии совпадает','Сезон или сборник','Проверьте список файлов'][s.episodeScope]:''}</small></span><span class="source-status ${s.seeds===0?'zero':''}">${sourceCurated?'Из подборки':s.seeds>0?'Раздают: '+s.seeds:s.seeds===0?'Нет раздающих':'Нет данных'}</span>`,'source-row','source-'+i,`data-source="${i}" ${i===0?'data-initial':''}`)).join(''):'<div class="empty"><h2>Ничего не найдено</h2><p>Попробуйте другое написание или оригинальное название.<br>Сезоны и сборники ищем автоматически.</p></div>'}</div><p class="source-footnote">${sourceCurated?'Подборка'+(sourceUpdated?' от '+esc(new Date(sourceUpdated).toLocaleDateString('ru-RU')):'')+' · ':''}Точный размер видео доступен после получения списка файлов.</p></section>${hints([['↑ ↓','варианты'],['OK','выбрать'],['Назад','вернуться']])}`;
}
function queryDisplay(text){
 const cursor=Math.min(text.length,searchMode==='channels'?channelQueryCursor:queryCursor);
 const slot=position=>`<span class="query-slot" aria-hidden="true">${position===cursor?'<span class="query-caret"></span>':''}</span>`;
 let position=0;
 const letters=Array.from(text).map(letter=>{position+=letter.length;return `<span class="query-letter">${esc(letter)}</span>${slot(position)}`;}).join('');
 return `<span class="query-text">${slot(0)}${letters}${text?'':'<span class="query-placeholder">Введите название…</span>'}</span>`;
}
function searchScreen(){
 const isChannels=searchMode==='channels',text=isChannels?channelQuery:query;
 const letters=(keyboard==='ru'?'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ':'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789').split('');
 const mode={all:'Всё',movies:'Фильмы',series:'Сериалы',show:'Шоу',torrents:'Раздачи',channels:'Телеканалы'}[searchMode]||'Всё';
 const label=searchMode==='series'?'Название сериала':searchMode==='torrents'?'Название раздачи':isChannels?'Название телеканала':'Название фильма, сериала или шоу';
 return `${libraryHeader()}<section class="main search-page search-calm"><div class="search-canvas"><h1 class="page-title">Поиск</h1>
  <div id="search-query-label" class="search-field-label">${label}</div>
  <div class="search-input-row">${btn('input-search',queryDisplay(text),'search-query','search-query',`data-initial aria-label="${label}: ${esc(text||'пусто')}" data-nav-down="${searchKeyboard?'key:'+letters[0]:'search-submit'}"`)}${btn('clear','Очистить','button search-clear','clear','data-nav-left="search-query" data-nav-right="search-voice" data-nav-down="search-submit"')}${btn('voice-search:'+ (isChannels?'channels':'movies'),icon('mic'),'button cursor-button','search-voice','aria-label="Голосовой поиск" data-nav-left="clear" data-nav-down="search-submit"')}</div>
  <div class="search-primary-tools">${btn('search-submit',isChannels?'Показать каналы':'Найти','button primary','search-submit','data-nav-up="search-query" data-nav-right="search-filter" data-nav-down="search-keyboard"')}${btn('search-filter','Искать: '+mode+' <span aria-hidden="true">⌄</span>','button search-secondary search-filter','search-filter','aria-haspopup="dialog" data-nav-left="search-submit" data-nav-right="search-keyboard" data-nav-up="search-query"')}${btn('search-keyboard',searchKeyboard?'Скрыть клавиатуру':'Клавиатура','button search-secondary','search-keyboard',`aria-expanded="${searchKeyboard}" aria-controls="search-keyboard-panel" data-nav-left="search-filter" data-nav-up="search-query"`)}</div>
  ${searchKeyboard?`<div id="search-keyboard-panel" class="search-keyboard-panel"><div class="keyboard" role="group" aria-label="Клавиатура">${letters.map(k=>btn('key:'+k,k,'key')).join('')}${btn('space','Пробел','key wide')}${btn('erase',icon('backspace'),'key wide',undefined,'aria-label="Удалить букву слева от курсора"')}</div><div class="search-keyboard-tools">${btn('keyboard',keyboard==='ru'?'ABC · 123':'АБВ','button small')}${btn('cursor:-1',icon('back'),'button small cursor-button',undefined,'aria-label="Курсор влево"')}${btn('cursor:1',icon('arrow'),'button small cursor-button',undefined,'aria-label="Курсор вправо"')}</div></div>`:'<p class="search-entry-hint">OK в строке поиска — ввод с пульта</p>'}
 </div></section>${hints([['OK','выбрать'],['Назад',searchKeyboard?'скрыть клавиатуру':'вернуться']])}`;
}
function searchFilter(){
 modal('Где искать',`<div class="tool-list">${[['all','Всё: фильмы, сериалы и шоу'],['movies','Только фильмы'],['series','Только сериалы'],['show','Только шоу'],['torrents','По раздачам'],['channels','Телеканалы']].map(([value,label])=>btn('search-mode:'+value,(searchMode===value?'✓ ':'')+label,'button',undefined,`aria-pressed="${searchMode===value}"`)).join('')}${btn('close-overlay','Назад','button')}</div>`,'search-filter');
}
function settings(){return `${libraryHeader()}<section class="main"><h1 class="page-title">Настройки</h1><p class="lead">Просмотр, телеканалы и обновления</p><div class="settings-list scroll">${btn('view-settings','Удобство просмотра <small>Автовыбор, буфер, ночной звук и трейлеры</small>','button')}${btn('catalog-settings','Каталоги фильмов и сериалов <small>Русские описания, поиск и популярное</small>','button')}${btn('updates','Обновления приложения <small>'+esc(update.version?'Доступна '+update.version:'Смотрим '+update.installedVersion)+'</small>','button')}${btn('readability','Текст и выделение <small>Размер текста, контраст фокуса и анимации</small>','button')}${btn('preferences','Качество и язык <small>Предпочтения видео, звука и субтитров</small>','button')}${btn('epg-source','Источник программы передач <small>Своя ссылка XMLTV или XMLTV.GZ</small>','button')}${btn('guide-refresh','Обновить программу передач <small>Получить расписание каналов</small>','button')}${btn('memory-info','Память и сбои <small>Память телевизора и причина последнего завершения</small>','button')}${btn('buffer-settings','Буфер видео <small>'+bufferSize(bufferMb)+' · '+bufferStorageLabel()+'</small>','button')}${btn('refresh-channels','Обновить список каналов <small>Получить список Смотрим с GitHub</small>','button')}${btn('playlist','Добавить список каналов <small>Ссылка на ваш IPTV-плейлист (M3U)</small>','button')}${btn('magnet','Открыть торрент по ссылке <small>Вставить magnet-ссылку</small>','button')}${btn('refresh-catalog','Обновить каталог фильмов <small>Загрузить подборку популярных фильмов</small>','button')}${btn('clear-history','Очистить историю просмотра <small>Удалить прогресс фильмов и сериалов</small>','button')}${btn('about','О приложении и источниках <small>Смотрим 0.8.3</small>','button')}</div><p class="settings-footer">Фильмы загружаются частями и не сохраняются целиком. Для большего запаса видео выберите буфер во внутренней памяти. Он очищается при выходе из просмотра.</p></section>${hints([['OK','открыть'],['Назад','на главную']])}`;}
function playbackMessage(raw){
 const text=String(raw||'');
 if(/ERROR_CODE_(DECOD|PARSING|AUDIO_TRACK|VIDEO_FRAME)/.test(text))return 'Телевизор не смог воспроизвести этот формат видео. Выберите другой вариант качества или другой файл.';
 if(/ERROR_CODE_IO_BAD_HTTP_STATUS/.test(text))return playing?.kind==='live'?'Ссылка на эфир сейчас недоступна. Повторите подключение или выберите другой канал.':'Источник видео сейчас недоступен. Выберите другой вариант просмотра.';
 if(/ERROR_CODE_IO_NETWORK|SocketTimeout|UnknownHost/.test(text))return 'Не удалось загрузить видео. Проверьте подключение к интернету и попробуйте снова.';
 return text.replace(/другую раздачу/g,'другой вариант просмотра');
}
function showPlaybackDetails(){
 const e=document.createElement('div');e.className='overlay';e.dataset.returnFocus='playback-details';
 e.innerHTML=`<section class="sheet" role="dialog" aria-modal="true" aria-labelledby="error-details-title"><h2 id="error-details-title">Подробности ошибки</h2><p>Этот текст поможет разобраться в причине сбоя.</p><button class="update-notes scroll" data-action="error-details-text" data-key="error-details-text" aria-label="Технические подробности. Стрелки вверх и вниз прокручивают текст"><p>${esc(playError)}</p></button>${btn('close-overlay','Закрыть','button primary')}</section>`;
 tv.appendChild(e);focus(e.querySelector('[data-action="close-overlay"]'));
}
function playerIcon(action,glyph,label,links={},primary=false){
 const nav=Object.entries(links).map(([direction,target])=>`data-nav-${direction}="${esc(target)}"`).join(' ');
 return btn(action,icon(glyph),'player-icon'+(primary?' transport-main':''),action,`aria-label="${esc(label)}" ${nav} ${primary?'data-initial':''}`);
}
// Keep the verified timestamps locally. A suggestion borrowed from other episodes
// is never written back as a verified marker and only seeks when OK is pressed.
const markerCache=storage.get('episodeMarkers',{});
const openings=storage.get('seasonOpenings',{});
function markerQuery(item){
 const exact=F.segmentQuery(item);
 if(exact||item?.movie?.type!=='series')return exact;
 return F.segmentQuery({...item,seriesEpisode:currentFile()});
}
function markerSeason(item){
 const ep=item?.seriesEpisode||currentFile(),id=F.contentId(item?.movie);
 return id&&item?.movie?.type==='series'&&ep?.season>0&&ep.episode>0?id+':'+ep.season:'';
}
function resetSegments(){
 segmentTicket++;segmentState=null;clearNextUp();
 document.getElementById('skip-intro')?.remove();
}
function rememberMarkers(key,value){
 delete markerCache[key];markerCache[key]=value;
 const keys=Object.keys(markerCache);
 while(keys.length>180)delete markerCache[keys.shift()];
 storage.set('episodeMarkers',markerCache);
}
function seasonSuggestion(season,ep){
 if(!season)return null;
 const samples={};
 for(const entry of Object.values(markerCache)){
  if(entry.season===season&&entry.intro)samples[entry.episode]=entry.intro;
 }
 return F.seasonIntro(samples,ep);
}
async function loadSegments(){
 const item=playing;
 if(item?.kind!=='torrent'||!Number.isInteger(item.fileIndex))return;
 const query=markerQuery(item),season=markerSeason(item),episode=(item.seriesEpisode||currentFile())?.episode;
 const key=JSON.stringify(query||[season,episode]);
 if(segmentState?.item===item&&segmentState.key===key)return;
 const cached=query&&markerCache[key];
 const state=segmentState={item,key,season,episode,recap:cached?.recap||null,intro:cached?.intro||null,outro:cached?.outro||null,dismissed:false};
 const ticket=++segmentTicket;
 state.suggestion=seasonSuggestion(season,episode);
 state.noIntro=cached?.noIntro;
 completeAtCredits();syncIntroButton();
 if(!query||cached&&Date.now()-cached.updated<86400000)return;
 try{
  const data=await rpc('playback-segments',query);
  if(ticket!==segmentTicket||playing!==item||key!==JSON.stringify(markerQuery(playing))||!F.segmentsMatch(data,query))return;
  state.noIntro=!!data.no_intro;
  state.recap=C.recap(data,query,F);state.intro=F.introSegment(data,query);
  state.outro=F.creditsSegment(data,query);
  if(state.recap||state.intro||state.outro||state.noIntro||data.no_outro)rememberMarkers(key,{
   season,episode,recap:state.recap,intro:state.intro,outro:state.outro,noIntro:state.noIntro,updated:Date.now()
  });
  completeAtCredits();syncIntroButton();
 }catch(_){/* Missing timestamps cannot block playback. */}
}
function activeIntro(){
 const state=segmentState;
 if(!state||state.item!==playing)return null;
 if(state.recap&&playState.position>=state.recap.start&&playState.position<state.recap.end)return state.recap;
 if(state.noIntro)return null;
 if(state.intro)return state.intro;
 if(!state.season||state.episode<=1)return null;
 const custom=openings[state.season];
 return custom?{start:0,end:custom,estimated:true}:state.suggestion;
}
function rememberOpening(end){
 const {season}=segmentState||{};
 if(!season||!Number.isFinite(end)||end<5000||end>240000||end>=playState.duration)return;
 openings[season]=end;
 storage.set('seasonOpenings',openings);closeOverlay();
 toast('Конец заставки сохранён для этого сезона · '+time(end));
}
function completeAtCredits(){
 if(playing?.kind!=='torrent'||playing.completed||!Number.isInteger(playing.fileIndex)||awaitingFile||seekPreview!==null||playError)return;
 const credits=segmentState?.item===playing?segmentState.outro:null;
 if(!F.creditsReached(credits,playState,playing.movie?.type))return;
 playing.completed=true;persistProgress(playState.position);lastSaved=Date.now();
 if(screen==='home')render();
}
// Bind the countdown and any pending catalogue lookup to this exact playback.
// Only explicit episode matches may start without further input.
let nextUp=null;
function clearNextUp(){
 clearInterval(nextUp?.timer);nextUp=null;
 document.getElementById('up-next')?.remove();
}
function nextOption(){
 if(playing?.kind!=='torrent'||!Number.isInteger(playing.fileIndex)||playing.movie?.type==='movie')return null;
 if(nextUp?.item===playing&&nextUp.files===playing.files&&nextUp.videos===playing.movie?.videos)return nextUp.option;
 const old=nextUp;
 clearNextUp();
 const option=F.followingEpisode(playing,torrentSeason(playing));
 nextUp={item:playing,files:playing.files,videos:playing.movie?.videos,option,
  canceled:old?.item===playing&&old.canceled,remaining:10000};
 return option;
}
function autoplayEnabled(){return storage.get('autoplaySeries','yes')!=='no';}
function cancelNext(){
 if(!nextUp)return;
 nextUp.canceled=true;clearInterval(nextUp.timer);
 const button=document.getElementById('up-next');
 const focused=button&&document.activeElement===button;
 button?.remove();
 if(focused&&controls)focus(findKey('pause'));
}
function nextAction(){
 const option=nextOption();if(!option)return;
 const state=nextUp,target=option.target;
 cancelNext();tv.querySelector('.overlay')?.remove();
 if(option.file){selectEpisode(option.file.index);return;}
 if(option.ambiguous){episodesDialog(false);return;}
 if(state.source){
  const progress=seriesProgress[seriesProgressKey(playing.movie,target)];
  const nextMovie={...playing.movie,selectedEpisode:target,browseSeason:target.season};
  playerSources={items:state.sources,curated:true,warnings:[],notice:''};
  replacePlayback({kind:'torrent',url:state.source.magnet,title:title(nextMovie),movie:nextMovie,sourceMovie:nextMovie,
   seriesEpisode:target,torrentSeason:target.season,position:progress?.completed?0:progress?.position||0});
  return;
 }
 pendingSeriesNext={movie:playing.movie,episode:target};
 leavePlayer('series-next');
}
async function prepareNextSource(state){
 state.requested=true;
 const {target}=state.option;
 try{
  const result=await rpc('catalog-sources',{item:compactMovie(state.item.movie),season:target.season,episode:target.episode});
  if(state!==nextUp||state.item!==playing||state.canceled)return;
  state.sources=F.episodeSources(result.items||[],target,preferences);
  state.source=pickSource(state.sources.filter(s=>s.catalogSource),{...state.item.movie,selectedEpisode:target},new Set([C.key(playing.url)]))||F.autoSource(state.sources,target,playing.url);
 }catch(_){/* An unverified search result always requires a manual choice. */}
}
function nextTick(){
 const state=nextUp;
 if(!state||state.canceled||state.item!==playing)return;
 const now=performance.now(),elapsed=Math.min(1000,Math.max(0,now-(state.lastTick||now)));
 state.lastTick=now;
 if(!autoplayEnabled()||sleepState.episode||screen!=='player'||playError||awaitingFile||seekPreview!==null||
    document.hidden||tv.querySelector('.overlay')||(!state.ended&&(playState.loading||!playState.playing))){
  const button=document.getElementById('up-next');
  if(button===document.activeElement&&controls)focus(findKey('pause'));
  button?.remove();return;
 }
 if(!state.ended&&!canCountDown()){
  state.remaining=10000;state.lastTick=0;
  clearInterval(state.timer);state.timer=null;
  document.getElementById('up-next')?.remove();return;
 }
 state.remaining-=elapsed;
 if(state.remaining<=0){nextAction();return;}
 let button=document.getElementById('up-next');
 if(!button){
  tv.insertAdjacentHTML('beforeend',btn('advance-episode',icon('play')+'<span><strong></strong><small></small></span>',
   'button intro-skip up-next','advance-episode','id="up-next" data-nav-left="pause" data-nav-down="timeline"'));
  button=document.getElementById('up-next');
  button.querySelector('small').textContent=episodeLabel(state.option.target)+'   ·   Назад — отменить';
 }
 const text='Следующая серия через '+Math.ceil(state.remaining/1000)+' с';
 if(button.querySelector('strong').textContent!==text)button.querySelector('strong').textContent=text;
 button.classList.toggle('quiet',!controls);
 if((!controls||state.ended)&&document.activeElement!==button)focus(button);
}
function canCountDown(){
 const {duration,position}=playState;
 if(!duration||duration<60000||!(position>0))return false;
 const credits=segmentState?.item===playing?segmentState.outro:null;
 // Wait for the end of the file when no matching marker exists, or when there
 // may be a post-credits scene. A near-end history estimate is not a skip cue.
 if(!F.exactCredits(credits,duration)||credits.hasPostCredits)return duration-position<=10000;
 return position>=credits.start;
}
function checkNext(ended=false){
 if(!autoplayEnabled()||sleepState.episode||screen!=='player'||playError||awaitingFile)return false;
 const option=nextOption();if(!option||nextUp.canceled||option.ambiguous)return false;
 if(!option.file&&!nextUp.requested&&playing.movie?.id)prepareNextSource(nextUp);
 if(!option.file&&!nextUp.source)return false;
 if(ended)nextUp.ended=true;
 if(!ended&&!canCountDown())return false;
 if(!nextUp.timer){nextUp.timer=setInterval(nextTick,250);nextTick();}
 return true;
}
function syncNextShortcut(){
 const dock=tv.querySelector('#player .control-glass');
 if(!dock||playing?.kind!=='torrent')return;
 const option=nextOption(),anchor=findKey('mini-player'),button=dock.querySelector('[data-key="next-episode"]');
 if(!anchor||Boolean(option)===Boolean(button))return;
 if(option)anchor.insertAdjacentHTML('beforebegin',playerIcon('next-episode','nextEpisode','Следующая серия',
  {left:'video-options',right:'mini-player',up:'timeline',down:'pause'}));
 else button.remove();
 findKey('video-options')?.setAttribute('data-nav-right',option?'next-episode':'mini-player');
 anchor.setAttribute('data-nav-left',option?'next-episode':'video-options');
}
function creditsTool(){
 if(playing?.kind!=='torrent'||!Number.isInteger(playing.fileIndex)||playing.completed||playState.loading||
    !(playState.duration>0&&playState.position>=playState.duration/2))return '';
 return btn('mark-credits','Уже идут титры <small>Отметить просмотренным</small>','button');
}
function markCredits(){
 if(!creditsTool())return;
 playing.completed=true;
 persistProgress(playState.position);
 closeOverlay();toast('Просмотрено · видео продолжит играть');
}
function episodeTools(){
 const option=nextOption();
 if(!option)return '';
 const toggle=autoplayEnabled()?'Включён':'Выключен';
 return btn('advance-episode','Следующая серия <small>'+episodeLabel(option.target)+'</small>','button')+
  btn('toggle-autoplay','Автопереход <small>'+toggle+'</small>','button');
}
function openingTools(){
 if(!segmentState?.season||segmentState.item!==playing)return '';
 const saved=openings[segmentState.season];
 if(saved)return btn('clear-opening','Забыть заставку сезона <small>'+time(saved)+'</small>','button');
 const end=playState.position;
 if(segmentState.intro||segmentState.noIntro||playState.loading||!(end>=5000&&end<=240000&&end<playState.duration))return '';
 return btn('save-opening:'+Math.round(end),'Запомнить конец заставки <small>Для этого сезона · '+time(end)+'</small>','button');
}
function syncIntroButton(){
 const segment=activeIntro();
 if(segmentState&&segmentState.wasRecap!==!!segment?.recap){segmentState.wasRecap=!!segment?.recap;segmentState.dismissed=false;document.getElementById('skip-intro')?.remove();}
 if(segment&&(playState.position<segment.start||playState.position>=segment.end))segmentState.dismissed=false;
 const visible=screen==='player'&&!playError&&!awaitingFile&&seekPreview===null&&!tv.querySelector('.overlay')&&!segmentState?.dismissed&&F.introTarget(segment,playState)!==null;
 let button=document.getElementById('skip-intro');
 findKey('video-options')?.setAttribute('data-nav-up',visible?'skip-intro':'timeline');
 findKey('player-tools')?.setAttribute('data-nav-up',visible?'skip-intro':playing?.kind==='live'?'pause':'timeline');
 if(!visible){if(button===document.activeElement){if(controls)focus(findKey('pause'));else button.blur();}button?.remove();return;}
 if(!button){tv.insertAdjacentHTML('beforeend',btn('skip-intro',(segment.recap?'Пропустить пересказ':segment.estimated?'Пропустить заставку ≈ '+time(segment.end):'Пропустить заставку')+icon('arrow'),'button intro-skip','skip-intro','id="skip-intro" data-nav-left="pause" data-nav-up="forward" data-nav-down="video-options"'));button=document.getElementById('skip-intro');}
 button.classList.toggle('quiet',!controls);
 if(!controls&&document.activeElement!==button)focus(button);
}
function skipIntro(){
 const target=F.introTarget(activeIntro(),playState);if(target===null)return;
 segmentState.dismissed=true;if(native)Native.command('seek:'+target);syncIntroButton();scheduleHide();
}
function playerInfo(p){
 const info=[];
 if(p.videoWidth>=3800||p.videoHeight>=2100)info.push('4K');
 else if(p.videoHeight>0)info.push(p.videoHeight+'p');
 if(p.hdr)info.push('HDR');
 const language={ru:'Русский',rus:'Русский',en:'Английский',eng:'Английский'}[p.audioLang]||'';
 const sound={1:'Моно',2:'Стерео',6:'5.1',8:'7.1'}[p.audioChannels]||'';
 if(language||sound)info.push([language,sound].filter(Boolean).join(' '));
 if(playing?.kind==='torrent')info.push(transferText(p));
 return info.join('   ·   ');
}
function playerScreen(){
 if(playError)return `<section class="player-error"><div class="sheet"><h2>${playing?.kind==='live'?'Канал сейчас недоступен':'Не удалось начать просмотр'}</h2><p>${esc(playbackMessage(playError))}</p><div class="actions">${playing?.kind==='live'?btn('retry-playback','Повторить','button primary',undefined,'data-initial'):''}${btn('player-selection',playing?.kind==='live'?'К списку каналов':'Другой вариант','button',undefined,playing?.kind==='live'?'':'data-initial')}${playbackMessage(playError)!==playError?btn('playback-details','Подробности','button'):''}</div></div></section>`;
 const p=playState,live=playing?.kind==='live',duration=p.duration||0,pos=p.position||0,videoAction=live?'quick-channels':'video-options';
 return `<div id="player" class="${controls?'':'player-hidden'}">
  <div class="player-shade"></div>
  <header class="player-top">
   ${playerIcon('finish-playback','back','Выйти из плеера',{right:'pause',down:'pause'})}
   <strong class="player-title">${esc(playing?.title||'Видео')}</strong><span data-wall-clock>${clockText()}</span>
  </header>
  <div id="buffer-status" class="player-status" ${p.loading?'':'hidden'}>${loading(live?loadingMessage||'Эфир загружается…':F.bufferingLabel(p,loadingMessage))}<small id="transfer">${live?'Подключаемся к каналу…':transferText(p)}</small></div>
  <div class="player-transport" role="group" aria-label="Воспроизведение">
   ${live?'':playerIcon('rewind','rewind','Назад на 10 секунд',{left:'audio',right:'pause',up:'finish-playback',down:'timeline'})}
   ${playerIcon('pause',(p.playWhenReady??p.playing)?'pause':'play',(p.playWhenReady??p.playing)?'Пауза':'Продолжить просмотр',{left:live?'audio':'rewind',right:live?videoAction:'forward',up:'finish-playback',down:live?'audio':'timeline'},true)}
   ${live?'':playerIcon('forward','forward','Вперёд на 10 секунд',{left:'pause',right:videoAction,up:'finish-playback',down:'timeline'})}
  </div>
  <section class="player-bottom">
   ${live?'<div class="player-live"><i></i>Прямой эфир</div>':btn('timeline',`<span class="timeline-track"><span id="buffer-bar" class="timeline-buffer" style="width:${duration?Math.min(100,(p.buffered||0)/duration*100):0}%"></span><span id="play-bar" class="timeline-played" style="width:${duration?Math.min(100,pos/duration*100):0}%"></span></span>`,'timeline','timeline','aria-label="Перемотка. Стрелки меняют время, OK подтверждает" data-nav-up="pause" data-nav-down="audio"')+`<div class="timecodes"><span id="elapsed">${time(pos)}</span><span id="duration">${time(duration)}</span></div>`}
   <div class="player-edge-tools">
    <div id="player-description">${esc(playerInfo(p))}</div>
    <div class="control-glass">
     ${playerIcon('audio','audio','Звуковая дорожка',{left:'pause',right:'subtitles',up:live?'pause':'timeline'})}
     ${playerIcon('subtitles','sub','Субтитры',{left:'audio',right:videoAction,up:live?'pause':'timeline'})}
     ${playerIcon(videoAction,live?'tv':'video',live?'Телеканалы':'Видео и раздачи',{left:'subtitles',up:live?'pause':'timeline',right:'mini-player'})}
     ${playerIcon('mini-player','pip','Картинка в картинке',{left:videoAction,right:'player-tools',up:live?'pause':'timeline',down:'pause'})}
     ${playerIcon('player-tools','more','Ещё',{left:'mini-player',up:live?'pause':'timeline',down:'pause'})}
    </div>
   </div>
  </section>
 </div>`;
}
function transferText(p){return `Запас: ${F.bufferAhead(p)} сек · Подключений: ${p.peers??0} · ${((p.rate||0)/1048576).toFixed(1).replace('.',',')} МБ/с`;}
function snapshot(){return {screen,movie,channel,page,genre,channelFilter,actorView,focusKey:lastFocus};}
function go(next,push=false){if(push)stack.push(snapshot());else stack=[];screen=next;render();}
function render(){document.documentElement.classList.toggle('playing',screen==='player');document.body.classList.toggle('playing',screen==='player');const fn={home,series:seriesScreen,'series-detail':seriesDetail,history:historyScreen,catalog:catalogScreen,results:resultsScreen,saved:catalogScreen,tv:tvScreen,detail,actor:actorScreen,sources:sourceScreen,search:searchScreen,settings,updates:updateScreen,player:playerScreen};tv.dataset.screen=screen;tv.innerHTML=(fn[screen]||home)()+updateNotice()+miniPlayer();syncVideoMode();const key=focusMemory[screen],remembered=findKey(key);focus((remembered&&!remembered.disabled?remembered:null)||tv.querySelector('[data-initial]')||tv.querySelector('.main button:not(:disabled),.source-panel button:not(:disabled)')||tv.querySelector('button'));const caret=tv.querySelector('.query-caret'),text=tv.querySelector('.query-text');if(caret&&text){const c=caret.getBoundingClientRect(),r=text.getBoundingClientRect(),scale=tv.getBoundingClientRect().width/1920;if(c.right>r.right-20)text.scrollLeft+=(c.right-r.right+25)/scale;else if(c.left<r.left+10)text.scrollLeft-=(r.left+10-c.left)/scale;}}
function findKey(key){return key?Array.from(tv.querySelectorAll('[data-key]')).find(b=>b.dataset.key===key):null;}
let focusedControl=null;
function focus(el){
 if(!el||el.disabled||el===focusedControl&&document.activeElement===el)return;
 focusedControl?.classList.remove('focused');
 focusedControl=el;
 el.classList.add('focused');
 const overlay=el.closest('.overlay');
 // Returning from a shelf must reveal the hidden hero before WebView can focus it.
 stopClip();
 if(!overlay&&(screen==='home'||el.dataset.film||el.dataset.historyIndex!==undefined))highlightFilm(el);
 el.focus({preventScroll:true});
 lastFocus=el.dataset.key||'';
 if(!overlay){
  focusMemory[screen]=lastFocus;
  if(!el.closest('.glass-header'))lastContent[screen]=lastFocus;
 }
 const genresRow=el.closest('.genre-chips'),container=el.closest('.scroll');
 if(genresRow||container){
  const r=el.getBoundingClientRect(),scale=tv.getBoundingClientRect().width/1920;
  if(genresRow){
   const c=genresRow.getBoundingClientRect();
   if(r.left<c.left+12)genresRow.scrollLeft-=(c.left+12-r.left)/scale;
   else if(r.right>c.right-12)genresRow.scrollLeft+=(r.right-c.right+12)/scale;
  }
  if(container){
   const c=container.getBoundingClientRect();
   if(r.top<c.top+12)container.scrollTop-=(c.top+12-r.top)/scale;
   else if(r.bottom>c.bottom-12)container.scrollTop+=(r.bottom-c.bottom+12)/scale;
  }
 }
 if(screen==='tv'&&el.dataset.channel!==undefined&&channel!==+el.dataset.channel){
  el.parentElement.querySelector('.selected')?.classList.remove('selected');
  el.classList.add('selected');
  channel=+el.dataset.channel;
  document.getElementById('tv-preview').innerHTML=preview();
 }
}
function toast(message){clearTimeout(toastTimer);tv.querySelector('.toast')?.remove();const e=document.createElement('div');e.className='toast';e.setAttribute('role','status');e.textContent=message;tv.appendChild(e);toastTimer=setTimeout(()=>e.remove(),4300);}
function rpc(method,args={}){return new Promise((resolve,reject)=>{if(!native){previewRequest(method,args).then(resolve,reject);return;}const id=++requestId;const timer=setTimeout(()=>{requests.delete(id);reject(new Error('Источник не ответил. Попробуйте ещё раз.'));},65000);requests.set(id,{resolve,reject,timer});Native.request(id,method,JSON.stringify(args));});}
window.nativeReply=(id,value,error)=>{const r=requests.get(id);if(!r)return;requests.delete(id);clearTimeout(r.timer);error?r.reject(new Error(error)):r.resolve(value);};
async function previewRequest(method,args){if(method==='memory-info')return {preview:true};if(method==='preferences-set')return args;if(method==='epg')return {channels:{}};if(method==='update-state')return update;if(method==='update-check')return {...update,status:'current',checkedAt:Date.now()};if(method==='update-auto')return {...update,autoCheck:args.enabled};if(method==='bootstrap'){const [m,c]=await Promise.all([fetch('../movies.json').then(r=>r.json()),fetch('../preview-channels.json').then(r=>r.json())]);const series=await fetch('../series.json').then(r=>r.json());return {movies:m.metas,series:series.metas,channels:c,freeBytes:0,bufferMb:storage.get('bufferMb',96),bufferStorage:storage.get('bufferStorage','ram')};}if(method==='buffer-set'){if(!bufferOptions(args.storage).includes(args.mb))throw new Error('Недопустимый размер буфера');storage.set('bufferMb',args.mb);storage.set('bufferStorage',args.storage);return args;}if(method==='catalog-state')return {kinopoisk:false,tmdb:false};if(method==='catalog'){const all=args.query?movies.concat(seriesItems).filter(m=>normalizeSearch(title(m)+' '+m.name).includes(normalizeSearch(args.query))):args.type==='series'?seriesItems:movies;return {items:all,warnings:['Предпросмотр: поиск по стартовой подборке. Онлайн-каталоги доступны в APK.'],hasMore:false};}if(method==='series-detail')throw new Error('Сезоны загружаются в APK. В браузере доступна стартовая подборка.');if(method==='detail')return movies.find(m=>m.id===args.id)||movie;if(method==='storage')return 0;throw new Error('Эта функция работает в APK на телевизоре.');}
async function bootstrap(){try{const data=await rpc('bootstrap');movies=data.movies;catalog=movies;seriesItems=data.series||[];channels=data.channels;freeBytes=data.freeBytes;bufferStorage=data.bufferStorage==='disk'?'disk':'ram';bufferMb=bufferOptions(bufferStorage).includes(data.bufferMb)?data.bufferMb:(bufferStorage==='disk'?512:96);if(data.update)update=data.update;rpc('catalog-state').then(v=>catalogProviders=v).catch(()=>{});if(data.preferences){preferences=data.preferences;storage.set('preferences',preferences);}status=native?'Каталог фильмов':'Предпросмотр интерфейса';homeFeedReady=true;publishHomeFeed();queueCinemaFeed(true);render();if(native&&data.restorePlayback)start(data.restorePlayback);if(native){Native.homeReady?.();runUpdate('update-check',{automatic:true});refreshGithub();loadGuide();refreshCatalog(true);if(!data.customPlaylist)refreshChannels(true);}}catch(e){status=e.message;render();}}
function setChannels(data){
 const old=channels[channel];for(const c of channels)if(favoriteChannels[c.url]){const replacement=data.find(n=>n.id===c.id);if(replacement)favoriteChannels[replacement.url]=true;}
 storage.set('channels',favoriteChannels);channels=data;epgRequested=0;if(native)loadGuide();channel=Math.max(0,channels.findIndex(c=>c.url===old?.url||c.id===old?.id));
 if(/^channel-\d+$/.test(focusMemory.tv||''))focusMemory.tv='channel-'+channel;
 if(screen==='tv'||screen==='search'&&searchMode==='channels')render();
}
async function refreshChannels(quiet=false){try{setChannels(await rpc('channels'));if(!quiet)toast('Обновлено: '+channels.length+' каналов');}catch(e){if(!quiet)toast(e.message);}}
async function refreshCatalog(quiet=false){try{const data=await rpc('catalog');catalogWarnings=data.warnings||[];catalogHasMore=!!data.hasMore;catalogRemotePage=1;const rows=data.items||data;if(rows.length){movies=rows;catalog=rows;status='Каталог обновлён';if(['home','catalog'].includes(screen))render();}if(!quiet)toast('Каталог обновлён');}catch(e){status='Сохранённый каталог';if(!quiet)toast(e.message);}}
async function openMovie(id,destination='detail'){const found=(screen==='actor'?(actorView?.items||[]):screen==='results'?resultItems.concat(movies):movies.concat(resultItems)).concat(catalog,seriesItems,Object.values(favorites),Object.values(history).map(r=>r.movie)).find(m=>m.id===id);if(!found)return;const selected=screen==='results'?F.searchSelection(found,resultQuery):found;return openMediaDetail(selected,destination);}
async function openMediaDetail(selected,destination='detail'){const id=selected.id;if(selected.type==='series'){openSeries(selected);return;}movieDetailError='';movie=adoptIdentity(selected);delete focusMemory.detail;if(destination==='sources'||destination==='smart'){delete focusMemory.sources;go('sources',true);loadSources(false,destination==='smart');return;}go('detail',true);loadCast(movie);const current=id;try{const m=await rpc('detail',{id,item:selected});if(screen==='detail'&&movie.id===current){movie=adoptIdentity(F.mergeMedia(selected,m));if(!tv.querySelector('.overlay'))render();}}catch(e){if(screen==='detail'&&movie.id===current){movieDetailError=e.message;render();}}}
async function findSources(m,manual=false){
 const target=m.selectedEpisode;let result=null,lookedUp=false,curated=false,notice='';
 if(!manual&&m.id&&!m.searchQuery)try{const saved=await rpc('catalog-sources',{item:compactMovie(m),...(target?{season:target.season,episode:target.episode}:{})});lookedUp=true;if(saved.items?.length){result=saved;curated=true;}}catch(_){}
 if(!result){if(lookedUp)notice=target?'Для этой серии пока нет готовой подборки. Показаны результаты поиска.':'Готовой подборки пока нет. Показаны результаты поиска.';
  result=await rpc(target?'series-torrents':'torrents',{name:title(m),searchHint:m.searchHint||'',aliases:[...new Set([m.originalName,m.name,...(m.aliases||[])].filter(Boolean))],imdbId:m.imdbId||'',id:m.id||'',searchQuery:!!m.searchQuery,sourceYearMin:m.sourceYearMin||0,year:m.type==='series'?'':year(m),...(target?{season:target.season,episode:target.episode}:{})});}
 const items=target?F.episodeSources(result.items,target,preferences):F.rankedSources(result.items,preferences);
 return {...result,items,curated,notice,error:F.sourceSearchError(result,items.length)};
}
async function loadSources(manual=false,auto=false){
 sourceBusy=true;sources=[];sourceError='';sourceWarnings=[];sourceCurated=false;sourceUpdated='';sourceNotice='';const ticket=++sourceTicket;render();const loadingFocus=lastFocus,m=movie;
 try{const result=await findSources(m,manual);if(ticket!==sourceTicket)return;sources=result.items;sourceWarnings=result.warnings||[];sourceError=result.error;sourceCurated=result.curated;sourceUpdated=result.updatedAt||'';sourceNotice=result.notice;
  if(auto&&native&&cinemaOptions.smart&&screen==='sources'&&movie===m&&lastFocus===loadingFocus&&!tv.querySelector('.overlay')){
   const best=pickSource(sources,m);
   if(best){const i=sources.findIndex(s=>s.magnet===best.magnet);if(i>=0)action('torrent:'+i);}
  }
 }catch(e){if(ticket===sourceTicket)sourceError=e.message;}finally{if(ticket===sourceTicket){sourceBusy=false;if(screen==='sources'){if(lastFocus===loadingFocus)delete focusMemory.sources;render();}}}
}
function submitSearch(){
 if(searchMode==='channels'){showChannels();return;}
 const text=query.trim();if(!text){toast('Введите название фильма, сериала или шоу');return;}
 if(searchMode==='torrents'){directSearch(text);return;}
 searchCatalog(text);
}

function applyChannelSearch(value){channelQuery=String(value||'').trim().slice(0,100);channelFilter='Все';const ids=channelIndices();if(ids.length)channel=ids[0];focusMemory.tv=ids.length?'channel-'+channel:'channel-search';if(screen==='tv')render();else go('tv',true);}
function showChannels(){applyChannelSearch(channelQuery);}
function openChannelSearch(){if(native){Native.inputSearch('search-channel',channelQuery);return;}const e=document.createElement('div');e.className='overlay';e.dataset.returnFocus='channel-search';e.innerHTML=`<section class="sheet channel-search-sheet" role="dialog" aria-modal="true" aria-labelledby="channel-search-title"><h2 id="channel-search-title">Поиск телеканалов</h2><p>Введите название. Найденные каналы появятся здесь же — можно смотреть или добавить в избранное.</p><input id="channel-search-input" class="channel-search-input" aria-label="Название телеканала" maxlength="100" value="${esc(channelQuery)}"><div class="actions">${btn('apply-channel-search','Найти','button primary')}${btn('close-overlay','Отмена','button')}</div></section>`;tv.appendChild(e);e.querySelector('input').focus();}
function openSearch(mode,push=true){if(mode==='channels'){if(screen!=='tv')go('tv',push);openChannelSearch();return;}searchMode=mode;searchKeyboard=false;focusMemory.search='search-query';go('search',push);}
function savePosition(position){persistProgress(position);}
function start(item){resetSegments();if(playing)persistProgress(playState.position);playerSources=screen==='sources'?{items:sources.slice(),curated:sourceCurated,warnings:sourceWarnings.slice(),notice:sourceNotice}:null;if(item.kind==='live'){if(lastLiveUrl&&lastLiveUrl!==item.url)lastChannelUrl=lastLiveUrl;lastLiveUrl=item.url;storage.set('lastLiveUrl',lastLiveUrl);}episodeSeason=undefined;awaitingFile=false;seekPreview=null;sleepState={remaining:0,episode:false};if(!native){toast('Видео воспроизводится в APK на телевизоре');return;}playing={...item,sourceMovie:item.sourceMovie||(screen==='sources'?movie:item.movie)};playerExit='back';playError='';controls=true;playState={loading:true,position:item.position||0};loadingMessage=item.kind==='torrent'?'Подключаемся к раздающим…':'Открываем эфир…';focusMemory.player='pause';go('player',true);Native.play(JSON.stringify(item));monitorPlayback();hydratePlayingSeries();scheduleHide();}
function leavePlayer(destination='back'){rescue=null;cancelNext();playerExit=destination;clearTimeout(hideTimer);tv.querySelector('.overlay')?.remove();awaitingFile=false;seekPreview=null;if(native)Native.command('stop');else restore();}
function restore(){rescue=null;resetSegments();if(!playing)return;const inPlayer=screen==='player';playerSources=null;const item=playing,destination=playerExit;playerExit='back';playing=null;playError='';playState={};if(!inPlayer){render();return;}const prev=stack.pop();if(prev){restoreSnapshot(prev);}else screen='home';if(destination==='series-next'&&pendingSeriesNext){const next=pendingSeriesNext;pendingSeriesNext=null;while(stack.length&&['sources','series-detail'].includes(stack[stack.length-1].screen))stack.pop();movie=next.movie;screen='series-detail';if(next.episode)openCatalogueEpisode(next.episode.season,next.episode.episode);else openSeries(next.movie,false);return;}if(destination==='selection'&&item?.kind==='torrent'){const selected=item.sourceMovie||item.movie||{name:item.title,id:'',searchQuery:true};if(screen!=='sources')stack.push(snapshot());movie=selected;screen='sources';delete focusMemory.sources;loadSources();}else if(destination==='selection'&&item?.kind==='live'){if(screen!=='tv'){stack.push(snapshot());screen='tv';channelQuery='';channelFilter='Все';}const current=channels.findIndex(c=>c.url===item.url);if(current>=0){channel=current;focusMemory.tv='channel-'+channel;}render();}else render();rpc('storage').then(v=>freeBytes=v).catch(()=>{});}
function scheduleHide(){clearTimeout(hideTimer);hideTimer=setTimeout(()=>{if(screen==='player'&&!tv.querySelector('.overlay')&&seekPreview===null&&playState.playing&&!playState.loading&&!playError){controls=false;document.getElementById('player')?.classList.add('player-hidden');syncIntroButton();}},5500);}
function showControls(){updateClocks();controls=true;document.getElementById('player')?.classList.remove('player-hidden');focus(findKey('pause'));syncIntroButton();scheduleHide();}
function back(){if(endSeek(false))return;if(awaitingFile&&tv.querySelector('.episode-sheet')){awaitingFile=false;tv.querySelector('.overlay').remove();leavePlayer();return;}if(tv.querySelector('.overlay')){closeOverlay();return;}if(screen==='player'){if(controls&&!playError){controls=false;document.getElementById('player')?.classList.add('player-hidden');}else leavePlayer();return;}if(screen==='search'&&searchKeyboard){searchKeyboard=false;focusMemory.search='search-keyboard';render();return;}if(screen==='tv'&&channelQuery){channelQuery='';render();focus(findKey('channel-search'));return;}sourceTicket+=1;if(screen==='sources')sourceBusy=false;if(stack.length){restoreSnapshot(stack.pop());render();}else if(screen!=='home'){go('home');}else if(native)Native.exit();else toast('На телевизоре здесь можно закрыть приложение');}
function updateQuery(){render();}
function editQuery(value,position=value.length){const text=value.slice(0,100),cursor=Math.max(0,Math.min(text.length,position));if(searchMode==='channels'){channelQuery=text;channelQueryCursor=cursor;}else{query=text;queryCursor=cursor;}updateQuery();}
function insertQuery(value){const text=searchMode==='channels'?channelQuery:query,cursor=searchMode==='channels'?channelQueryCursor:queryCursor;if(text.length>=100)return;editQuery(text.slice(0,cursor)+value+text.slice(cursor),cursor+value.length);}
function eraseQuery(){const text=searchMode==='channels'?channelQuery:query,cursor=searchMode==='channels'?channelQueryCursor:queryCursor;if(cursor>0){const previous=Array.from(text.slice(0,cursor)).pop();editQuery(text.slice(0,cursor-previous.length)+text.slice(cursor),cursor-previous.length);}}
function moveQueryCursor(step){const key=document.activeElement?.dataset.key,text=searchMode==='channels'?channelQuery:query,cursor=searchMode==='channels'?channelQueryCursor:queryCursor;const letter=step<0?Array.from(text.slice(0,cursor)).pop():Array.from(text.slice(cursor))[0];editQuery(text,cursor+(letter?Math.sign(step)*letter.length:0));focus(findKey(key));}
function closeOverlay(){orderDraft=null;scheduleHide();const e=tv.querySelector('.overlay');if(!e)return;const key=e.dataset.returnFocus,castReady=e.dataset.castReady;e.remove();if(castReady)render();syncVideoMode();focus(findKey(key)||findKey(lastContent[screen]));}
function playTrailer(id){if(!/^[A-Za-z0-9_-]{11}$/.test(id))return;if(native)Native.trailer(id);else toast('На телевизоре этот трейлер откроется в YouTube');}
function showTrailers(){const clips=trailers(movie);if(!clips.length){toast('Для этого фильма пока нет трейлера');return;}if(clips.length===1){playTrailer(clips[0]);return;}const e=document.createElement('div');e.className='overlay';e.dataset.returnFocus='detail-trailer';e.innerHTML=`<section class="sheet trailer-sheet" role="dialog" aria-modal="true" aria-labelledby="trailer-title"><div class="eyebrow">${esc(title(movie))}</div><h2 id="trailer-title">Трейлеры</h2><p>Откроются в YouTube. Чтобы вернуться к фильму, нажмите «Назад» на пульте.</p><div class="trailer-list scroll">${clips.map((id,i)=>btn('trailer:'+id,icon('play')+'Трейлер '+(i+1)+'<span>YouTube</span>','button trailer-row')).join('')}</div>${btn('close-overlay','К фильму','button','trailer-close')}</section>`;tv.appendChild(e);focus(e.querySelector('button'));}
function bufferOptions(mode){return mode==='disk'?[256,512,1024,2048]:[64,96,128,256,512];}
function bufferSize(mb){return mb>=1024?(mb/1024)+' ГБ':mb+' МБ';}
function bufferStorageLabel(mode=bufferStorage){return mode==='disk'?'внутренняя память':'оперативная память';}
function showBufferSettings(mode=bufferStorage){
 tv.querySelector('.buffer-sheet')?.closest('.overlay').remove();
 const disk=mode==='disk',e=document.createElement('div');e.className='overlay';e.dataset.returnFocus='buffer-settings';
 e.innerHTML=`<section class="sheet buffer-sheet scroll" role="dialog" aria-modal="true" aria-labelledby="buffer-title"><h2 id="buffer-title">Буфер видео</h2><div class="chips buffer-modes">${['ram','disk'].map(m=>btn('buffer-mode:'+m,bufferStorageLabel(m),'chip '+(mode===m?'selected':''),undefined,`aria-pressed="${mode===m}"`)).join('')}</div><p>${disk?'Больше запаса видео при нестабильной загрузке. Фрагменты пишутся в память телевизора и удаляются по мере просмотра.':'Видео хранится в оперативной памяти. Если приложение закрывается, выберите 64 или 96 МБ.'}</p><div class="buffer-options">${bufferOptions(mode).map(mb=>btn('buffer-set:'+mode+':'+mb,icon(bufferStorage===mode&&bufferMb===mb?'check':'plus')+bufferSize(mb)+' <small>'+(disk?(mb===512?'Для начала':mb===2048?'Нужно больше свободного места':'Больше запаса видео'):(mb<=96?'Меньше расход памяти':'Нужен запас оперативной памяти'))+'</small>','button',undefined,`aria-pressed="${bufferStorage===mode&&bufferMb===mb}"`)).join('')}</div><p class="small-label">${disk?'При запуске оставляем не менее 1 ГБ свободного места. Если места мало, уменьшаем буфер или используем оперативную память. Кэш очищается при выходе из просмотра.':'При запуске размер может уменьшиться, чтобы оставить память плееру и Android.'} Выберите размер — настройка сохранится для следующего видео.</p>${btn('close-overlay','Назад','button')}</section>`;
 tv.appendChild(e);focus(e.querySelector('.buffer-options [aria-pressed="true"]')||e.querySelector('.buffer-modes .selected'));
}
async function showMemoryInfo(){modal('Память и сбои',`<div id="memory-content"><p>Получаем сведения Android…</p></div>${btn('close-overlay','Назад','button')}`,'memory-info','tools-sheet scroll');const host=document.getElementById('memory-content');try{const data=await rpc('memory-info');if(!host.isConnected)return;const amount=n=>Number.isFinite(n)?Math.round(n)+' МБ':'Нет данных';host.innerHTML=data.preview?'<p>Сведения о памяти и завершении приложения доступны в APK на телевизоре.</p>':`<dl class="diagnostic-grid"><dt>Оперативная память ТВ</dt><dd>${amount(data.totalMb)}</dd><dt>Доступно Android сейчас</dt><dd>${amount(data.availableMb)}</dd><dt>Буфер плеера · цель</dt><dd>${amount(data.playerTargetMb)}</dd></dl><p>${data.lowMemory?'Android сообщает о нехватке оперативной памяти.':'Доступная память меняется во время работы телевизора.'}</p><h3>Последнее завершение</h3><p>${data.exitTime?esc(new Date(data.exitTime).toLocaleString('ru-RU'))+'<br>'+esc(data.exitReason):'Android не предоставил причину. Нехватка памяти не подтверждена.'}</p><p class="small-label">Торрент-буфер, декодер и интерфейс используют память отдельно. Эти сведения остаются на телевизоре и никуда не отправляются.</p>`;}catch(e){if(host.isConnected)host.innerHTML='<p>'+esc(e.message)+'</p>';}}
async function setBuffer(mb,mode){if(bufferSaving||!bufferOptions(mode).includes(mb))return;bufferSaving=true;try{const result=await rpc('buffer-set',{mb,storage:mode});bufferMb=typeof result==='number'?result:result.mb;bufferStorage=typeof result==='number'?mode:result.storage;if(tv.querySelector('.buffer-sheet')){closeOverlay();render();focus(findKey('buffer-settings'));}toast('Сохранено: '+bufferSize(bufferMb)+' · '+bufferStorageLabel()+'. Для следующего видео.');}catch(e){toast(e.message);}finally{bufferSaving=false;}}
function updateNotice(){return screen!=='player'&&screen!=='updates'&&update.version?`<div id="update-notice">${btn('updates','Доступно обновление · '+esc(update.version),'button small')}</div>`:'';}
function updateScreen(){
 const busy=['checking','downloading'].includes(update.status),ready=update.status==='ready';
 const labels={idle:'Проверка обновлений',checking:'Ищем новую версию…',current:'Установлена последняя версия',available:'Доступно обновление '+(update.version||''),downloading:'Загружаем обновление…',ready:'Обновление готово к установке',error:'Не удалось проверить обновления'};
 const percent=update.bytes?Math.min(100,Math.floor((update.received||0)/update.bytes*100)):0;
 return `${libraryHeader()}<section class="main update-page"><div class="eyebrow">Смотрим · ${esc(update.installedVersion)}</div><h1 class="page-title">Обновления</h1><div class="update-card"><h2>${esc(labels[update.status]||labels.idle)}</h2><p class="update-error" role="status">${esc(update.error||'')}</p>${update.status==='downloading'?`<div class="update-track" role="progressbar" aria-label="Загрузка обновления" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><span style="width:${percent}%"></span></div><p id="update-progress">${percent}% · ${Math.ceil((update.received||0)/1048576)} из ${Math.ceil(update.bytes/1048576)} МБ</p>`:''}<div class="actions">${update.version&&!busy?btn(ready?'update-install':'update-download',ready?'Установить обновление':'Скачать и обновить · '+Math.ceil(update.bytes/1048576)+' МБ','button primary',undefined,'data-initial'):''}${btn('update-check',busy?'Подождите…':'Проверить сейчас','button',undefined,busy?'disabled':'')}${btn('update-back','Назад','button')}</div><p class="subtext">${update.status==='ready'?'Если установка отменена, нажмите «Установить обновление» ещё раз. ':''}Если Google TV попросит разрешение, разрешите установку для «Смотрим». Подтвердите обновление в системном окне. История и избранное сохранятся, установочный файл удалится автоматически.</p></div>${btn('update-auto',icon(update.autoCheck?'check':'plus')+'Проверять при запуске <small>'+(update.autoCheck?'Включено · не чаще раза в сутки':'Выключено')+'</small>','button update-auto',undefined,`aria-pressed="${update.autoCheck}"`)}${update.notes?`<button class="update-notes scroll" data-action="update-notes" data-key="update-notes" aria-label="Что нового. Стрелки вверх и вниз прокручивают текст"><h3>Что нового в ${esc(update.version)}</h3><p>${esc(update.notes)}</p></button>`:`<p class="update-source">Источник: github.com/${esc(update.repository)}<br>${update.checkedAt?'Последняя проверка: '+esc(new Date(update.checkedAt).toLocaleString('ru')):'Приложение сообщит, когда появится новая версия.'}</p>`}</section>${hints([['OK','выбрать'],['Назад','вернуться']])}`;
}
function applyUpdate(data){
 if(!data)return;
 const previous=update;update=data;
 if(screen==='updates'){
  if(previous.status===data.status&&data.status==='downloading'){
   const percent=data.bytes?Math.min(100,Math.floor((data.received||0)/data.bytes*100)):0;
   const track=tv.querySelector('.update-track');if(track){track.setAttribute('aria-valuenow',percent);track.firstElementChild.style.width=percent+'%';}
   const label=document.getElementById('update-progress');if(label)label.textContent=percent+'% · '+Math.ceil((data.received||0)/1048576)+' из '+Math.ceil(data.bytes/1048576)+' МБ';
  }else render();
 }else if(previous.version!==data.version){
  tv.querySelector('#update-notice')?.remove();if(updateNotice())tv.insertAdjacentHTML('beforeend',updateNotice());
 }
}
async function runUpdate(method,args={}){try{applyUpdate(await rpc(method,args));}catch(e){toast(e.message);}}
function confirmClearHistory(){
 if(!Object.keys(history).length){toast('История просмотра уже пуста');return;}
 const e=document.createElement('div');e.className='overlay';e.dataset.returnFocus='clear-history';
 e.innerHTML=`<section class="sheet" role="dialog" aria-modal="true" aria-labelledby="clear-history-title"><h2 id="clear-history-title">Очистить историю просмотра?</h2><p>Фильмы исчезнут из «Продолжить просмотр». Сохранённые позиции будут удалены. Избранное останется.</p>${btn('close-overlay','Отмена','button primary')}${btn('confirm-clear-history','Очистить историю','button')}</section>`;
 tv.appendChild(e);focus(e.querySelector('button'));
}
function about(){const e=document.createElement('div');e.className='overlay';e.dataset.returnFocus='about';e.innerHTML=`<section class="sheet"><h2>Смотрим · 0.8.3</h2><p class="tmdb-credit"><img src="tmdb.svg" alt="TMDB" width="110"> This product uses the TMDB API but is not endorsed or certified by TMDB.</p><p>Актёры и фильмография: Wikidata (CC0). Портреты: Wikimedia Commons. Каталоги: Cinemeta, TMDB и Kinopoisk API Unofficial (по личному ключу). Поиск раздач: JacRed, Rutor и APIBay. Телеканалы: список Смотрим на GitHub, источники iptv-org и вещателей.</p><p>В приложении нет рекламного SDK. В эфире каналов может быть реклама. Ссылки и раздачи принадлежат внешним источникам; доступность меняется.</p><p>Видео: Android Media3. Торренты: встроенный TorrServer MatriX.147. При просмотре торрент-клиент обменивается фрагментами с другими участниками. Полные уведомления о лицензиях входят в исходники.</p>${btn('close-overlay','Понятно','button primary')}</section>`;tv.appendChild(e);focus(e.querySelector('button'));}
async function action(a){const split=a.indexOf(':'),kind=split<0?a:a.slice(0,split),v=split<0?'':a.slice(split+1);
 if(kind==='film-info'){showFilmInfo();return;}
 if(cinemaAction(kind,v))return;
 if(kind==='advance-episode'||kind==='next-episode'){nextAction();return;}
 if(kind==='toggle-autoplay'){
  storage.set('autoplaySeries',autoplayEnabled()?'no':'yes');
  if(autoplayEnabled())clearNextUp();else cancelNext();
  playerTools();focus(findKey('toggle-autoplay'));return;
 }
 if(kind==='save-opening'){rememberOpening(+v);return;}
 if(kind==='mark-credits'){markCredits();return;}
 if(kind==='clear-opening'){
  if(segmentState){delete openings[segmentState.season];storage.set('seasonOpenings',openings);}
  closeOverlay();toast('Метка заставки удалена');return;
 }
 if(kind==='spot-live'){
  const quick=F.orderedChannels(channels,channelOrder).slice(0,6);
  modal('Прямой эфир',`<div class="tool-list scroll">${quick.map(c=>btn('channel:'+channels.indexOf(c),esc(c.name))).join('')}${btn('nav:tv','Все телеканалы')}</div>`);return;
 }
 if(kind==='cover-shift'){moveCover(Number(v));return;}
 if(kind==='catalog-all'){catalogOrigin='all';genre='Все';page=0;render();return;}
 if(kind==='spot-save'||kind==='gallery-remove'){
  const m=kind==='spot-save'?spotlight().item:selectedFavorites()[page];if(!m?.id)return;
  const remove=!!favorites[m.id];
  if(remove)delete favorites[m.id];else favorites[m.id]=compactMovie(m);
  storage.set('favorites',favorites);
  if(screen==='saved')focusMemory.saved='gallery-main';
  render();toast(remove?'Убрано из избранного':'Добавлено в избранное');return;
 }
 if(peopleAction(kind,v)||catalogAction(kind,v)||seriesAction(kind,v)||featureAction(kind,v))return;
 if(kind==='nav'){page=0;genre='Все';if(v==='search')openSearch('all',false);else{focusMemory[v]=lastContent[v];go(v);}}
 else if(kind==='open-search')openSearch(v);
 else if(kind==='search-filter')searchFilter();
 else if(kind==='search-keyboard'){searchKeyboard=!searchKeyboard;render();focus(searchKeyboard?tv.querySelector('.keyboard button'):findKey('search-keyboard'));}
 else if(kind==='search-mode'){closeOverlay();if(v==='channels')openSearch('channels');else{searchMode=v;searchKeyboard=false;focusMemory.search='search-filter';render();}}
 else if(kind==='apply-channel-search'){const value=document.getElementById('channel-search-input')?.value||'';closeOverlay();applyChannelSearch(value);}
 else if(kind==='clear-channels'){channelQuery='';render();focus(findKey('channel-search'));}
 else if(kind==='show-channels')showChannels();
 else if(kind==='saved-channels'){channelQuery='';channelFilter='Избранные';delete focusMemory.tv;go('tv',true);}
 else if(kind==='movie')openMovie(v);
 else if(kind==='movie-sources')openMovie(v,'sources');
 else if(kind==='genre'){genre=v;page=0;render();focus(findKey(a));}
 else if(kind==='page'&&screen==='saved')moveCover(Number(v),true);
 else if(kind==='page'){page=Math.max(0,page+Number(v));render();const arrow=findKey(a);focus(arrow&&!arrow.disabled?arrow:tv.querySelector('.pager button:not(:disabled)')||tv.querySelector('[data-grid="0"]'));}
 else if(kind==='trailers')showTrailers();
 else if(kind==='trailer')playTrailer(v);
 else if(kind==='favorite'){if(favorites[movie.id])delete favorites[movie.id];else favorites[movie.id]=compactMovie(movie);storage.set('favorites',favorites);render();focus(findKey('detail-save'));}
 else if(kind==='channels-filter'){channelFilter=v;render();focus(findKey(a));}
 else if(kind==='channel-favorite'){const c=channels[channel];if(favoriteChannels[c.url])delete favoriteChannels[c.url];else favoriteChannels[c.url]=true;storage.set('channels',favoriteChannels);render();focus(findKey('channel-save'));}
 else if(kind==='channel'){channel=Number(v);const c=channels[channel];start({kind:'live',url:c.url,title:c.name,channel:c});}
 else if(kind==='sources'){go('sources',true);loadSources();}
 else if(kind==='sources-reload')loadSources(true);
 else if(kind==='torrent'){const s=sources[Number(v)];const selected=movie.searchQuery?{name:s.title,id:'torrent:'+(s.magnet.match(/btih:([a-f0-9]{40})/i)?.[1].toLowerCase()||s.magnet),genres:[]}:movie;const target=movie.selectedEpisode,previous=history[selected.type==='series'?'series:'+F.contentId(selected):F.contentId(selected)],progress=target?seriesProgress[seriesProgressKey(selected,target)]:null;start({kind:'torrent',url:s.magnet,title:title(selected),movie:selected,seriesEpisode:target||null,fileIndex:previous?.url===s.magnet&&(!target||previous.seriesEpisode?.season===target.season&&previous.seriesEpisode?.episode===target.episode)?previous.fileIndex:undefined,position:target?(progress?.completed?0:progress?.position||0):previous?.completed?0:previous?.position||0});}
 else if(kind==='resume')resumeHistory(v);
 else if(kind==='key')insertQuery(v);
 else if(kind==='cursor')moveQueryCursor(Number(v));
 else if(kind==='space')insertQuery(' ');
 else if(kind==='erase')eraseQuery();
 else if(kind==='clear')editQuery('');
 else if(kind==='keyboard'){keyboard=keyboard==='ru'?'en':'ru';render();focus(findKey('keyboard'));}
 else if(kind==='voice-search'){if(native)Native.voiceSearch(v==='channels'?'search-channel':'search');else toast('Голосовой ввод работает в APK через микрофон пульта');}
 else if(kind==='input-search'){if(native)Native.inputSearch(searchMode==='channels'?'search-channel':'search',searchMode==='channels'?channelQuery:query);else{searchKeyboard=true;render();focus(tv.querySelector('.keyboard button'));}}
 else if(kind==='search-submit')submitSearch();
 else if(kind==='edit-source-query'){query=title(movie)||'';queryCursor=query.length;searchMode='torrents';focusMemory.search='search-query';if(stack[stack.length-1]?.screen==='search')back();else go('search',true);}
 else if(kind==='magnet'){if(native)Native.input('magnet');else toast('Magnet-ссылки открываются в APK');}
 else if(kind==='playlist'){if(native)Native.input('playlist');else toast('Плейлисты добавляются в APK');}
 else if(kind==='refresh-channels'){toast('Обновляем список каналов…');refreshChannels();}
 else if(kind==='refresh-catalog')refreshCatalog();
 else if(kind==='clear-history')confirmClearHistory();
 else if(kind==='confirm-clear-history'){history={};fileProgress={};watched={};seriesProgress={};storage.set('seriesProgress',seriesProgress);storage.set('history',history);storage.set('fileProgress',fileProgress);storage.set('watched',watched);closeOverlay();toast('История просмотра очищена');}
 else if(kind==='updates'){go('updates',true);runUpdate('update-state');}
 else if(kind==='update-check')runUpdate('update-check');
 else if(kind==='update-download')runUpdate('update-download');
 else if(kind==='update-auto')runUpdate('update-auto',{enabled:!update.autoCheck});
 else if(kind==='update-install'){if(native)Native.installUpdate();else toast('Установка доступна в APK на телевизоре');}
 else if(kind==='update-back')back();
 else if(kind==='memory-info')showMemoryInfo();
 else if(kind==='buffer-settings')showBufferSettings();
 else if(kind==='buffer-mode'){showBufferSettings(v);focus(tv.querySelector('[data-action="buffer-mode:'+v+'"]'));}
 else if(kind==='buffer-set'){const [mode,mb]=v.split(':');setBuffer(Number(mb),mode);}
 else if(kind==='about')about();
 else if(kind==='close-overlay')closeOverlay();
 else if(kind==='reload')bootstrap();
 else if(kind==='retry-playback'){if(native&&playing){playError='';playState={loading:true};loadingMessage='Повторное подключение…';controls=true;render();Native.play(JSON.stringify(playing));}}
 else if(kind==='player-selection'){if(playing?.kind==='torrent')videoOptions();else leavePlayer('selection');}
 else if(kind==='playback-details')showPlaybackDetails();
 else if(kind==='skip-intro')skipIntro();
 else if(['pause','rewind','forward','audio','subtitles'].includes(kind)){if(native)Native.command(kind==='rewind'?'back':kind);scheduleHide();}
}
function headerMove(cur,key){
 const header=cur.closest('.glass-header');
 if(!header)return false;
 const tabs=Array.from(header.querySelectorAll('button')),i=tabs.indexOf(cur);
 if(key==='ArrowDown'){
  const remembered=findKey(lastContent[screen]);
  const target=remembered&&!remembered.disabled?remembered:tv.querySelector('[data-initial]:not(:disabled)')||tv.querySelector('.main button:not(:disabled),.source-panel button:not(:disabled)');
  if(target)focus(target);
 }else if(key==='ArrowLeft'||key==='ArrowRight'){
  const next=tabs[i+(key==='ArrowRight'?1:-1)];if(next)focus(next);
 }
 return true;
}
function libraryMove(cur,key){
 const left=key==='ArrowLeft',right=key==='ArrowRight',up=key==='ArrowUp',down=key==='ArrowDown';
 const id=cur?.dataset?.key;
 if(headerMove(cur,key))return true;
 if(screen==='detail'&&up&&cur.closest('.title-actions')&&findKey('catalog-settings')){focus(findKey('catalog-settings'));return true;}
 if(up&&(cur.closest('.section-heading')||screen==='detail'&&cur.closest('.title-actions,.catalog-language-notice')||screen==='history'&&cur.dataset.historyIndex!==undefined&&+cur.dataset.historyIndex<4)){
  focus(findKey('nav-'+currentSection()));return true;
 }
 if(cur.dataset.historyIndex!==undefined){
  const index=Number(cur.dataset.historyIndex),cards=tv.querySelectorAll('[data-history-index]');
  const next=index+(up?-4:down?4:left?-1:1);
  if(down&&next>=cards.length&&Math.floor(index/4)<Math.floor((cards.length-1)/4))focus(cards[cards.length-1]);
  else if(cards[next])focus(cards[next]);
  return true;
 }
 if(screen==='tv'&&cur.closest('.tv-preview')){
  if(left&&id==='channel-watch'){focus(findKey('channel-'+channel));return true;}
  if(up){focus(findKey('channel-order'));return true;}
 }
 if(screen==='tv'&&cur.closest('.page-bar')&&up){
  focus(findKey('channel-search'));return true;
 }
 if(screen==='tv'&&cur.closest('.page-bar')&&down){
  focus(findKey('channel-'+channel)||findKey('empty-channels'));return true;
 }
 if(screen==='series-detail'&&cur.closest('.series-summary-actions')){
  if(up&&Array.from(cur.parentNode.children).indexOf(cur)<2){focus(findKey('nav-'+currentSection()));return true;}
 }
 if(screen==='series-detail'&&cur.closest('.series-cast')&&down){focus(findKey('catalog-season:'+seriesSeason()));return true;}
 if(screen==='saved'){
  if(id==='gallery-main'){
   if(left||right)moveCover(right?1:-1);
   else if(down)focus(findKey('gallery-watch'));
   else if(up)focus(tv.querySelector('.genre-chips .selected')||findKey('nav-saved'));
   return true;
  }
  if(cur.closest('.gallery-info')&&up){focus(findKey('gallery-main'));return true;}
  if(cur.closest('.page-bar')&&down&&findKey('gallery-main')){focus(findKey('gallery-main'));return true;}
 }
 if(screen==='home'){
  if(cur.closest('.spot-actions')){
   if(up){focus(findKey('nav-home'));return true;}
   if(down){focus(tv.querySelector('.recent-card')||findKey('history'));return true;}
  }
  if(cur.closest('.shelf-heading')&&down){focus(tv.querySelector('.recent-card')||findKey('home-watch'));return true;}
  if(cur.closest('.shelf-heading')&&up){focus(findKey('home-watch'));return true;}
  if(cur.closest('.recent-strip')&&(left||right)){
   const sibling=right?cur.nextElementSibling:cur.previousElementSibling;
   if(sibling)focus(sibling);else focus(findKey(right?'history':'shelf-options'));return true;
  }
  if(cur.closest('.recent-strip')&&up){if(shelfIndex>0)changeShelf(-1);else focus(findKey('home-watch'));return true;}
  if(cur.closest('.recent-strip')&&down&&shelfIndex+1<rows.length){changeShelf(1);return true;}
  if(cur.closest('.recent-strip')&&down){focus(findKey('mini-expand')||findKey('shelf-options'));return true;}
 }
 if(cur.closest('.library-grid')&&left&&(cur.dataset.grid==='0'||cur.dataset.grid==='3')){
  focus(findKey('nav-'+screen));return true;
 }
 return false;
}
// Buttons in single rows and vertical lists follow DOM order. At the ends,
// fall through to the normal spatial navigation to reach neighbouring groups.
function moveToSibling(cur,key){
 const horizontal=key==='ArrowLeft'||key==='ArrowRight';
 const group=cur.parentElement;
 if(!group||!group.matches(horizontal?'.title-actions,.cast-inline,.station-actions,.spot-actions':
  '.tool-list,.trailer-list,.cast-list,.episode-list,.settings-list,.guide-list,.source-list'))return false;
 const sibling=key==='ArrowLeft'||key==='ArrowUp'?'previousElementSibling':'nextElementSibling';
 let next=cur[sibling];
 while(next?.matches('button:disabled,button[hidden]'))next=next[sibling];
 if(!next?.matches('button')||!next.offsetWidth)return false;
 focus(next);
 return true;
}
function move(key){if(['player','search','detail','series-detail'].includes(screen)&&!tv.querySelector('.overlay')){const target=document.activeElement?.getAttribute('data-nav-'+key.replace('Arrow','').toLowerCase());if(target){focus(findKey(target));return;}}if(['update-notes','error-details-text','film-notes','guide-programs'].includes(document.activeElement?.dataset.key)&&['ArrowUp','ArrowDown'].includes(key)){const notes=document.activeElement,down=key==='ArrowDown';if(down&&notes.scrollTop<notes.scrollHeight-notes.clientHeight-2||!down&&notes.scrollTop>0){notes.scrollTop+=down?100:-100;return;}}if(screen==='search'&&!tv.querySelector('.overlay')&&document.activeElement?.dataset.key==='search-query'){
 const text=searchMode==='channels'?channelQuery:query,cursor=searchMode==='channels'?channelQueryCursor:queryCursor;
 if(key==='ArrowDown'){focus(tv.querySelector('.keyboard button')||findKey('search-submit'));return;}
 if(key==='ArrowLeft'){if(cursor>0)moveQueryCursor(-1);else focus(findKey('nav-search'));return;}
 if(key==='ArrowRight'){if(cursor<text.length)moveQueryCursor(1);else focus(findKey('clear'));return;}
 }
 const scope=tv.querySelector('.overlay')||tv;const cur=document.activeElement;
 if(scope===tv&&screen!=='player'&&libraryMove(cur,key))return;
 if(scope.contains(cur)&&moveToSibling(cur,key))return;
 const genreRow=cur.closest?.('.genre-chips');if(genreRow&&['ArrowLeft','ArrowRight'].includes(key)){const chips=Array.from(genreRow.querySelectorAll('button')),i=chips.indexOf(cur),next=i+(key==='ArrowRight'?1:-1);focus(chips[next]||(next<0?findKey('nav-'+screen):tv.querySelector('.pager button:not(:disabled)'))||cur);return;}
 if(cur.dataset?.channel!==undefined){const ids=Array.from(tv.querySelectorAll('[data-channel]')),i=ids.indexOf(cur);if(key==='ArrowDown'){focus(ids[Math.min(ids.length-1,i+1)]);return;}if(key==='ArrowUp'){focus(i?ids[i-1]:findKey('channels-filter:'+channelFilter));return;}if(key==='ArrowRight'){focus(findKey('channel-watch'));return;}if(key==='ArrowLeft'){focus(findKey('nav-tv'));return;}}
 if(!cur.closest('.overlay')&&cur.dataset?.source!==undefined){const ids=Array.from(tv.querySelectorAll('[data-source]')),i=ids.indexOf(cur);if(key==='ArrowDown'){focus(ids[Math.min(ids.length-1,i+1)]);return;}if(key==='ArrowUp'){focus(i?ids[i-1]:findKey('sources-reload'));return;}if(key==='ArrowLeft'){focus(findKey('nav-catalog'));return;}}
 if(cur.dataset?.key==='search-voice'&&key==='ArrowLeft'){focus(findKey('clear'));return;}
 if(cur.dataset?.key==='channel-watch'&&key==='ArrowLeft'){focus(findKey('channel-'+channel));return;}
 // Read geometry once per candidate on wrapped rows and irregular grids.
 const horizontal=key==='ArrowLeft'||key==='ArrowRight';
 const origin=cur.getBoundingClientRect(),cx=origin.left+origin.width/2,cy=origin.top+origin.height/2;
 let first=null,best=null,score=Infinity,found=false;
 const stripBounds=new Map();
 for(const el of scope.querySelectorAll('button:not(:disabled),.film-notes,.guide-programs[tabindex]')){
  if(el.hasAttribute('data-offset')||el.closest('.player-hidden'))continue;
  const r=el===cur?origin:el.getBoundingClientRect();
  if(!r.width||!r.height)continue;
  const strip=el.closest('.genre-chips');
  if(strip){
   if(!stripBounds.has(strip))stripBounds.set(strip,strip.getBoundingClientRect());
   const bounds=stripBounds.get(strip);
   if(r.left<bounds.left-1||r.right>bounds.right+1)continue;
  }
  if(!first)first=el;
  if(el===cur){found=true;continue;}
  const dx=r.left+r.width/2-cx,dy=r.top+r.height/2-cy;
  const main=key==='ArrowRight'?dx:key==='ArrowLeft'?-dx:key==='ArrowDown'?dy:-dy;
  if(main<4)continue;
  const cross=horizontal?Math.abs(dy):Math.abs(dx);
  const aligned=horizontal?r.top<origin.bottom&&r.bottom>origin.top:r.left<origin.right&&r.right>origin.left;
  const value=main+cross*(aligned?1.8:5)+(aligned?0:300);
  if(value<score){score=value;best=el;}
 }
 if(!found){focus(first);return;}
 focus(best?.closest('.glass-header')?findKey('nav-'+currentSection()):best);
}
window.tvKey=(key,repeats=0)=>{if(key!=='Enter')cancelHeldOk();if(key==='Enter'&&repeats>0)return;if(seriesNavigation(key)||orderKey(key))return;
 if(seekPreview!==null){if(key==='Enter'){endSeek(true);return;}if(key==='Escape'||key==='Backspace'){endSeek(false);return;}if(key==='ArrowLeft'||key==='ArrowRight'){previewSeek(key==='ArrowLeft'?-1:1,repeats);return;}return;}
 if(screen==='player'&&playing?.kind==='live'&&!tv.querySelector('.overlay')){if(key==='ChannelUp'||key==='ChannelDown'){stepChannel(key==='ChannelUp'?1:-1);return;}if(key==='LastChannel'){switchChannel(channels.find(c=>c.url===lastChannelUrl));return;}}
 if(screen==='player'&&document.getElementById('up-next')&&!tv.querySelector('.overlay')){
  if(key==='Escape'||key==='Backspace'){cancelNext();return;}
  if(key==='Enter'&&(!controls||document.activeElement?.id==='up-next')){nextAction();return;}
  if(controls&&key==='ArrowUp'&&document.activeElement?.dataset.key==='forward'){focus(findKey('advance-episode'));return;}
 }
 if(key==='Escape'||key==='Backspace'){if(screen==='player'&&!controls&&document.getElementById('skip-intro')){segmentState.dismissed=true;syncIntroButton();return;}back();return;}
 if(screen==='player'&&!playError&&!tv.querySelector('.overlay')){if(!controls){if(key==='Enter'&&document.getElementById('skip-intro')){skipIntro();return;}if(key==='ArrowLeft'||key==='ArrowRight'){previewSeek(key==='ArrowLeft'?-1:1,repeats);return;}showControls();return;}if(document.activeElement?.dataset.key==='timeline'&&['ArrowLeft','ArrowRight'].includes(key)){previewSeek(key==='ArrowLeft'?-1:1,repeats);scheduleHide();return;}scheduleHide();}
 if(key==='Enter'){const el=document.activeElement;if(el?.dataset.action)action(el.dataset.action);return;}if(key.startsWith('Arrow'))move(key);
};
tv.addEventListener('error',e=>{const img=e.target;if(img.tagName!=='IMG')return;if(img.classList.contains('film-art')){if(img.dataset.fallback){img.src=img.dataset.fallback;delete img.dataset.fallback;}else img.remove();return;}if(img.classList.contains('actor-photo')||img.classList.contains('cast-head')){img.remove();return;}if(img.classList.contains('channel-big-logo')||img.closest('.guide-name')){const fallback=document.createElement('span');fallback.className=img.classList.contains('channel-big-logo')?'channel-initial':'channel-logo';fallback.textContent=img.classList.contains('channel-big-logo')?(channels[channel]?.name||'ТВ').charAt(0):(img.closest('.guide-name').textContent.trim()||'ТВ').charAt(0);img.replaceWith(fallback);}},true);
tv.addEventListener('click',e=>{const b=e.target.closest('button[data-action]');if(b){focus(b);action(b.dataset.action);}});
document.addEventListener('keydown',e=>{if(e.target.id==='channel-search-input'){if(e.key==='Enter'){e.preventDefault();action('apply-channel-search');}else if(e.key==='Escape'){e.preventDefault();closeOverlay();}return;}if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','Escape','Backspace'].includes(e.key)){e.preventDefault();if(e.key==='Enter'){if(!e.repeat)window.tvOk(true);}else window.tvKey(e.key,e.repeat?1:0);}});
let heldOk=null;
function cancelHeldOk(){if(heldOk)clearTimeout(heldOk.timer);heldOk=null;}
function heldOkCurrent(hold){return screen==='home'&&document.activeElement?.dataset.action==='resume:'+hold.key&&!!history[hold.key]&&!tv.querySelector('.overlay');}
window.cancelHeldOk=cancelHeldOk;
window.tvOk=(down,canceled=false)=>{
 if(down){
  if(heldOk)return;
  const button=document.activeElement,key=button?.dataset.action;
  if(screen!=='home'||tv.querySelector('.overlay')||!key?.startsWith('resume:')){window.tvKey('Enter');return;}
  const hold={key:key.slice(7),opened:false};heldOk=hold;
  hold.timer=setTimeout(()=>{if(heldOk===hold&&heldOkCurrent(hold)){hold.opened=true;historyMenu(hold.key);}},650);
 }else{
  const hold=heldOk;cancelHeldOk();
  if(hold&&!hold.opened&&!canceled&&heldOkCurrent(hold))action('resume:'+hold.key);
 }
};
window.addEventListener('blur',cancelHeldOk);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelHeldOk();});
document.addEventListener('keyup',e=>{if(e.key==='Enter'){e.preventDefault();window.tvOk(false);}});
window.nativeEvent=(type,data)=>{
 if(type==='home-open'){openFromHome(data);return;}
 if(type==='expand-player'){expandMiniPlayer();return;}
 if(type==='foreground'){if(screen==='player'&&!playError&&!tv.querySelector('.overlay'))showControls();return;}
 if(type==='update'){applyUpdate(data);return;}
 if(type==='loading'){loadingMessage=data;const label=document.querySelector('#buffer-status .loading-label');if(label)label.textContent=data;return;}
 if(type==='selectedFile'){if(playing){awaitingFile=false;playing.fileIndex=data;const f=playing.seriesEpisode||currentFile();playing.baseTitle=playing.baseTitle||playing.title;playing.title=playing.baseTitle+(f?.episode!=null?' · Сезон '+f.season+' · Серия '+f.episode:'');savePosition(playState.position||playing.position||0);if(screen==='player')render();loadSegments();}return;}
 if(type==='files'){receiveFileList(data);syncNextShortcut();return;}
 if(type==='choose-files'){if(playing){receiveFileList(data);if(!chooseCatalogueFile(data))episodesDialog(true);}return;}
 if(type==='catalog-state'){catalogProviders=data;closeOverlay();catalogSettings();refreshCatalog(true);return;}
 if(type==='preferences'){preferences=data;storage.set('preferences',preferences);return;}
 if(type==='epg-source'){loadGuide(true);toast('Источник сохранён. Загружаем программу…');return;}
 if(type==='sleep'){sleepState=data;if(data.episode)cancelNext();return;}
 if(type==='toast'){toast(data);return;}
 if(type==='voice-input'){if(data.kind==='search-channel')applyChannelSearch(data.value);else{if(!['all','movies','series','show','torrents'].includes(searchMode))searchMode='all';query=String(data.value||'').slice(0,100);queryCursor=query.length;searchKeyboard=false;focusMemory.search='search-submit';if(screen==='search')render();else go('search',true);toast(searchMode==='series'?'Проверьте название и нажмите «Найти»':'Проверьте название и нажмите «Найти»');}return;}
 if(type==='channels'){channels=data;scheduleHomeFeed();epgRequested=0;if(native)loadGuide();channel=0;channelFilter='Все';channelQuery='';go('tv');toast('Плейлист сохранён');return;}
 if(type==='input'){if(data.kind==='search-channel'){applyChannelSearch(data.value);}else if(data.kind==='search'){if(!['all','movies','series','show','torrents'].includes(searchMode))searchMode='all';editQuery(data.value);submitSearch();}else if(data.kind==='magnet'&&data.value){const m=screen==='sources'?movie:{name:'Видео по magnet-ссылке',id:''};start({kind:'torrent',url:data.value,title:m.name,movie:m});}return;}
 if(type==='cinema-ready'){if(data.signature===feedPlan){feed=data.value;storage.set('cinemaFeed',feed);if(screen==='home'&&!tv.querySelector('.overlay')&&!document.activeElement?.closest('.recent-strip'))render();}return;}
 if(type==='thumbnail'){showThumbnail(data);return;}
 if(type==='error'){cancelNext();playError=data;controls=true;render();if(rescue)recover(rescue);return;}
 if(type==='stopped'){restore();return;}
 if(type==='position'){if(playing&&Number.isFinite(data)){playState.position=data;completeAtCredits();savePosition(data);}return;}
 if(type==='finished'){playbackFinished(data);return;}
 if(type==='playback'&&playing){
  const wasLoading=playState.loading;playState=data;completeAtCredits();syncIntroButton();sleepState={remaining:data.sleepRemaining||0,episode:!!data.sleepEpisode};
  watchPlayback(data);
  if(data.duration>0&&(data.position>=data.duration*.85||canCountDown()))checkNext();
  const diagnostics=document.getElementById('diagnostic-content');if(diagnostics)diagnostics.innerHTML=diagnosticContent();if(data.position>0&&Date.now()-lastSaved>5000){savePosition(data.position);lastSaved=Date.now();}if(wasLoading&&!data.loading){loadingMessage='Буферизация…';scheduleHide();}
  const put=(id,text)=>{const el=document.getElementById(id);if(el)el.textContent=text;};
  put('elapsed',playing.kind==='live'?'В эфире':time(data.position));put('duration',playing.kind==='live'?'':time(data.duration));put('transfer',playing.kind==='torrent'?transferText(data):'Подключаемся к источнику');put('player-description',playerInfo(data));
  const buffer=document.getElementById('buffer-status');if(buffer){buffer.hidden=!data.loading;const label=buffer.querySelector('.loading-label');if(label)label.textContent=playing.kind==='live'?loadingMessage||'Эфир загружается…':F.bufferingLabel(data,loadingMessage);}
  const pause=findKey('pause');if(pause){pause.innerHTML=icon((data.playWhenReady??data.playing)?'pause':'play');pause.setAttribute('aria-label',(data.playWhenReady??data.playing)?'Пауза':'Продолжить просмотр');}
  [['play-bar',seekPreview??data.position],['buffer-bar',data.buffered]].forEach(([id,n])=>{const el=document.getElementById(id);if(el)el.style.width=(data.duration?Math.max(0,Math.min(100,(n||0)/data.duration*100)):0)+'%';});
 }
};
// Cast and filmography are loaded separately so a slow metadata source never blocks watching.
const castDetails=new Map(),castPending=new Set(),castFailures=new Map();
let actorView=null;
function restoreSnapshot(previous){({screen,movie,channel,page,genre,channelFilter,actorView}=previous);if(previous.focusKey)focusMemory[screen]=previous.focusKey;}
function castPeople(m){return F.castOrder(castDetails.get(m.id)?.people||[],Array.isArray(m.cast)?m.cast:[]);}
function castDown(m){const first=castPeople(m)[0];return first?' data-nav-down="actor:'+esc(first.id)+'"':'';}
function castBlock(m,compact=false){
 const people=castPeople(m),pending=castPending.has(m.id),error=castFailures.get(m.id),loaded=castDetails.has(m.id);
 const links=people.slice(0,3).map(p=>btn('actor:'+p.id,(safeImage(p.photo)?'<img alt="" class="cast-head" src="'+esc(safeImage(p.photo))+'">':'')+esc(p.name),'button cast-person',undefined,'aria-label="Фильмография: '+esc(p.name)+'" data-nav-up="'+(compact?'detail-save':'detail-watch')+'"')).join('');
 const fallback=(Array.isArray(m.cast)?m.cast:[]).slice(0,3).join(', ');
 return `<div class="${compact?'series-cast':'info-block cast-block'}"><small>В ролях</small><div class="cast-inline">${links}${people.length>3?btn('cast-all','Все · '+people.length,'button cast-person cast-more'):''}${!people.length?`<span class="cast-status">${esc(pending?'Загружаем актёров…':error?'Не удалось загрузить актёров':fallback||'Сведения об актёрах пока не найдены')}</span>${error?btn('cast-retry','Повторить','button cast-person'):''}`:''}</div>${loaded&&castDetails.get(m.id).stale?'<span class="cast-status">Сохранённые сведения</span>':''}</div>`;
}
async function loadCast(m,refresh=false){
 const id=m?.id;if(!id||castPending.has(id)||!refresh&&castDetails.has(id))return;
 castPending.add(id);castFailures.delete(id);
 try{const response=await rpc('title-cast',{item:compactMovie(m),refresh});castDetails.set(id,response);indexPeople(id,castPeople(m).map(p=>p.id));storage.set('peopleIndex',peopleIndex);}
 catch(e){castFailures.set(id,e.message);}
 finally{castPending.delete(id);if(['detail','series-detail'].includes(screen)&&movie?.id===id){const overlay=tv.querySelector('.overlay');if(overlay)overlay.dataset.castReady='true';else render();}}
}
function showCast(){
 const people=castPeople(movie);
 modal('В ролях',`<p>${esc(title(movie))}</p><div class="cast-list scroll">${people.map(p=>btn('actor:'+p.id,esc(p.name),'button')).join('')}</div>${btn('close-overlay','Назад','button')}`,lastFocus,'cast-sheet');
}
function actorScreen(){
 const view=actorView,rows=(view?.items||[]).filter(m=>view.kind==='all'||m.type===view.kind),pages=Math.max(1,Math.ceil(rows.length/6));page=Math.min(page,pages-1);
 return `${libraryHeader()}<section class="main catalog-results actor-page"><div class="section-heading"><div class="actor-identity"><div class="actor-portrait" aria-label="Фото актёра"><svg viewBox="0 0 64 80" aria-hidden="true"><circle cx="32" cy="26" r="13"/><path d="M9 74V64a23 23 0 0 1 46 0v10"/></svg>${safeImage(view?.person.photo)?`<img class="actor-photo" src="${esc(safeImage(view.person.photo))}" alt="${esc(view.person.name)}" title="Фото: Wikimedia Commons" referrerpolicy="no-referrer">`:""}</div><div><div class="eyebrow">Фильмография</div><h1 class="page-title">${esc(view?.person.name||'Актёр')}</h1><span class="actor-sort-label">Сначала новые</span></div></div>${btn('actor-refresh','Обновить','button section-search',undefined,view?.busy?'disabled':'')}</div><div class="page-bar"><div class="chips">${[['all','Всё'],['movie','Фильмы'],['series','Сериалы']].map(([kind,name])=>btn('actor-kind:'+kind,name,'chip '+(view?.kind===kind?'selected':''),undefined,`aria-pressed="${view?.kind===kind}"`)).join('')}</div><div class="pager">${btn('page:-1','←','button',undefined,`aria-label="Предыдущая страница" ${page===0?'disabled':''}`)}<span>${page+1} / ${pages}</span>${btn('page:1','→','button',undefined,`aria-label="Следующая страница" ${page===pages-1?'disabled':''}`)}</div></div><div class="result-grid">${view?.busy&&!view.items.length?loading('Загружаем фильмографию…'):rows.length?rows.slice(page*6,page*6+6).map(resultCard).join(''):`<div class="empty"><h2>${view?.error?'Не удалось загрузить фильмографию':'Работы пока не найдены'}</h2><p>${esc(view?.error||'В открытом каталоге пока нет работ с этим фильтром.')}</p>${btn('actor-refresh','Повторить','button',undefined,'data-initial')}</div>`}</div><p class="actor-footnote" role="status">${esc(view?.error||(view?.stale?'Показаны сохранённые сведения. Обновите, когда появится сеть.':view?.truncated?'Показаны первые 500 работ.':'Wikidata · '+rows.length+' работ. В открытой базе могут быть не все роли; озвучку проверяйте в вариантах просмотра.'))}</p></section>${hints([['OK','открыть фильм или сериал'],['Назад','вернуться']])}`;
}
async function loadActor(view,refresh=false){
 const initial=!view.items.length;view.busy=true;view.error='';if(screen==='actor'&&actorView===view)render();const loadingFocus=lastFocus;
 try{
  const response=await rpc('actor-films',{id:view.person.id,refresh});
  const local=movies.concat(seriesItems,catalog,resultItems);view.items=F.filmographyNewest((response.items||[]).map(m=>({...m,...local.find(v=>v.id===m.id)})));for(const m of view.items)indexPeople(m.id,[view.person.id]);storage.set('peopleIndex',peopleIndex);view.stale=!!response.stale;view.truncated=!!response.truncated;if(initial&&screen==='actor'&&actorView===view&&lastFocus===loadingFocus)delete focusMemory.actor;
 }catch(e){view.error=e.message;}
 finally{view.busy=false;if(screen==='actor'&&actorView===view)render();}
}
function openActor(id){
 const person=castPeople(movie).find(p=>p.id===id);if(!person)return;
 if(tv.querySelector('.overlay'))closeOverlay();stack.push(snapshot());
 actorView={person,items:[],kind:'all',busy:true,error:''};page=0;screen='actor';delete focusMemory.actor;loadActor(actorView);
}
function peopleAction(kind,value){
 if(kind==='actor'){openActor(value);return true;}
 if(kind==='cast-all'){showCast();return true;}
 if(kind==='cast-retry'){loadCast(movie,true);render();return true;}
 if(kind==='actor-kind'&&actorView){actorView.kind=value;page=0;render();focus(findKey(kind+':'+value));return true;}
 if(kind==='actor-refresh'&&actorView){loadActor(actorView,true);return true;}
 return false;
}
// Playback, guide and remote-control tools.
const F=window.TVFeatures;
let preferenceSaving=false;
let preferences={quality:'auto',language:'ru',subtitles:false,...storage.get('preferences',{})};
let fileProgress=storage.get('fileProgress',{}),watched=storage.get('watched',{});
let epg={channels:{}},epgBusy=false,epgRequested=0,episodeSeason=undefined,awaitingFile=false,seekPreview=null,seekRepeat=0,seekLast=0;
let channelOrder=storage.get('channelOrder',[]),favoriteOrder=storage.get('favoriteOrder',[]),orderDraft=null,orderOriginal=null,orderGrab=-1,orderFocus=0,orderFavorite=false,lastChannelUrl='',lastLiveUrl=storage.get('lastLiveUrl','');
let sleepState={remaining:0,episode:false},playerSources=null;
const fileKey=(item,index=item.fileIndex)=>item.url+'#'+index;
const episodeKey=(item,f)=>F.seriesId(item,f)+':'+f.season+':'+f.episode;
function torrentSeason(item){return item?.torrentSeason===undefined?item?.seriesEpisode?.season??null:item.torrentSeason;}
function torrentFiles(item=playing){return F.files(item?.files||[],torrentSeason(item));}
function currentFile(){return torrentFiles().find(f=>f.index===playing?.fileIndex);}
function modal(titleText,body,returnKey=lastFocus,cls='tools-sheet'){
 tv.querySelector('.overlay')?.remove();clearTimeout(hideTimer);const e=document.createElement('div');e.className='overlay';e.dataset.returnFocus=returnKey;
 e.innerHTML=`<section class="sheet ${cls}" role="dialog" aria-modal="true" aria-labelledby="tools-title"><h2 id="tools-title">${esc(titleText)}</h2>${body}</section>`;tv.appendChild(e);syncVideoMode();focus(e.querySelector('[data-initial]')||e.querySelector('button'));return e;
}
function historyRows(includeCompleted=false){return Object.entries(history).map(([key,r])=>({...r,key})).filter(r=>includeCompleted||!r.completed).sort((a,b)=>b.updated-a.updated);}
function historyScreen(){
 const rows=historyRows(true);
 const items=rows.map((r,i)=>{
  const m=r.movie||{name:r.title},label=r.completed?'Просмотрено':r.duration>r.position?remaining(r):'С '+time(r.position);
  return btn('history-item:'+r.key,`<span class="past-art">${artworkFor(m,false,i>=8)}
    <span class="past-tag">${icon(r.completed?'check':'play')}${esc(label)}</span>
    ${r.completed?'':viewingProgress(r)}</span>
    <strong>${esc(title(m))}</strong><small>${esc(r.episode||[year(m),genreText(m)].filter(Boolean).join(' · '))}</small>`,
    'past-card',undefined,`data-history-index="${i}" ${i?'':'data-initial'}`);
 }).join('');
 return `<div class="catalog-backdrop"></div>${libraryHeader()}
  <section class="main history-page"><div class="section-heading"><h1 class="page-title">История просмотра</h1></div>
  ${items?`<div class="history-list scroll">${items}</div>`:
   `<div class="empty"><h2>Здесь появятся ваши фильмы и сериалы</h2>${btn('nav:catalog','Выбрать фильм','glass-play','history-empty','data-initial')}</div>`}
  </section>${hints([['OK','действия'],['↑ ↓ ← →','выбрать'],['Назад','вернуться']])}`;
}
function historyMenu(key){const r=history[key];if(!r)return;modal(title(r.movie),`<p>${esc(r.episode||'')}${r.completed?' · Просмотрено':' · Остановились на '+time(r.position)}</p><div class="tool-list scroll">${btn('history-play:'+key,'Продолжить с '+time(r.position),'button primary')}${btn('history-restart:'+key,'Смотреть сначала','button')}${F.historyCard(r)?btn('history-detail:'+key,'Открыть страницу','button'):''}${btn('history-watched:'+key,r.completed?'Вернуть в «Продолжить просмотр»':'Отметить просмотренным','button')}${btn('history-remove:'+key,'Убрать из истории','button')}${btn('close-overlay','Назад','button')}</div>`);}
function resumeHistory(key,restart=false){const r=history[key];if(!r)return;tv.querySelector('.overlay')?.remove();const resumedMovie={...r.movie,...seriesDetails.get(r.movie.id)};start({kind:'torrent',url:r.url,title:title(resumedMovie),movie:resumedMovie,sourceMovie:{...(r.sourceMovie||resumedMovie),selectedEpisode:r.seriesEpisode||null},fileIndex:r.fileIndex,torrentSeason:r.torrentSeason,files:r.files||[],position:restart?0:r.position,seriesEpisode:r.seriesEpisode||null,historyKey:key});}
function persistProgress(position){
 if(playing?.kind!=='torrent'||playing.fileIndex===undefined)return;
 const f=playing.seriesEpisode||currentFile(),key=playing.historyKey||F.seriesId(playing,f);playing.historyKey=key;
 const completed=!!playing.completed;const r={movie:compactMovie(playing.movie),sourceMovie:compactMovie(playing.sourceMovie||playing.movie),seriesEpisode:playing.seriesEpisode||null,torrentSeason:torrentSeason(playing),url:playing.url,fileIndex:playing.fileIndex,files:playing.files||[],position:Math.max(0,position||0),duration:F.playbackDuration(playing,playState,fileProgress[fileKey(playing)],history[key]),updated:Date.now(),completed,episode:f?.episode!=null?`Сезон ${f.season} · Серия ${f.episode}`:''};
 if(playing.movie?.id&&key!==playing.movie.id&&history[playing.movie.id]?.url===playing.url)delete history[playing.movie.id];
 history[key]=r;history=Object.fromEntries(Object.entries(history).sort((a,b)=>b[1].updated-a[1].updated).slice(0,50));storage.set('history',history);
 fileProgress[fileKey(playing)]={position:r.position,duration:r.duration,updated:r.updated,completed};fileProgress=Object.fromEntries(Object.entries(fileProgress).sort((a,b)=>b[1].updated-a[1].updated).slice(0,250));storage.set('fileProgress',fileProgress);
 if(playing.seriesEpisode&&playing.movie?.type==='series'){seriesProgress[seriesProgressKey(playing.movie,playing.seriesEpisode)]={position:r.position,duration:r.duration,completed,updated:r.updated};seriesProgress=Object.fromEntries(Object.entries(seriesProgress).sort((a,b)=>b[1].updated-a[1].updated).slice(0,500));storage.set('seriesProgress',seriesProgress);}
 if(completed&&f?.episode!=null){watched[episodeKey(playing,f)]=true;storage.set('watched',watched);}
}
function episodesDialog(initial=false){
 const list=torrentFiles();if(!list.length){toast('Список видео ещё загружается');return;}
 awaitingFile=initial;const groups=[...new Set(list.map(f=>f.season))];if(!groups.includes(episodeSeason))episodeSeason=currentFile()?.season??groups[0];
 const e=modal(list.some(f=>f.episode!==null)?'Сезоны и серии':'Видео в раздаче',`<p>${playing?.seriesEpisode?'Выбрано: '+esc(episodeLabel(playing.seriesEpisode))+'. Выберите соответствующий файл; автоматически определить его не удалось.':'Выберите серию. Показаны видео из этой раздачи.'}</p><div class="episode-seasons chips">${groups.map(s=>btn('season:'+(s??'other'),s===null?'Другие видео':'Сезон '+s,'chip '+(s===episodeSeason?'selected':''),undefined,`aria-pressed="${s===episodeSeason}"`)).join('')}</div><div class="episode-list scroll">${list.filter(f=>f.season===episodeSeason).map(f=>btn('episode:'+f.index,`<span><strong>${esc(f.label)} ${watched[episodeKey(playing,f)]?'✓ Просмотрено':''}</strong><small>${esc(f.name)}</small></span><span>${esc(F.sourceSize(f))}</span>`,'button episode-row',undefined,`data-initial="${f.index===playing?.fileIndex}"`)).join('')}</div>${btn(initial?'cancel-files':'close-overlay',initial?'Отменить просмотр':'К просмотру','button')}`,'episodes','episode-sheet');
 focus(e.querySelector('[data-initial="true"]')||e.querySelector('.episode-list button')||e.querySelector('button'));
}
function selectEpisode(index){
 const file=torrentFiles().find(f=>f.index===index);if(!file)return;
 playing.torrentSeason=torrentSeason(playing);
 const initial=awaitingFile;awaitingFile=false;tv.querySelector('.overlay')?.remove();if(!initial)playerSources=null;
 const target=requestedEpisode(file),progress=target?seriesProgress[seriesProgressKey(playing.movie,target)]:fileProgress[fileKey(playing,index)];const position=initial&&(!target||target.season===playing.seriesEpisode?.season&&target.episode===playing.seriesEpisode?.episode)?playing.position||0:progress?.completed?0:progress?.position||0;
 if(initial){playing.fileIndex=index;playing.seriesEpisode=target;if(target)playing.sourceMovie={...(playing.sourceMovie||playing.movie),selectedEpisode:target};playing.position=position;playState.position=position;playing.completed=false;Native.command('file:'+index+':'+position);}
 else replacePlayback({...playing,paused:false,fileIndex:index,seriesEpisode:target,sourceMovie:target?{...(playing.sourceMovie||playing.movie),selectedEpisode:target}:playing.sourceMovie,position,completed:false,historyKey:F.seriesId(playing,file)});
}
function replacePlayback(item,prior=null){
 if(!native)return;resetSegments();persistProgress(playState.position);if(screen!=='player')stack.push(snapshot());screen='player';playing={...item};playError='';playState={loading:true,position:item.position||0};seekPreview=null;controls=true;loadingMessage=item.kind==='live'?'Переключаем канал…':'Открываем видео…';focusMemory.player='pause';render();Native.play(JSON.stringify(item));monitorPlayback(prior);scheduleHide();
}
function playbackFinished(data){
 if(!playing)return;
 playing.completed=true;persistProgress(playState.duration||playState.position);
 if(data?.sleep||sleepState.episode){cancelNext();return;}
 if(screen!=='player'||checkNext(true))return;
 const option=nextOption();
 controls=true;render();
 modal('Просмотр завершён',`<p>Вы досмотрели это видео.</p><div class="tool-list">
  ${option?btn('advance-episode',(option.file||nextUp.source?'Следующая серия':'Выбрать вариант')+' <small>'+episodeLabel(option.target)+'</small>','button primary'):''}
  ${playing.movie?.type==='series'?btn('player-series','Все сезоны и серии','button'):''}
  ${btn('episodes','Видео в этой раздаче','button')+btn('finish-playback','Завершить просмотр','button')}</div>`,'pause');
}
function playerTools(){modal('Во время просмотра',`<div class="tool-list scroll">${btn('night-audio','Ночной звук · '+(cinemaOptions.night?'Вкл':'Выкл'),'button')}${episodeTools()}${openingTools()}${creditsTool()}${playing?.kind==='torrent'?btn('episodes','Серии и видео','button'):btn('quick-channels','Избранные каналы','button')+btn('previous-channel','Предыдущий канал','button',undefined,lastChannelUrl?'':'disabled')}${playing?.movie?.type==='series'?btn('player-series','Сезоны и серии сериала','button'):''}${btn('sleep-settings','Таймер сна <small>'+sleepLabel()+'</small>','button')}${btn('diagnostics','Загрузка и буфер','button')}${btn('player-selection',playing?.kind==='live'?'Все каналы':'Другая раздача','button')}${btn('mini-player',icon('pip')+'Картинка в картинке','button')}${btn('close-overlay','К просмотру','button')}</div>`,'player-tools');}
async function videoOptions(manual=false){
 if(playing?.kind!=='torrent')return;const item=playing;
 const current=currentFile();const e=modal('Видео · '+title(item.movie||{name:item.title}),`<p>${item.seriesEpisode?esc(episodeLabel(item.seriesEpisode))+' · ':''}Позиция просмотра сохранится при смене раздачи.</p><div class="video-current">Текущий файл: ${esc(current?.name||'Подключение к раздаче…')}${current?.bytes>0?' · '+esc(F.sourceSize(current)):''}</div><div class="actions">${btn('episodes','Файлы этой раздачи','button small')}${btn('video-search','Найти другие раздачи','button small')}</div><div id="video-source-options" class="scroll">${loading('Загружаем варианты…')}</div>${btn('close-overlay','К просмотру','button')}`,'video-options','video-sheet');
 try{
  const m={...(item.sourceMovie||item.movie||{name:item.title,id:'',searchQuery:true}),selectedEpisode:item.seriesEpisode||null};
  const result=!manual&&playerSources?.items.length?playerSources:await findSources(m,manual);
  if(playing!==item||!e.isConnected)return;playerSources=result;
  const host=e.querySelector('#video-source-options');
  const sizeLabel=viewingSizes(m);
  const warning=[result.notice,(result.warnings||[]).join(' · ')].filter(Boolean).join(' ');
  host.innerHTML=(warning?'<p class="small-label">'+esc(warning)+'</p>':'')+(result.items.length?result.items.map((s,i)=>btn('switch-source:'+i,`<span class="res">${esc(s.quality)}</span><span class="source-description"><strong>${esc(s.title||s.label||'Раздача')}</strong><small>${s.magnet===item.url?'✓ Сейчас смотрите · ':''}${esc(sizeLabel(s))} · ${esc(F.audioLabel(s))} · ${s.seeds>0?'Раздают: '+s.seeds:result.curated?'Из подборки':'Раздающих: '+(s.seeds??'нет данных')}</small></span>`,'button source-row',undefined,s.magnet===item.url?'aria-current="true"':'')).join(''):'<p>'+esc(result.error||'Других раздач пока не найдено. Попробуйте «Найти другие раздачи».')+'</p>');
  focus(host.querySelector('button:not([aria-current])')||host.querySelector('button')||e.querySelector('button'));
 }catch(error){if(playing===item&&e.isConnected)e.querySelector('#video-source-options').innerHTML='<p>'+esc(error.message)+'</p>';}
}
function switchSource(index){
 const source=playerSources?.items[index];if(!playing||!source)return;
 if(source.magnet===playing.url){closeOverlay();return;}
 const item=F.switchSource(playing,source,playState);
 tv.querySelector('.overlay')?.remove();replacePlayback(item);
}
function miniPlayer(){
 if(!playing||screen==='player')return '';
 return `<aside class="mini-player" aria-label="Текущее видео"><div class="mini-viewport"></div><div class="mini-toolbar">${btn('mini-expand',icon('pip')+'<span>'+esc(playing.title)+(playError?' · Ошибка':playState.loading?' · Загрузка…':'')+'</span>','button mini-expand',undefined,'aria-label="Вернуться к видео"')}${btn('mini-stop','×','button mini-stop',undefined,'aria-label="Закрыть видео"')}</div></aside>`;
}
function syncVideoMode(){syncIntroButton();if(screen==='player')syncNextShortcut();if(native&&playing)Native.command(screen==='player'?'video:full':tv.querySelector('.overlay')?'video:hidden':'video:mini');}
function minimizePlayer(){
 if(nextUp?.timer)cancelNext();
 if(!playing||awaitingFile){toast('Сначала выберите видео');return;}
 clearTimeout(hideTimer);persistProgress(playState.position);sourceTicket++;sourceBusy=false;
 const prev=stack.pop();if(prev)restoreSnapshot(prev);else screen='home';render();
}
function expandMiniPlayer(){if(!playing)return;if(screen!=='player'){stack.push(snapshot());screen='player';}controls=true;render();scheduleHide();}
function sleepLabel(){return sleepState.episode?'До конца видео':sleepState.remaining>0?'Осталось '+Math.ceil(sleepState.remaining/60000)+' мин':'Выключен';}
function sleepDialog(){modal('Таймер сна',`<p>Остановит видео и загрузку. Телевизор останется включённым.</p><div class="tool-list">${[[0,'Выключен'],[30,'Через 30 минут'],[60,'Через 60 минут'],[90,'Через 90 минут'],[-1,'После текущей серии или фильма']].map(([m,label])=>btn('sleep-set:'+m,label,'button',undefined,m===-1&&playing?.kind==='live'?'disabled':'')).join('')}${btn('player-tools','Назад','button')}</div>`,'player-tools');}
function diagnosticsDialog(){modal('Загрузка и буфер',`<div id="diagnostic-content">${diagnosticContent()}</div>${btn('close-overlay','К просмотру','button')}`,'player-tools');}
function diagnosticContent(){return `<p>${esc(F.diagnosis(playState,playing?.kind==='live'))}</p>${playing?.kind==='torrent'?`<dl class="diagnostic-grid"><dt>Подключений</dt><dd>${playState.peers??0}</dd><dt>Скорость загрузки</dt><dd>${((playState.rate||0)/1048576).toFixed(1)} МБ/с</dd><dt>Запас перед позицией</dt><dd>${F.bufferAhead(playState)} сек</dd><dt>Хранение кэша</dt><dd>${bufferStorageLabel(playState.cacheStorage||'ram')}</dd><dt>Торрент-кэш</dt><dd>${Math.round((playState.cached||0)/1048576)} / ${Math.round((playState.cacheLimit||bufferMb*1048576)/1048576)} МБ</dd></dl><p class="small-label">Подключения — участники раздачи, не обязательно с полным файлом. Объём торрент-кэша не равен запасу видео перед текущей позицией.</p>`:''}`;}
function previewSeek(direction,repeats=0){
 if(playing?.kind==='live'||!playState.duration)return;
 const now=Date.now();seekRepeat=now-seekLast<450?Math.max(repeats,seekRepeat+1):0;seekLast=now;
 seekPreview=F.seekTarget(seekPreview??playState.position??0,playState.duration,direction,seekRepeat);
 clearTimeout(hideTimer);controls=true;syncIntroButton();document.getElementById('player')?.classList.remove('player-hidden');
 let e=document.getElementById('seek-preview');if(!e){e=document.createElement('div');e.id='seek-preview';e.className='seek-preview';tv.appendChild(e);}e.textContent='Перейти на '+time(seekPreview)+' · OK — подтвердить · Назад — отменить';requestThumbnail();
 const bar=document.getElementById('play-bar');if(bar)bar.style.width=seekPreview/playState.duration*100+'%';
}
function endSeek(commit){if(seekPreview===null)return false;const target=seekPreview;seekPreview=null;seekRepeat=0;document.getElementById('seek-preview')?.remove();syncIntroButton();if(commit&&native)Native.command('seek:'+target);scheduleHide();return true;}
function preferenceDialog(){const lang={ru:'Русский',en:'Английский',uk:'Украинский',auto:'Как в видео'};if(!lang[preferences.language])lang[preferences.language]=preferences.language;modal('Качество и язык',`<p>Сначала варианты с нужным языком в названии раздачи, затем — с выбранным качеством. Состав дорожек проверяется в плеере.</p><h3>Предпочитать качество</h3><div class="chips">${[['auto','Любое'],['720','720p'],['1080','1080p'],['2160','4K']].map(([v,label])=>btn('pref-quality:'+v,label,'chip '+(preferences.quality===v?'selected':''),undefined,`aria-pressed="${preferences.quality===v}"`)).join('')}</div><h3>Язык звука</h3><div class="chips">${Object.entries(lang).map(([v,label])=>btn('pref-language:'+v,label,'chip '+(preferences.language===v?'selected':''),undefined,`aria-pressed="${preferences.language===v}"`)).join('')}</div><div class="tool-list">${btn('pref-subtitles','Субтитры: '+(preferences.subtitles?'включены':'выключены'),'button')}${btn('close-overlay','Готово','button primary')}</div><p class="small-label">Это язык звука, а не описаний. В плеере можно выбрать дорожку отдельно. Русские описания подключаются в разделе «Каталоги фильмов и сериалов».</p>`,'preferences');}
async function savePreferences(change){if(preferenceSaving)return;preferenceSaving=true;const key=document.activeElement?.dataset.key;try{const next={...preferences,...change};preferences=await rpc('preferences-set',next);queueCinemaFeed();storage.set('preferences',preferences);if(screen==='sources'){sources=movie.selectedEpisode?F.episodeSources(sources,movie.selectedEpisode,preferences):F.rankedSources(sources,preferences);render();}preferenceDialog();focus(findKey(key));}catch(e){toast(e.message);}finally{preferenceSaving=false;}}
async function loadGuide(force=false){if(epgBusy)return;epgBusy=true;epgRequested=Date.now();try{epg=await rpc('epg',{refresh:force});}catch(e){epg={channels:{},error:e.message};}finally{epgBusy=false;refreshProgrammes();if(tv.querySelector('.guide-sheet'))guideDialog();}}
const epgTime=t=>new Date(t).toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit'});
function channelGuide(c){
 if(!c)return '';
 const {now,next}=stationSchedule(c);
 const elapsed=now?Math.max(0,Math.min(100,(Date.now()-now.start)/(now.end-now.start)*100)):0;
 return `<div class="now-next">
  ${now?`<div class="air-meta">Сейчас · ${epgTime(now.start)} – ${epgTime(now.end)}<span>Осталось ${Math.max(1,Math.ceil((now.end-Date.now())/60000))} мин</span></div>
   <strong>${esc(now.title)}</strong><div class="air-progress"><i style="width:${elapsed}%"></i></div>`:
   `<strong>${epgBusy?'Загружаем программу…':'Программа пока недоступна'}</strong>`}
  ${next?`<small>Далее в ${epgTime(next.start)}　${esc(next.title)}</small>`:''}
  ${epg.error&&now?'<small>Показана сохранённая программа</small>':''}</div>`;
}
function guideDialog(){
 const c=screen==='player'&&playing?.kind==='live'?playing.channel:channels[channel];
 const g=epg.channels?.[c?.url],now=Date.now();
 const list=[g?.current,...(g?.programs||[])].filter(p=>p&&p.end>now).sort((a,b)=>a.start-b.start)
  .filter((p,i,rows)=>!i||rows[i-1].start!==p.start);
 const entries=list.map(p=>`<div class="programme${p.start<=now?' on-air':''}"><span>${epgTime(p.start)} – ${epgTime(p.end)}</span><strong>${esc(p.title)}</strong></div>`).join('');
 modal('Программа · '+(c?.name||'Телеканал'),`<div class="guide-programs scroll" ${entries?'tabindex="0" data-initial data-key="guide-programs"':''}>
  ${entries||`<p>${epgBusy?'Загружаем программу…':'Для этого канала нет актуальной программы. Можно указать свой источник XMLTV в настройках.'}</p>`}
 </div><p class="small-label">${epg.error?esc(epg.error)+' · ':''}Время телевизора${entries?'　·　↑ ↓ прокрутка':''}</p>
 <div class="actions">${btn('guide-refresh','Обновить','button',undefined,epgBusy?'disabled':'')}${btn('close-overlay','Назад','button')}</div>`,'guide','guide-sheet');
}
function playbackChannels(){const all=F.orderedChannels(channels,channelOrder),fav=F.orderedChannels(all.filter(c=>favoriteChannels[c.url]),favoriteOrder);return channelFilter==='Избранные'&&fav.length?fav:all;}
function switchChannel(c){if(!c)return;lastChannelUrl=playing?.kind==='live'?playing.url:lastChannelUrl;lastLiveUrl=c.url;storage.set('lastLiveUrl',lastLiveUrl);channel=Math.max(0,channels.findIndex(n=>n.url===c.url));tv.querySelector('.overlay')?.remove();replacePlayback({kind:'live',url:c.url,title:c.name,channel:c});}
function stepChannel(step){const list=playbackChannels();if(!list.length)return;const index=list.findIndex(c=>c.url===playing?.url);switchChannel(list[(Math.max(0,index)+step+list.length)%list.length]);}
function quickChannels(){const list=F.orderedChannels(channels.filter(c=>favoriteChannels[c.url]),favoriteOrder);modal('Избранные каналы',`<div class="episode-list scroll">${list.map(c=>btn('quick-channel:'+channels.indexOf(c),esc(c.name),'button')).join('')||'<p>Добавьте каналы в избранное в разделе «Телеканалы».</p>'}</div>${btn('close-overlay','К эфиру','button')}`,'quick-channels');}
function openOrder(favoritesOnly=channelFilter==='Избранные'){
 orderFavorite=favoritesOnly;orderDraft=F.orderedChannels(channels.filter(c=>!favoritesOnly||favoriteChannels[c.url]),favoritesOnly?favoriteOrder:channelOrder).map(F.channelKey);orderOriginal=orderDraft.slice();orderGrab=-1;orderFocus=0;drawOrder();
}
function drawOrder(){const e=modal(orderFavorite?'Порядок избранных':'Порядок каналов',`<p id="order-help">${orderGrab>=0?'↑ ↓ — на 1 · ← → — на 10 позиций · OK — закрепить · Назад — отменить':'↑ ↓ — выбрать · OK — переместить · → — к кнопке «Сохранить»'}</p><div class="order-list scroll">${orderDraft.map((id,i)=>{const c=channels.find(c=>F.channelKey(c)===id);return btn('order-grab:'+i,`<span class="order-number">${i+1}</span><strong>${esc(c?.name||id)}</strong><span>${orderGrab>=0&&orderFocus===i?'↑ Перемещаем ↓':'↕'}</span>`,'button order-row '+(orderGrab>=0&&orderFocus===i?'moving':''),'order-'+i,`aria-label="${esc(c?.name||id)}, позиция ${i+1}${orderGrab>=0&&orderFocus===i?', перемещение':''}"`);}).join('')||'<p>Сначала добавьте каналы в избранное.</p>'}</div><div class="actions">${btn('order-save','Сохранить порядок','button primary')}${btn('order-cancel','Отмена','button')}</div>`,'channel-order','order-sheet');focus(findKey('order-'+orderFocus)||e.querySelector('button'));}
function orderKey(key){if(!orderDraft||!tv.querySelector('.order-sheet'))return false;if(orderGrab>=0){if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(key)){const step={ArrowUp:-1,ArrowDown:1,ArrowLeft:-10,ArrowRight:10}[key];const target=Math.max(0,Math.min(orderDraft.length-1,orderFocus+step));orderDraft=F.moveItem(orderDraft,orderFocus,target);orderFocus=target;drawOrder();return true;}if(key==='Enter'){orderGrab=-1;drawOrder();return true;}if(key==='Escape'||key==='Backspace'){orderDraft=F.moveItem(orderDraft,orderFocus,orderGrab);orderFocus=orderGrab;orderGrab=-1;drawOrder();return true;}return true;}
 const active=document.activeElement?.dataset.key||'',index=/^order-\d+$/.test(active)?Number(active.slice(6)):NaN;if(['order-save','order-cancel'].includes(active)&&key==='ArrowUp'&&orderDraft.length){focus(findKey('order-'+orderFocus));return true;}if(Number.isFinite(index)&&key==='ArrowRight'){orderFocus=index;focus(findKey('order-save'));return true;}if(Number.isFinite(index)&&['ArrowUp','ArrowDown'].includes(key)){if(key==='ArrowUp'&&index===0)return true;if(key==='ArrowDown'&&index===orderDraft.length-1)focus(findKey('order-save'));else{orderFocus=index+(key==='ArrowUp'?-1:1);focus(findKey('order-'+orderFocus));}return true;}return false;}
function featureAction(kind,v){
 if(kind==='history'){go('history',true);return true;}if(kind==='history-item'){historyMenu(v);return true;}
 if(kind==='history-detail'){const card=F.historyCard(history[v]);if(card){closeOverlay();openMediaDetail(card);}return true;}
 if(kind==='history-play'||kind==='history-restart'){resumeHistory(v,kind==='history-restart');return true;}
 if(kind==='history-remove'||kind==='history-watched'){const r=history[v];if(r){if(kind==='history-remove')delete history[v];else{r.completed=!r.completed;if(fileProgress[fileKey(r)]){fileProgress[fileKey(r)].completed=r.completed;storage.set('fileProgress',fileProgress);}if(r.fileIndex!==undefined){const f=r.seriesEpisode||torrentFiles(r).find(f=>f.index===r.fileIndex);if(r.seriesEpisode){const progressKey=seriesProgressKey(r.movie,r.seriesEpisode);seriesProgress[progressKey]={...seriesProgress[progressKey],completed:r.completed,updated:Date.now()};storage.set('seriesProgress',seriesProgress);}if(f?.episode!=null){watched[episodeKey(r,f)]=r.completed;storage.set('watched',watched);}}}storage.set('history',history);}closeOverlay();render();return true;}
 if(kind==='video-options'||kind==='video-search'){videoOptions(kind==='video-search');return true;}if(kind==='switch-source'){switchSource(+v);return true;}if(kind==='mini-player'){minimizePlayer();return true;}if(kind==='mini-expand'){expandMiniPlayer();return true;}if(kind==='mini-stop'){leavePlayer();return true;}
 if(kind==='episodes'){episodesDialog(awaitingFile);return true;}if(kind==='season'){episodeSeason=v==='other'?null:+v;episodesDialog(awaitingFile);return true;}if(kind==='episode'){selectEpisode(+v);return true;}
 if(kind==='cancel-files'||kind==='finish-playback'){awaitingFile=false;tv.querySelector('.overlay')?.remove();leavePlayer();return true;}
 if(kind==='player-tools'){playerTools();return true;}if(kind==='sleep-settings'){sleepDialog();return true;}if(kind==='sleep-set'){if(native)Native.command('sleep:'+v);closeOverlay();toast(+v===0?'Таймер выключен':+v===-1?'Просмотр остановится после текущего видео':'Просмотр остановится через '+v+' минут');return true;}
 if(kind==='diagnostics'){diagnosticsDialog();return true;}if(kind==='preferences'){preferenceDialog();return true;}
 if(kind==='pref-quality'){savePreferences({quality:v});return true;}if(kind==='pref-language'){savePreferences({language:v});return true;}if(kind==='pref-subtitles'){savePreferences({subtitles:!preferences.subtitles});return true;}
 if(kind==='guide'){guideDialog();if(!epgRequested)loadGuide();return true;}if(kind==='guide-refresh'){loadGuide(true);if(tv.querySelector('.guide-sheet'))guideDialog();else toast('Обновляем программу передач…');return true;}
 if(kind==='epg-source'){if(native)Native.input('epg');else toast('Ссылка XMLTV добавляется в APK');return true;}
 if(kind==='quick-channels'){quickChannels();return true;}if(kind==='quick-channel'){switchChannel(channels[+v]);return true;}if(kind==='previous-channel'){switchChannel(channels.find(c=>c.url===lastChannelUrl));return true;}
 if(kind==='channel-order'){openOrder();return true;}if(kind==='order-grab'){orderGrab=+v;orderFocus=+v;drawOrder();return true;}
 if(kind==='order-mode'){openOrder(!orderFavorite);return true;}if(kind==='order-cancel'){orderDraft=null;closeOverlay();return true;}
 if(kind==='order-save'){if(orderFavorite){favoriteOrder=orderDraft.slice();storage.set('favoriteOrder',favoriteOrder);}else{channelOrder=orderDraft.slice();storage.set('channelOrder',channelOrder);}orderDraft=null;closeOverlay();render();focus(findKey('channel-order'));toast('Порядок каналов сохранён');return true;}
 return false;
}

// Metadata-first series browsing and TV readability preferences.
let seriesItems=[],seriesQuery='',seriesBusy=false,seriesError='',seriesTicket=0,detailTicket=0,detailBusy=false,detailError='';
const seriesDetails=new Map();
let seriesProgress=storage.get('seriesProgress',{}),readability=F.readability(storage.get('readability',{})),pendingSeriesNext=null;
const seriesProgressKey=(m,e)=>'series:'+F.contentId(m)+':'+e.season+':'+e.episode;
const episodeLabel=e=>e?'Сезон '+e.season+' · Серия '+e.episode:'';
const compactMovie=m=>{if(!m)return m;const {videos,selectedEpisode,browseSeason,...rest}=m;return rest;};
const dateLabel=value=>{const date=new Date(value);return Number.isNaN(date.getTime())?'Дата выхода неизвестна':date.toLocaleDateString('ru',{day:'numeric',month:'long',year:'numeric'});};
function applyReadability(){tv.style.setProperty('--text-scale',({normal:1,large:1.15,largest:1.3})[readability.size]);document.body.dataset.textSize=readability.size;document.body.classList.toggle('strong-focus',readability.contrast);document.body.classList.toggle('reduce-motion',readability.motion);}
function readabilityDialog(){modal('Текст и выделение',`<p>Выберите удобный размер. Изменения видны сразу и сохраняются автоматически.</p><h3>Размер текста</h3><div class="chips">${[['normal','Обычный'],['large','Крупный'],['largest','Очень крупный']].map(([value,label])=>btn('text-size:'+value,label,'chip '+(readability.size===value?'selected':''),undefined,`aria-pressed="${readability.size===value}"`)).join('')}</div><div class="reading-preview"><strong>Название серии</strong><p>Описание, время просмотра и подсказки на экране.</p></div><div class="tool-list">${btn('reading-contrast','Усиленное выделение <small>'+(readability.contrast?'Включено':'Выключено')+'</small>','button',undefined,`aria-pressed="${readability.contrast}"`)}${btn('reading-motion','Меньше анимаций <small>'+(readability.motion?'Включено':'Выключено')+'</small>','button',undefined,`aria-pressed="${readability.motion}"`)}${btn('close-overlay','Готово','button primary')}</div><p class="small-label">Настройки относятся к интерфейсу «Смотрим». Размер субтитров и системных окон телевизора не меняется.</p>`,'readability','tools-sheet readability-sheet');focus(findKey('text-size:'+readability.size));}
function updateReadability(change,key){readability=F.readability({...readability,...change});storage.set('readability',readability);applyReadability();readabilityDialog();focus(findKey(key));}
function seriesScreen(){const pages=Math.max(1,Math.ceil(seriesItems.length/9));page=Math.min(page,pages-1);return `${libraryHeader()}<section class="main catalog series-catalog library"><div class="section-heading"><h1 class="page-title">Сериалы</h1>${btn('open-search:series',icon('search')+'Найти','button section-search','series-search')}</div><p class="lead ${seriesQuery?"series-query":""}">${seriesQuery?'По запросу «'+esc(seriesQuery)+'»':'Выберите сериал, сезон и серию — затем вариант просмотра.'}</p><div class="page-bar"><div class="actions">${seriesQuery?btn('series-reset','Все сериалы','button small'):''}${btn('series-reload',seriesBusy?'Обновляем…':'Обновить','button small',undefined,seriesBusy?'disabled':'')}${seriesHasMore?btn('series-more',catalogMoreBusy?'Загружаем…':'Ещё сериалы','button small',undefined,catalogMoreBusy?'disabled':''):''}</div>${pages>1?`<div class="pager">${btn('page:-1','←','button',undefined,`aria-label="Предыдущая страница" ${page===0?'disabled':''}`)}<span class="count">${page+1} из ${pages}</span>${btn('page:1','→','button',undefined,`aria-label="Следующая страница" ${page===pages-1?'disabled':''}`)}</div>`:''}</div>${seriesError?`<p class="catalog-notice" role="status">${esc(seriesError)}</p>`:''}<div class="series-items">${seriesBusy&&!seriesItems.length?loading('Ищем сериалы…'):seriesItems.length?libraryGrid(seriesItems):`<div class="empty"><h2>${seriesError?'Не удалось загрузить каталог':'Сериал не найден'}</h2><p>Попробуйте другое или оригинальное название. Можно также искать сразу по торрентам.</p>${btn('open-search:series','Изменить название','button')}${btn('series-direct-search','Искать по торрентам','button')}</div>`}</div></section>`;}
async function loadSeries(text='',push=false){const changed=text!==seriesQuery;seriesQuery=text;if(changed){seriesItems=[];page=0;delete focusMemory.series;}seriesBusy=true;seriesError='';const ticket=++seriesTicket;if(screen!=='series')go('series',push);else render();const focusAtStart=lastFocus;try{const rows=await rpc('catalog',{type:'series',query:text});if(ticket!==seriesTicket)return;seriesItems=(rows.items||rows).filter(m=>m.type==='series'&&m.id);seriesError=(rows.warnings||[]).join(' ');seriesHasMore=!!rows.hasMore;seriesRemotePage=1;}catch(e){if(ticket===seriesTicket)seriesError=(seriesItems.length?'Показан сохранённый список. ':'')+e.message;}finally{if(ticket===seriesTicket){seriesBusy=false;if(screen==='series'){if(lastFocus===focusAtStart&&!findKey(lastFocus)?.closest('.glass-header'))delete focusMemory.series;render();}}}}
function seriesSeason(){const all=F.catalogueEpisodes(movie),seasons=seasonNumbers(movie),saved=movie.browseSeason??history['series:'+F.contentId(movie)]?.seriesEpisode?.season;return seasons.includes(saved)?saved:seasons.find(s=>s>0)??seasons[0];}
function episodeCard(m,e,initial){
 const key=seriesProgressKey(m,e),ref=e.season+':'+e.episode,progress=seriesProgress[key],done=!!watched[key],future=F.futureEpisode(e);
 const subtitle=e.title&&!/^Episode \d+$|^Серия \d+$/i.test(e.title)?' · '+esc(e.title):'';
 const status=future?'Ожидается':done?'Просмотрено':progress?.position?'Продолжить с '+time(progress.position):'';
 const still=safeImage(e.thumbnail||e.image||e.still);
 const image=still?`<img src="${esc(still)}" alt="" loading="lazy">`:'';
 const badge=`<span class="episode-badge">${image}${future?esc(String(e.episode)):icon(done?'check':'play')}</span>`;
 const text=`<span class="episode-copy"><strong>Серия ${e.episode}${subtitle}</strong>
  <small>${esc([status,dateLabel(e.released)].filter(Boolean).join(' · '))}</small>
  ${e.description?'<span class="episode-description">'+esc(e.description)+'</span>':''}
  ${!done&&progress?.position?viewingProgress(progress):''}</span>`;
 return `<div class="catalog-episode">
  ${btn('catalog-episode:'+ref,badge+text,'button catalog-episode-play',undefined,`data-meta-episode="${ref}" ${initial?'data-initial':''} ${future?'disabled':''}`)}
  ${btn('catalog-watched:'+ref,icon(done?'check':'plus'),'button episode-mark',undefined,`data-meta-mark="${ref}" aria-label="${done?'Снять отметку':'Отметить просмотренной'}: сезон ${e.season}, серия ${e.episode}" aria-pressed="${done}" ${future?'disabled':''}`)}
 </div>`;
}
function seriesDetail(){
 const m=movie,list=F.catalogueEpisodes(m),season=seriesSeason(),seasons=seasonNumbers(m);
 const episodes=list.filter(e=>e.season===season),first=episodes.find(e=>!F.futureEpisode(e));
 const seasonList=seasons.map(s=>btn('catalog-season:'+s,s===0?'Спецвыпуски':'Сезон '+s,'button '+(s===season?'selected':''),undefined,
   `data-catalog-season="${s}" aria-pressed="${s===season}" ${s===season&&(!first||seasonLoading===season)?'data-initial':''}`)).join('');
 const rows=seasonLoading===season?loading('Загружаем серии…'):episodes.map(e=>episodeCard(m,e,e===first)).join('')||'<p class="catalog-notice">Для этого сезона пока нет серий.</p>';
 const browser=detailBusy&&!list.length?loading('Загружаем сезоны и серии…'):seasons.length?
  `<div class="series-browser"><div class="series-seasons scroll">${seasonList}</div><div class="catalog-episodes scroll">${rows}</div></div>`:
  '<div class="empty"><h2>Список серий пока недоступен</h2><p>Можно повторить загрузку или найти раздачи по названию сериала.</p></div>';
 return `<div class="cinema-bg show-bg">${artworkFor(m)}</div>${libraryHeader()}
 <section class="main series-detail">
  <div class="series-summary"><div class="series-cover">${artworkFor(m,true)}</div><div><div class="kicker">${esc([m.kind==='show'?'Шоу':'Сериал',m.releaseInfo||year(m)].filter(Boolean).join(' · '))}</div><h1>${esc(title(m))}</h1><p class="series-description">${esc(m.description||'Выберите сезон и серию.')}</p></div>
   <div class="series-summary-actions">${seriesContinue(m)}${btn('follow',subscriptions[m.id]?'✓ Подписка':'Подписаться','button','follow')}${btn('later',later[m.id]?'✓ Смотреть позже':'Смотреть позже','button','later')}${btn('favorite',icon(favorites[m.id]?'check':'plus')+(favorites[m.id]?'В избранном':'В избранное'),'button','detail-save')}${btn('series-all-sources','Поиск по названию','button')}${btn('series-detail-reload','Обновить серии','button',undefined,detailBusy?'disabled':'')}</div></div>
  ${detailError||m.stale||m.metadataWarnings?.length?`<p class="catalog-notice" role="status">${esc(detailError||m.metadataWarnings?.[0]||'Показано сохранённое расписание. Даты новых серий могут измениться.')}</p>`:''}${metadataLanguageNotice(m)}${castBlock(m,true)}
  ${browser}
 </section>${hints([['↑ ↓','серии'],['←','сезоны'],['→','отметка просмотра'],['Назад','вернуться']])}`;
}
async function openSeries(selected,push=true,refresh=false){
 const id=selected.id,cached=seriesDetails.get(id);
 seasonTicket++;seasonLoading=null;
 movie=adoptIdentity({...(cached?F.mergeMedia(selected,cached):selected),searchName:selected.searchName||cached?.searchName,selectedEpisode:null});
 detailError='';detailBusy=true;const ticket=++detailTicket;
 if(screen!=='series-detail')go('series-detail',push);else render();
 loadCast(movie);const loadingFocus=lastFocus;
 try{
  const value=await rpc('series-detail',{id,item:selected,refresh});
  if(ticket!==detailTicket||screen!=='series-detail'||movie.id!==id)return;
  seriesDetails.set(id,value);
  const detail=F.mergeMedia(refresh?selected:movie,value);
  movie=adoptIdentity(refresh?{...detail,browseSeason:movie.browseSeason,selectedEpisode:null}:detail);
  if(lastFocus===loadingFocus)delete focusMemory['series-detail'];
 }catch(e){if(ticket===detailTicket)detailError=e.message;}
 finally{if(ticket===detailTicket){detailBusy=false;if(screen==='series-detail'&&movie.id===id)render();}}
}
function openCatalogueEpisode(season,episode){const chosen=F.catalogueEpisodes(movie).find(e=>e.season===season&&e.episode===episode);if(!chosen||F.futureEpisode(chosen))return;movie={...movie,selectedEpisode:chosen,browseSeason:season};focusMemory['series-detail']='catalog-episode:'+season+':'+episode;delete focusMemory.sources;go('sources',true);loadSources(false,true);}
function markCatalogueEpisode(season,episode){const e=F.catalogueEpisodes(movie).find(v=>v.season===season&&v.episode===episode);if(!e||F.futureEpisode(e))return;const key=seriesProgressKey(movie,e),done=!watched[key];watched[key]=done;seriesProgress[key]={...seriesProgress[key],completed:done,updated:Date.now()};storage.set('watched',watched);storage.set('seriesProgress',seriesProgress);const r=history['series:'+F.contentId(movie)];if(r?.seriesEpisode?.season===season&&r.seriesEpisode.episode===episode){r.completed=done;storage.set('history',history);}render();focus(findKey('catalog-watched:'+season+':'+episode));}
function seriesNavigation(key){if(screen!=='series-detail'||tv.querySelector('.overlay'))return false;const el=document.activeElement,isMark=el?.dataset.metaMark!==undefined,ref=el?.dataset.metaEpisode||el?.dataset.metaMark;if(ref){const play=findKey('catalog-episode:'+ref);if(key==='ArrowLeft'){focus(isMark?play:findKey('catalog-season:'+seriesSeason()));return true;}if(key==='ArrowRight'){focus(findKey('catalog-watched:'+ref));return true;}if(['ArrowUp','ArrowDown'].includes(key)){const rows=Array.from(tv.querySelectorAll('[data-meta-episode]:not(:disabled)')),i=rows.indexOf(play),next=rows[i+(key==='ArrowDown'?1:-1)];if(next)focus(isMark?findKey('catalog-watched:'+next.dataset.metaEpisode):next);else if(key==='ArrowUp')focus(findKey('catalog-season:'+seriesSeason()));return true;}}if(el?.dataset.catalogSeason!==undefined){
 if(key==='ArrowRight'){focus(tv.querySelector('[data-meta-episode]:not(:disabled)'));return true;}
 if(key==='ArrowUp'||key==='ArrowDown'){
  const next=key==='ArrowUp'?el.previousElementSibling:el.nextElementSibling;
  if(next)focus(next);
  else if(key==='ArrowUp')focus(tv.querySelector('.series-cast button')||findKey('detail-save'));
  return true;
 }
}return false;}
function requestedEpisode(file){if(playing?.movie?.type!=='series')return null;const target=playing.seriesEpisode;if(file?.episode!=null)return F.catalogueEpisodes(playing.movie).find(e=>e.season===file.season&&e.episode===file.episode)||{season:file.season,episode:file.episode};return target||null;}
function chooseCatalogueFile(files){if(!playing?.seriesEpisode)return false;const matching=F.matchingFiles(files,playing.seriesEpisode,torrentSeason(playing)),saved=matching.find(f=>f.index===playing.fileIndex),match=saved||(matching.length===1?matching[0]:null);if(!match)return false;awaitingFile=true;selectEpisode(match.index);return true;}
async function hydratePlayingSeries(){const item=playing;if(item?.movie?.type!=='series'||item.movie.videos?.length)return;try{const m=await rpc('series-detail',{id:item.movie.id,item:item.movie});if(playing===item){item.movie={...item.movie,...m};loadSegments();syncNextShortcut();}}catch(_){}}
function seriesAction(kind,v){
 if(kind==='readability'){readabilityDialog();return true;}if(kind==='text-size'){updateReadability({size:v},kind+':'+v);return true;}if(kind==='reading-contrast'){updateReadability({contrast:!readability.contrast},kind);return true;}if(kind==='reading-motion'){updateReadability({motion:!readability.motion},kind);return true;}
 if(kind==='nav'&&v==='series'){page=0;focusMemory.series=lastContent.series;go('series');loadSeries('');return true;}
 if(kind==='series-reload'||kind==='series-reset'){loadSeries(kind==='series-reset'?'':seriesQuery);return true;}
 if(kind==='series-direct-search'){if(!seriesQuery.trim()){openSearch('torrents');return true;}movie={name:seriesQuery,id:'',searchQuery:true};go('sources',true);loadSources();return true;}
 if(kind==='series-detail-reload'){openSeries(movie,false,true);return true;}
 if(kind==='series-all-sources'){movie={...movie,selectedEpisode:null};go('sources',true);loadSources();return true;}
 if(kind==='catalog-season'){loadSeason(+v);return true;}
 if(kind==='catalog-episode'||kind==='catalog-watched'){const [s,e]=v.split(':').map(Number);if(kind==='catalog-episode')openCatalogueEpisode(s,e);else markCatalogueEpisode(s,e);return true;}
 if(kind==='player-series'){pendingSeriesNext={movie:playing.movie,episode:null};tv.querySelector('.overlay')?.remove();leavePlayer('series-next');return true;}
 if(kind==='next-catalogue'){const next=F.nextCatalogueEpisode(playing.movie,playing.seriesEpisode);if(next){pendingSeriesNext={movie:playing.movie,episode:next};tv.querySelector('.overlay')?.remove();leavePlayer('series-next');}return true;}
 return false;
}

let resultItems=[],resultQuery='',resultKind='all',resultOrigin='all',resultBusy=false,resultError='',resultWarnings=[],resultMore=false,resultRemotePage=1,resultTicket=0;
let movieDetailError='';
let catalogProviders={kinopoisk:false,tmdb:false},catalogWarnings=[],catalogOrigin='all',catalogHasMore=false,catalogRemotePage=1,catalogMoreBusy=false,seriesHasMore=false,seriesRemotePage=1,seasonLoading=null,seasonTicket=0;
const mediaKind=m=>({movie:'Фильм',series:'Сериал',show:'Шоу'})[m?.kind||m?.type]||'Фильм';
const originButton=(action,value)=>btn(action,({all:'Все страны',ru:'Россия и СССР',other:'Другие страны'})[value],'chip',undefined,`aria-label="Страна: ${({all:'все',ru:'Россия и СССР',other:'другие страны'})[value]}. OK — изменить"`);
const nextOrigin=value=>({all:'ru',ru:'other',other:'all'})[value]||'all';
function catalogNotice(){return `<div class="catalog-status">${originButton('catalog-origin',catalogOrigin)}<span>${esc(catalogWarnings[0]||'Международное и популярное в России · без повторов')}</span>${catalogHasMore?btn('catalog-more',catalogMoreBusy?'Загружаем…':'Ещё фильмы','button small',undefined,catalogMoreBusy?'disabled':''):''}</div>`;}
function resultCard(m,i){return btn('movie:'+m.id,`<div class="result-cover" ${art(m.poster||m.background)}></div><div class="result-copy"><strong>${esc(title(m))}</strong><small>${esc([year(m),mediaKind(m),m.imdbRating?'★ '+m.imdbRating:''].filter(Boolean).join(' · '))}</small><p>${esc(m.description||genreText(m)||'Откройте карточку: описание и варианты просмотра.')}</p></div>`,'result-card','movie-'+m.id,i===0?'data-initial':'');}
function resultsScreen(){const rows=F.filterMedia(resultItems,resultKind,resultOrigin),pages=Math.max(1,Math.ceil(rows.length/6));page=Math.min(page,pages-1);return `${libraryHeader()}<section class="main catalog-results"><div class="section-heading"><h1 class="page-title">Результаты поиска</h1>${btn('results-edit',icon('search')+'Изменить','button section-search')}</div><p class="lead result-query">«${esc(resultQuery)}»</p><div class="page-bar"><div class="chips">${[['all','Всё'],['movie','Фильмы'],['series','Сериалы'],['show','Шоу']].map(([k,n])=>btn('result-kind:'+k,n,'chip '+(k===resultKind?'selected':''),undefined,`aria-pressed="${k===resultKind}"`)).join('')}${originButton('result-origin',resultOrigin)}</div><div class="pager">${btn('page:-1','←','button',undefined,`aria-label="Предыдущая страница" ${page===0?'disabled':''}`)}<span>${page+1} / ${pages}</span>${btn('page:1','→','button',undefined,`aria-label="Следующая страница" ${page===pages-1?'disabled':''}`)}</div></div><p class="catalog-notice" role="status">${esc(resultError||resultWarnings[0]||'Выберите фильм или сериал. Качество и озвучка — после кнопки «Смотреть».')}</p><div class="result-grid">${resultBusy&&!resultItems.length?loading('Ищем фильмы, сериалы и шоу…'):rows.length?rows.slice(page*6,page*6+6).map(resultCard).join(''):`<div class="empty"><h2>${resultError?'Поиск временно недоступен':resultItems.length?'Нет карточек с этими фильтрами':'Пока ничего не найдено'}</h2><p>${resultItems.length?'Выберите «Всё» и «Все страны». Страна известна не у всех карточек.':'Проверьте название или попробуйте поиск по раздачам.'}</p>${btn('results-retry','Повторить поиск','button')}${btn('catalog-settings','Подключить каталоги','button')}</div>`}</div><div class="results-footer">${btn('results-direct','Не нашли? Искать по раздачам','button')}${resultMore?btn('results-more',resultBusy?'Загружаем…':'Загрузить ещё','button',undefined,resultBusy?'disabled':''):''}<span>Карточек: ${rows.length}${resultMore?' · есть ещё':''}</span></div></section>${hints([['OK','открыть карточку'],['Назад','к вводу']])}`;}
async function searchCatalog(text,more=false){
 if(resultBusy&&more)return;
 if(!more){resultQuery=text;resultItems=[];resultKind=searchMode==='movies'?'movie':searchMode==='series'?'series':searchMode==='show'?'show':'all';resultOrigin='all';resultRemotePage=1;resultMore=false;delete focusMemory.results;if(screen!=='results')go('results',true);page=0;}
 resultBusy=true;resultError='';resultWarnings=[];const ticket=++resultTicket,requestedPage=more?resultRemotePage+1:1;render();const waitingFocus=lastFocus;
 try{const response=await rpc('catalog',{query:resultQuery,type:'movie',page:requestedPage});if(ticket!==resultTicket)return;resultItems=F.uniqueMedia(resultItems.concat(response.items||response)).slice(0,600);resultWarnings=response.warnings||[];resultMore=!!response.hasMore&&resultItems.length<600;resultRemotePage=requestedPage;if(response.providers)catalogProviders=response.providers;
 }catch(e){if(ticket===resultTicket)resultError=e.message;}finally{if(ticket===resultTicket){resultBusy=false;if(screen==='results'){if(!more&&lastFocus===waitingFocus&&!findKey(lastFocus)?.closest('.glass-header'))delete focusMemory.results;render();}}}
}
function directSearch(text){if(!text.trim()){openSearch('torrents');return;}movie={id:'',name:text.trim(),searchQuery:true,genres:[]};delete focusMemory.sources;go('sources',true);loadSources();}
function adoptIdentity(value){const m={...value},all=[...Object.values(history).map(r=>r.movie),...Object.values(favorites)],known=all.find(v=>F.sameMedia(v,m));const savedId=F.mediaIds(m).find(id=>Object.keys(seriesProgress).concat(Object.keys(watched)).some(key=>key.startsWith('series:'+id+':')));m.historyId=known?F.contentId(known):savedId||F.contentId(m);for(const [key,f] of Object.entries(favorites))if(F.sameMedia(f,m)){delete favorites[key];favorites[m.id]={...f,...compactMovie(m)};storage.set('favorites',favorites);}return m;}
function metadataLanguageNotice(m){const texts=[m.description||m.name,...(m.videos||[]).slice(0,30).map(v=>v.description||v.title)];if(!texts.some(t=>/[A-Za-z]{3}/.test(t||'')&&!/[А-Яа-яЁё]/.test(t||'')))return '';const connected=catalogProviders.kinopoisk||catalogProviders.tmdb||catalogProviders.github;return `<div class="catalog-language-notice"><span>${connected?'Каталог не вернул русский перевод части описаний.':'Русские описания не подключены. Показан текст исходного каталога.'}</span>${btn('catalog-settings',connected?'Проверить каталоги':'Русские описания','button small','catalog-settings')}</div>`;}
function catalogSettings(){const own=catalogProviders.github;modal('Каталоги фильмов и сериалов',`<p>В подборке Смотрим — российские и зарубежные фильмы и сериалы с русскими карточками. Для неё ключи не нужны.</p><div class="tool-list">${btn('github-refresh','Обновить подборку Смотрим <small>'+(own?esc(own.count)+' карточек · '+esc(new Date(own.updatedAt).toLocaleDateString('ru-RU')):'Проверить GitHub')+'</small>','button')}${btn('catalog-key:kp','Расширенный русский каталог <small>Kinopoisk API Unofficial · '+(catalogProviders.kinopoisk?'Подключён':'Можно добавить личный ключ')+'</small>','button')}${btn('catalog-key:tmdb','Международный каталог <small>TMDB · '+(catalogProviders.tmdb?'Подключён':'Можно добавить личный ключ')+'</small>','button')}${btn('close-overlay','Готово','button primary')}</div>${own?.error?'<p role="status">'+esc(own.error)+'</p>':''}<p class="small-label">При запуске подборка обновляется с GitHub. Без сети остаётся сохранённая версия. Поиск других названий работает через внешние каталоги.</p>`,'catalog-settings');}
async function refreshGithub(force=false){try{const response=await rpc('github-refresh',{force});catalogProviders=response.providers||catalogProviders;if(response.changed){queueCinemaFeed(true);seriesDetails.clear();await refreshCatalog(true);if(screen==='series')await loadSeries(seriesQuery);}if(force){if(tv.querySelector('.overlay')){closeOverlay();catalogSettings();}toast(catalogProviders.github?.error||'Подборка актуальна');}}catch(e){if(force)toast('Не удалось обновить подборку. Сохранённые карточки доступны.');}}
const seasonNumbers=m=>[...new Set([...(m?.seasons||[]).map(s=>s.number),...F.catalogueEpisodes(m).map(v=>v.season)])].filter(Number.isInteger).sort((a,b)=>a-b);
function seriesContinue(m){const r=history['series:'+F.contentId(m)];return r&&!r.completed?btn('series-continue',icon('play')+'Продолжить','button primary','series-continue'):'';}
async function loadSeason(season){movie={...movie,browseSeason:season};const selected=movie,ticket=++seasonTicket;seasonLoading=null;render();focus(findKey('catalog-season:'+season));if(movie.episodeProvider==='kp'||(movie.loadedSeasons||[]).includes(season)||!movie.tmdbId)return;
 seasonLoading=season;detailError='';render();try{const rows=await rpc('series-season',{item:compactMovie(movie),season});if(ticket!==seasonTicket||movie.id!==selected.id||screen!=='series-detail')return;movie={...movie,videos:[...(movie.videos||[]).filter(v=>v.season!==season),...rows],loadedSeasons:[...(movie.loadedSeasons||[]),season]};seriesDetails.set(movie.id,movie);if(!rows.length)detailError='В этом сезоне пока нет серий.';}catch(e){if(ticket===seasonTicket)detailError=e.message;}finally{if(ticket===seasonTicket){seasonLoading=null;if(screen==='series-detail')render();}}}
async function morePopular(series=false){if(catalogMoreBusy)return;catalogMoreBusy=true;render();try{const next=(series?seriesRemotePage:catalogRemotePage)+1,response=await rpc('catalog',{type:series?'series':'movie',page:next});if(series){seriesItems=F.uniqueMedia(seriesItems.concat(response.items||[])).slice(0,600);seriesHasMore=!!response.hasMore&&seriesItems.length<600;seriesRemotePage=next;}else{movies=catalog=F.uniqueMedia(catalog.concat(response.items||[])).slice(0,600);catalogWarnings=response.warnings||[];catalogHasMore=!!response.hasMore&&catalog.length<600;catalogRemotePage=next;}}catch(e){toast(e.message);}finally{catalogMoreBusy=false;if(['catalog','series'].includes(screen))render();}}
function catalogAction(kind,v){
 if(kind==='result-kind'){resultKind=v;page=0;render();focus(findKey(kind+':'+v));return true;}
 if(kind==='result-origin'||kind==='catalog-origin'){if(kind==='result-origin')resultOrigin=nextOrigin(resultOrigin);else catalogOrigin=nextOrigin(catalogOrigin);page=0;render();focus(findKey(kind));return true;}
 if(kind==='results-edit'){query=resultQuery;queryCursor=query.length;back();return true;}
 if(kind==='results-retry'){searchCatalog(resultQuery);return true;}
 if(kind==='results-more'){searchCatalog(resultQuery,true);return true;}
 if(kind==='results-direct'){directSearch(resultQuery);return true;}
 if(kind==='catalog-more'||kind==='series-more'){morePopular(kind==='series-more');return true;}
 if(kind==='catalog-settings'){catalogSettings();return true;}
 if(kind==='github-refresh'){refreshGithub(true);return true;}
 if(kind==='catalog-key'){if(native)Native.input('catalog-'+v);else toast('Подключение каталогов доступно в APK на телевизоре');return true;}
 if(kind==='series-continue'){resumeHistory('series:'+F.contentId(movie));return true;}
 return false;
}

function scheduleHomeFeed(){
 queueCinemaFeed();
 if(!homeFeedReady||!native||!Native.publishHome)return;
 clearTimeout(homeFeedTimer);homeFeedTimer=setTimeout(publishHomeFeed,80);
}
function publishHomeFeed(){
 if(!homeFeedReady||!native||!Native.publishHome)return;
 clearTimeout(homeFeedTimer);
 try{Native.publishHome(JSON.stringify(window.HomeFeed.snapshot({history,channels,favoriteChannels,favoriteOrder},title,safeImage,F.orderedChannels,F.channelKey)));}catch(_){}
}
function openFromHome(item){
 if(item?.kind==='episodes'||item?.kind==='next'){playFeedEpisode(item);return;}
 if(!item)return;
 if(item.kind==='history'){
  if(!history[item.key]){toast('Этого видео уже нет в истории просмотра');return;}
  if(playing&&playing.historyKey===item.key&&!playError){screen='player';render();showControls();return;}
  if(playing)persistProgress(playState.position);
  stack=[];screen='home';resumeHistory(item.key);return;
 }
 if(item.kind==='channels'){
  const selected=channels.find(c=>F.channelKey(c)===item.key);
  if(!selected){openFromHome({kind:'tv'});toast('Канал больше не доступен. Выберите другой в списке.');return;}
  if(playing?.kind==='live'&&playing.url===selected.url&&!playError){screen='player';render();showControls();return;}
  if(playing)persistProgress(playState.position);
  stack=[];screen='home';channel=channels.indexOf(selected);start({kind:'live',url:selected.url,title:selected.name,channel:selected});return;
 }
 if(item.kind==='tv'){if(playing){persistProgress(playState.position);Native.command('stop');playing=null;playState={};}go('tv');}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)publishHomeFeed();});


applyReadability();
function resize(){const scale=Math.min(innerWidth/1920,innerHeight/1080);wrap.style.width=1920*scale+'px';wrap.style.height=1080*scale+'px';tv.style.transform=`scale(${scale})`;}

/* Home library: one visible row, persistent order, no background account. */
const C=window.Cinema;
const shelfNames={recent:'Продолжить просмотр',newEpisodes:'Новые серии',later:'Смотреть позже',released:'Новинки в моём качестве',evening:'На вечер',similar:'По вашим просмотрам',sets:'Коллекции',fresh:'Недавно добавили',shows:'Мои подписки'};
const cinemaOptions={smart:true,rescue:true,preload:true,night:false,trailers:true,...storage.get('cinemaOptions',{})};
const later=storage.get('watchLater',{}),subscriptions=storage.get('subscriptions',{}),peopleIndex=storage.get('peopleIndex',{}),voices=storage.get('studios',{});
let order=[...new Set([...storage.get('shelfOrder',[]),...Object.keys(shelfNames)])].filter(k=>Object.hasOwnProperty.call(shelfNames,k));
const hidden=new Set(storage.get('hiddenShelves',[]));
let feed=storage.get('cinemaFeed',{}),shelfIndex=0,rows=[],feedTicket=0,feedTimer,feedPlan='';
function queueCinemaFeed(force=false){
 if(!native||!homeFeedReady)return;
 const payload={plans:C.plans(historyRows(true),subscriptions).slice(0,75),quality:preferences.quality};
 const signature=JSON.stringify(payload);
 if(!force&&signature===feedPlan)return;
 feedPlan=signature;const ticket=++feedTicket;
 clearTimeout(feedTimer);
 feedTimer=setTimeout(async()=>{
  try{
   const value=await rpc('cinema-feed',payload);
   if(ticket!==feedTicket||!Array.isArray(value?.updates))return;
   feed=value;storage.set('cinemaFeed',feed);
   if(screen==='home'&&!tv.querySelector('.overlay')&&!document.activeElement?.closest('.recent-strip'))render();
  }catch(_){if(ticket===feedTicket)feedPlan='';}
 },350);
}
function indexPeople(id,ids){
 if(!ids.length)return;
 peopleIndex[id]=[...new Set([...(peopleIndex[id]||[]),...ids])].slice(0,20);
 if(Object.keys(peopleIndex).length>600)delete peopleIndex[Object.keys(peopleIndex)[0]];
}
function cardById(id){
 return [...movies,...seriesItems,...Object.values(later),...Object.values(subscriptions),...Object.values(history).map(r=>r.movie)].find(m=>m?.id===id);
}
function episodeRows(list){
 return (list||[]).map(e=>({movie:cardById(e.id),episode:'Сезон '+e.season+' · Серия '+e.episode,target:e})).filter(r=>r.movie);
}
function buildRows(recent,m){
 const records=historyRows(true),similar=C.recommendations(movies,records,peopleIndex);
 const seen=new Set(records.map(r=>r.movie?.id));
 const evening=[...new Set([...similar.items,...movies])].filter(v=>!seen.has(v.id)&&+v.imdbRating>=6.5);
 const offset=Math.floor(Date.now()/86400000)%Math.max(1,evening.length);
 const cards=list=>list.filter(Boolean).map(movie=>({movie}));
 const contents={
  recent:recent.slice(1).concat(episodeRows(feed.next)),newEpisodes:episodeRows(feed.updates),
  later:cards(Object.values(later).reverse()),shows:cards(Object.values(subscriptions).reverse()),
  released:cards((feed.films||[]).map(cardById)),fresh:cards(movies.filter(v=>v.id!==m.id)),
  evening:cards(evening.slice(offset).concat(evening.slice(0,offset)).slice(0,3)),similar:cards(similar.items)
 };
 rows=[];
 for(const k of order){
  if(hidden.has(k))continue;
  if(k==='sets'){
   for(const g of C.collections(movies))rows.push({name:g.name+' · по году выхода',list:cards(g.items)});
  }else if(contents[k].length){
   const name=k==='similar'?'Потому что вы смотрели «'+title(similar.reference)+'»':shelfNames[k];
   rows.push({name,list:contents[k]});
  }
 }
 if(!rows.length)rows=[{name:'Моя главная',list:[]}];
 shelfIndex=Math.min(shelfIndex,rows.length-1);
}
function shelfMarkup(){
 const {name,list}=rows[shelfIndex];
 return `<div class="shelf-heading"><h2>${esc(name)}</h2>
  ${rows.length>1?btn('next-row',(shelfIndex+1)+' / '+rows.length+'　↓','shelf-action','next-row','aria-label="Следующая подборка"'):''}
  ${btn('shelf-options','Подборки','shelf-action')}
  ${channels.length?btn('spot-live',icon('tv')+'Эфир','shelf-action'):''}${btn('history','Вся история'+icon('arrow'),'shelf-action')}</div>
  <div class="recent-strip">${list.map((r,i)=>{
   const a=r.url?'resume:'+r.key:r.target?'shelf-episode:'+i:'shelf-card:'+r.movie.id;
   return btn(a,`${artworkFor(r.movie)}<span class="shelf-caption">${esc(title(r.movie))}${r.episode?`<small>${esc(r.episode)}</small>`:''}</span>${viewingProgress(r)}`,'recent-card','recent-'+(r.key||r.movie.id),'data-film="'+esc(r.movie.id)+'"');
  }).join('')}</div>`;
}
function changeShelf(delta){
 if(!rows.length)return;
 shelfIndex=(shelfIndex+delta+rows.length)%rows.length;
 tv.querySelector('.recent-shelf').innerHTML=shelfMarkup();
 focus(tv.querySelector('.recent-card')||findKey('shelf-options'));
}
function shelfSettings(key){
 const list=order.map((k,i)=>`<div class="shelf-edit">
  ${btn('hide-row:'+k,(hidden.has(k)?'○　':'✓　')+shelfNames[k],'button')}
  ${btn('raise-row:'+k,'↑','button',undefined,i?'aria-label="Выше"':'disabled')}
  ${btn('lower-row:'+k,'↓','button',undefined,i<order.length-1?'aria-label="Ниже"':'disabled')}</div>`).join('');
 modal('Подборки',`<p>OK — показать или скрыть. Стрелки справа меняют порядок.</p><div class="tool-list scroll">${list}</div>`,'shelf-options');
 if(key)focus(findKey(key));
}
const optionNames={smart:'Смотреть сразу',rescue:'Сменить раздачу при зависании',preload:'Загружать начало следующей серии',night:'Ночной звук',trailers:'Трейлеры без звука'};
function viewingSettings(key){
 modal('Удобство просмотра','<div class="tool-list scroll">'+Object.entries(optionNames).map(([k,label])=>btn('cinema-option:'+k,label+' · '+(cinemaOptions[k]?'Вкл':'Выкл'),'button')).join('')+'</div>','view-settings');
 if(key)focus(findKey(key));
}
function playFeedEpisode(e){
 const m=cardById(e.id);
 if(!m||m.type!=='series'){toast('Обновите каталог сериалов');return;}
 const selectedEpisode={season:e.season,episode:e.episode};
 movie=adoptIdentity({...m,selectedEpisode,browseSeason:e.season});delete focusMemory.sources;go('sources',true);loadSources(false,true);
}
function cinemaAction(kind,v){
 switch(kind){
 case 'shelf-card':{const m=cardById(v);if(m)openMediaDetail(m);break;}
 case 'shelf-episode':playFeedEpisode(rows[shelfIndex].list[+v].target);break;
 case 'next-row':changeShelf(1);break;
 case 'shelf-options':shelfSettings();break;
 case 'hide-row':case 'raise-row':case 'lower-row':{
  const i=order.indexOf(v),j=i+(kind==='raise-row'?-1:1);
  if(kind==='hide-row'){
   if(hidden.has(v))hidden.delete(v);else if(hidden.size<order.length-1)hidden.add(v);else{toast('Оставьте хотя бы одну подборку');break;}
  }else if(order[j])[order[i],order[j]]=[order[j],order[i]];
  storage.set('shelfOrder',order);storage.set('hiddenShelves',[...hidden]);shelfIndex=0;
  render();shelfSettings((kind!=='hide-row'&&(j===0||j===order.length-1)?'hide-row':kind)+':'+v);break;
 }
 case 'view-settings':viewingSettings();break;
 case 'night-audio':case 'cinema-option':{
  if(kind==='night-audio')v='night';
  cinemaOptions[v]=!cinemaOptions[v];storage.set('cinemaOptions',cinemaOptions);
  if(v==='night'&&native)Native.command('night:'+(cinemaOptions.night?'on':'off'));
  if(kind==='night-audio'){playerTools();focus(findKey(kind));}else viewingSettings(kind+':'+v);
  break;
 }
 case 'later':case 'follow':{
  const follow=kind==='follow',set=follow?subscriptions:later,id=movie.id;
  if(set[id])delete set[id];else{
   const {sources:links,...card}=compactMovie(movie);
   const known=follow?F.catalogueEpisodes(movie).filter(e=>!F.futureEpisode(e)&&(!Array.isArray(links)||links.some(s=>s.audioLanguage==='ru'&&C.eligible({...s,catalogSource:true},e)))):[];
   set[id]={...card,after:Math.max(0,...known.map(C.number))};
  }
  storage.set(follow?'subscriptions':'watchLater',set);
  if(follow)queueCinemaFeed(true);
  render();focus(findKey(kind));toast(set[id]?(follow?'Сообщим о новых сериях на главной':'Добавлено в «Смотреть позже»'):'Убрано из списка');break;
 }
 case 'smart-watch':go('sources',true);loadSources(false,true);break;
 case 'smart-movie':openMovie(v,'smart');break;
 default:return false;
 }
 return true;
}
let clipTimer,clipShown=false;
function stopClip(){
 clearTimeout(clipTimer);if(clipShown){Native.previewTrailer?.('');clipShown=false;}
}
function highlightFilm(el){
 const strip=el.closest('.recent-strip');
 if(strip){
  const x=el.offsetLeft-strip.offsetLeft;
  if(x<strip.scrollLeft)strip.scrollLeft=x;
  else if(x+el.offsetWidth>strip.scrollLeft+strip.clientWidth)strip.scrollLeft=x+el.offsetWidth-strip.clientWidth;
 }
 const id=el.dataset.film;
 const row=strip?rows[shelfIndex]?.list[Array.from(strip.children).indexOf(el)]:null;
 const m=row?.movie||(id?cardById(id):screen==='home'&&!el.closest('.overlay')?spotlight().item:null);
 if(screen==='home'&&m){
  const bg=tv.querySelector('.cinema-bg');
  if(bg&&bg.dataset.film!==m.id){bg.dataset.film=m.id;bg.innerHTML=artworkFor(m);}
  const hero=tv.querySelector('.spotlight');
  tv.querySelector('.shelf-spot')?.remove();
  if(hero)hero.classList.toggle('browse-row',!!row);
  if(hero&&row){
   const label=row.episode||rows[shelfIndex].name;
   hero.insertAdjacentHTML('afterend',`<section class="spotlight shelf-spot">
    <div class="kicker">${esc(label)}</div>
    <h1 class="${title(m).length>27?'long-title':''}">${esc(title(m))}</h1>
    <div class="spot-meta">${filmInfo(m)}${m.imdbRating?`<b>★ ${esc(m.imdbRating)}</b>`:''}</div>
    <p>${esc(m.description||'')}</p>
    ${row.url?`<div class="spot-progress">${viewingProgress(row)}${esc(remaining(row))}</div>`:''}
   </section>`);
  }
 }
 if(el.dataset.historyIndex!==undefined){const film=history[el.dataset.action.slice('history-item:'.length)]?.movie,bg=tv.querySelector('.catalog-backdrop');if(film&&bg)bg.innerHTML=artworkFor(film);}
 if(id&&m&&el.closest('.library-grid')){
  let bg=tv.querySelector('.catalog-backdrop');
  if(!bg){bg=document.createElement('div');bg.className='catalog-backdrop';tv.prepend(bg);}
  bg.innerHTML=artworkFor(m);
 }
 if(!m||screen!=='home'||!el.closest('.spot-actions,.recent-strip')||playing||!native||!Native.previewTrailer||readability.motion||!cinemaOptions.trailers||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 clipTimer=setTimeout(async()=>{
  const ready=()=>el.isConnected&&document.activeElement===el&&!playing&&!document.hidden&&!tv.querySelector('.overlay');
  if(!ready())return;
  try{
   const clip=trailers(m)[0]||feed.clips?.[m.id]||trailers(await rpc('detail',{item:compactMovie(m),id:m.id}))[0];
   if(clip&&ready()){clipShown=true;Native.previewTrailer(clip);}
  }catch(_){}
 },4000);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopClip();});

const providerScores=storage.get('providerScores',{});
function recordSource(state,success){
 const id=C.key(state.item.url);
 const label=state.pool.find(s=>C.key(s.magnet)===id)?.source;
 if(!label||label.length>100)return;
 const name=label.replace(/^Подборка · /,'');
 providerScores[name]=Math.min(3,Math.max(-3,(Number(providerScores[name])||0)+(success?1:-2)));
 storage.set('providerScores',providerScores);
}
let rescue=null,thumbnailTimer;
function pickSource(items,m,tried=new Set()){
 if(!m||m.searchQuery||String(m.id).startsWith('torrent:'))return;
 const candidates=m.selectedEpisode?F.episodeSources(items,m.selectedEpisode,preferences):F.rankedSources(items,preferences);
 return C.choose(candidates,m.selectedEpisode,preferences,voices[m.id],tried,F.audioLanguages,providerScores);
}
function monitorPlayback(prior){
 stopClip();
 const item=playing;
 rescue=null;
 if(item?.kind!=='torrent')return;
 const state=rescue={item,tried:prior?.tried||new Set(),stall:{},retries:prior?.retries||0,offline:navigator.onLine===false};
 state.tried.add(C.key(item.url));
 const m=state.media={...(item.sourceMovie||item.movie),selectedEpisode:item.seriesEpisode||null};
 state.pool=playerSources?.items||[];
 if(!cinemaOptions.rescue||!m.id||m.searchQuery||String(m.id).startsWith('torrent:')||!native)return;
 // Live search also refreshes stale seed counts on curated magnets.
 state.lookup=(async()=>{
  if(!state.pool.length)try{const local=await findSources(m);if(rescue!==state)return;state.pool=local.items;if(!local.curated){if(!tv.querySelector('.overlay'))playerSources=local;if(playError&&!state.busy)setTimeout(()=>recover(state),0);return;}}catch(_){}
  if(rescue!==state)return;
  try{
   const fresh=await findSources(m,true);
   if(rescue!==state)return;
   state.pool=C.merge(state.pool,fresh.items);
  }catch(_){}
  if(rescue===state&&playing===item&&!tv.querySelector('.overlay')){
   playerSources={...playerSources,items:state.pool};
   if(state.ready)playbackReady();
   if(playError&&!state.busy)setTimeout(()=>recover(state),0);
  }
 })();
}
function playbackReady(){
 const state=rescue;
 if(!state||!playing||state.item!==playing)return;
 const found=[...(playerSources?.items||[]),...(state.pool||[])].find(s=>C.key(s.magnet)===C.key(playing.url));
 const name=C.studio(found);
 if(name&&playing.seriesEpisode&&playing.movie?.id){voices[playing.movie.id]=name;storage.set('studios',voices);}
}
function canRescue(state){
 return !!state&&state===rescue&&playing===state.item&&screen==='player'&&cinemaOptions.rescue&&!document.hidden&&
  !playing.completed&&(playState.playWhenReady??!playing.paused)&&!awaitingFile&&!tv.querySelector('.overlay')&&seekPreview===null;
}
async function recover(state,reconnect=false){
 if(!canRescue(state)||state.busy||state.offline||state.tried.size>3)return;
 state.busy=true;
 try{
  if(!reconnect&&state.lookup)await Promise.race([state.lookup,new Promise(resolve=>setTimeout(resolve,3000))]);
  if(!canRescue(state)||state.offline||(!reconnect&&!playError&&!state.stall.since))return;
  const source=!reconnect&&pickSource(state.pool||[],state.media,state.tried);
  if(!source&&(!reconnect||state.retries>=1)){state.stall={};return;}
  if(!source)state.retries++;else recordSource(state,false);
  const item=F.switchSource(playing,source||{magnet:playing.url},{...playState,position:playState.position||playing.position,playWhenReady:true});
  if(!source)item.fileIndex=playing.fileIndex;
  if(state.pool?.length)playerSources={...playerSources,items:state.pool};
  replacePlayback(item,state);
  toast(source?'Сменили раздачу · продолжаем с '+time(item.position):'Сеть восстановлена · продолжаем просмотр');
 }finally{state.busy=false;}
}
function connectionChanged(online){
 const state=rescue;if(!state)return;
 const wasOffline=state.offline;state.offline=!online;
 if(online&&wasOffline){
  state.retries=0;
  setTimeout(()=>{if(state===rescue&&(playError||playState.loading))recover(state,true);},2200);
 }
}
window.addEventListener('offline',()=>connectionChanged(false));
window.addEventListener('online',()=>connectionChanged(true));
function watchPlayback(data){
 const s=rescue;if(!s||s.item!==playing)return;
 const now=Date.now(),seconds=F.bufferAhead(data);
 if(data.playing&&!s.ready){s.ready=now;playbackReady();}
 if(data.playing&&s.ready&&!s.rated&&now-s.ready>30000){s.rated=true;recordSource(s,true);}
 s.stall=canRescue(s)?C.stalled(data,s.stall,seconds,now):{};
 if(s.stall.since&&now-s.stall.since>=(data.preparing?35000:18000))recover(s);
 if(!s.warmed&&cinemaOptions.preload&&autoplayEnabled()&&!sleepState.episode&&data.playing&&
    data.duration>0&&data.duration-data.position<=180000&&seconds>=8){
  const option=nextOption();
  if(option?.file&&!option.ambiguous&&!nextUp.canceled){s.warmed=true;if(native)Native.command('preload:'+option.file.index);}
 }
}
function requestThumbnail(){
 clearTimeout(thumbnailTimer);
 const item=playing,target=seekPreview;
 thumbnailTimer=setTimeout(()=>{if(native&&playing===item&&target===seekPreview)Native.command('thumbnail:'+target);},260);
}
function showThumbnail(data){
 const box=document.getElementById('seek-preview');
 if(!box||seekPreview!==data.target||!data.jpeg)return;
 const img=document.createElement('img');img.className='seek-frame';img.alt='';img.src='data:image/jpeg;base64,'+data.jpeg;
 box.querySelector('img')?.remove();box.prepend(img);
}

window.addEventListener('resize',resize);resize();render();bootstrap();
setInterval(updateClocks,1000);
document.addEventListener('visibilitychange',updateClocks);
setInterval(()=>{if(screen==='tv'&&!tv.querySelector('.overlay')){refreshProgrammes();if(native&&Date.now()-epgRequested>6*3600000)loadGuide();}},30000);
})();
