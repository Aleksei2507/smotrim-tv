/* Playback and shelf decisions are independent of the TV DOM. */
(function(root){
'use strict';
const key=url=>String(url||'').match(/btih:([a-z0-9]+)/i)?.[1].toLowerCase()||url;
const studio=s=>[s?.studio,s?.voice,s?.title].join(' ').match(/lostfilm|кубик в кубе|novafilm|newstudio|hdrezka|базелевс|alexfilm|tvshows|байбако|baibako|лостфильм|дубляж|кравец|red head sound|jaskier|амедиа|amediateka|le[- ]doyen/i)?.[0].toLowerCase()||'';
function eligible(s,episode){
 if(!s.magnet||s.seeds===0)return false;
 if(!episode)return !s.episode&&!s.season;
 if(!s.catalogSource)return s.episodeScope===0;
 if(s.season!==episode.season)return false;
 return s.episode>0?s.episode===episode.episode:s.episodeFrom>0&&s.episodeFrom<=episode.episode&&s.episodeTo>=episode.episode;
}
// Preserve provider order on a tie. Never change language to rescue a stalled stream.
function choose(items,episode,prefs,preferred,tried,audio,providers={}){
 const language=prefs.language==='auto'?'':String(prefs.language||'').split('-')[0];
 const quality=s=>String(s.quality||'').replace(/4k/i,'2160');
 const matches=items.filter(s=>eligible(s,episode)&&!tried.has(key(s.magnet))&&(!language||audio(s).includes(language)));
 const score=s=>(preferred&&studio(s)===preferred?24:0)+(s.catalogSource?4:0)+
  (prefs.quality!=='auto'&&quality(s).includes(prefs.quality)?8:0)+(s.seeds>0?2:0)+
   (Number(providers[String(s.source||'').replace(/^Подборка · /,'')])||0);
 return matches.sort((a,b)=>score(b)-score(a))[0];
}
function merge(saved,live){
 const fresh=new Map(live.map(s=>[key(s.magnet),s]));
 const out=saved.map(s=>{
  const id=key(s.magnet),r=fresh.get(id);fresh.delete(id);
  return r?{...s,seeds:r.seeds??s.seeds,studio:studio(r)||studio(s)}:s;
 });
 return out.concat([...fresh.values()]);
}
function stalled(state,previous,seconds,now){
 if(!state.loading||state.playWhenReady===false||state.playing||seconds>1.5||
    Math.abs(state.position-previous.position)>1000)return {position:state.position,since:0};
 return {position:state.position,since:previous.since||now};
}
function recap(data,query,features){
 if(!features.segmentsMatch(data,query))return null;
 const part=features.verifiedSegment(data.recap||data.previously_on,360000);
 return part&&part.start<600000?{...part,recap:true}:null;
}
const number=e=>(+e?.season||0)*100000+(+e?.episode||0);
function plans(history,subscriptions){
 const plans=new Map(Object.values(subscriptions).map(m=>[m.id,{id:m.id,after:m.after,subscribed:true}]));
 for(const h of history){
  const m=h.movie;
  if(!m?.id||m.type!=='series'||!h.seriesEpisode)continue;
  const old=plans.get(m.id)||{id:m.id};
  plans.set(m.id,{...old,after:Math.max(old.after||0,number(h.seriesEpisode)),next:h.completed?number(h.seriesEpisode):0});
 }
 return [...plans.values()];
}
function recommendations(items,history,people){
 const seen=new Set(history.map(r=>r.movie?.id));
 const reference=history.map(r=>r.movie).find(m=>m?.genres?.length||people[m?.id]?.length);
 if(!reference)return {items:[]};
 const score=new Map();
 for(const [index,r] of history.slice(0,12).entries()){
  if(!r.movie)continue;
  const genres=new Set(r.movie.genres||[]),actors=new Set(people[r.movie.id]||[]);
  for(const item of items){
   if(seen.has(item.id))continue;
   const value=(item.genres||[]).filter(g=>genres.has(g)).length+
    4*(people[item.id]||[]).filter(a=>actors.has(a)).length;
   if(value)score.set(item,(score.get(item)||0)+value/(1+index));
  }
 }
 return {reference,items:[...score.keys()].sort((a,b)=>score.get(b)-score.get(a)).slice(0,16)};
}
function collections(items){
 const groups=[['Дюна',/^(дюна|dune)(?:$|[ :])/i],['Гарри Поттер',/гарри поттер|harry potter|фантастические твари/i],
  ['Marvel',/мстители|человек[- ]паук|железный человек|первый мститель|стражи галактики|чёрная пантера|доктор стрэндж|marvel|avengers|spider-man|^тор(?:$|:)/i],
  ['Король Лев',/король лев|lion king/i],['Звёздные войны',/зв[её]здные войны|star wars/i],
  ['Властелин колец',/властелин колец|хоббит|lord of the rings/i],['Джон Уик',/джон уик|john wick/i]];
 const year=m=>parseInt(m.year||m.releaseInfo)||9999;
 return groups.map(([name,re])=>({name,items:items.filter(m=>[m.name,m.originalName,m.title,...(m.aliases||[])].some(n=>n&&re.test(n))).sort((a,b)=>year(a)-year(b))})).filter(g=>g.items.length>1);
}
const api={key,studio,eligible,choose,merge,stalled,recap,number,plans,recommendations,collections};
if(typeof module!=='undefined')module.exports=api;else root.Cinema=api;
})(globalThis);
