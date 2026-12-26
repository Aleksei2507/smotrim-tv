package ru.smotrim.tv;

import android.content.*;
import org.json.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.io.*;
import java.time.LocalDate;
import java.nio.charset.StandardCharsets;

/** Private watch state stays in this app. The launcher sees only a title and opaque action. */
final class CinemaLibrary {
    private static GithubCatalog instance;
    private static final ExecutorService worker=Executors.newSingleThreadExecutor();
    private static final AtomicBoolean busy=new AtomicBoolean();
    private static volatile long lastCheck;
    static synchronized GithubCatalog catalog(Context context)throws IOException {
        Context app=context.getApplicationContext();
        if(instance==null)instance=new GithubCatalog(new File(app.getFilesDir(),"github-catalog"),path->{
            try(InputStream in=app.getAssets().open("catalog/v1/"+path);ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] buf=new byte[16384];int n;
                while((n=in.read(buf))!=-1)out.write(buf,0,n);
                return out.toByteArray();
            }
        });
        return instance;
    }
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences("cinema",Context.MODE_PRIVATE);}
    static JSONArray rows(Context c,String kind){
        try{return new JSONArray(prefs(c).getString(kind.equals("next")?"next":"updates","[]"));}catch(Exception ignored){return new JSONArray();}
    }
    static void refreshLater(Context context){
        Context app=context.getApplicationContext();
        if(System.currentTimeMillis()-lastCheck<900000||!busy.compareAndSet(false,true))return;
        worker.execute(()->{
            try{
                GithubCatalog catalog=catalog(app);catalog.refresh(false);
                long cutoff=System.currentTimeMillis()-30L*86400000;
                catalog.prune(cutoff);
                File[] old=new File(app.getCacheDir(),"people-catalog").listFiles();
                if(old!=null)for(File f:old)if(f.getName().endsWith(".json")&&f.lastModified()<cutoff)f.delete();
                String request=prefs(app).getString("request",null);
                if(request!=null)compute(app,catalog,new JSONObject(request),true);
                lastCheck=System.currentTimeMillis();
            }catch(Exception ignored){/* Keep offline choices on transient failures. */}
            finally{busy.set(false);}
        });
    }
    static boolean supports(JSONObject card,String quality,int season,int episode){
        JSONArray sources=card.optJSONArray("sources");
        if(sources==null)return false;
        for(int i=0;i<sources.length();i++){
            JSONObject s=sources.optJSONObject(i);
            if(s==null||!"ru".equals(s.optString("audioLanguage"))||s.optString("magnet").isEmpty())continue;
            String q=s.optString("quality").toLowerCase(java.util.Locale.ROOT).replace("4k","2160");
            if(!"auto".equals(quality)&&!q.contains(quality))continue;
            if(season<0)return true;
            if(s.optInt("season",-1)!=season)continue;
            int one=s.optInt("episode");
            if(one>0?one==episode:s.optInt("episodeFrom")>0&&s.optInt("episodeFrom")<=episode&&s.optInt("episodeTo")>=episode)return true;
        }
        return false;
    }
    static JSONObject episode(JSONObject card,int after,boolean first,String today)throws Exception{
        JSONArray videos=card.optJSONArray("videos");
        if(videos==null||first&&after<=0)return null;
        int closest=first?Integer.MAX_VALUE:after;
        JSONObject best=null;
        for(int i=0;i<videos.length();i++){
            JSONObject e=videos.optJSONObject(i);if(e==null)continue;
            int season=e.optInt("season"),episode=e.optInt("episode"),n=100000*season+episode;
            String day=e.optString("released");
            if(season<1||episode<1||n<=after||(day.length()>=10&&day.substring(0,10).compareTo(today)>0))continue;
            if(first?n>=closest:n<=closest)continue;
            // Do not jump over a missing intervening episode on the Continue row.
            if(!first&&!supports(card,"auto",season,episode))continue;
            best=e;closest=n;
        }
        if(best==null)return null;
        int season=best.getInt("season"),episode=best.getInt("episode");
        if(first&&!supports(card,"auto",season,episode))return null;
        return new JSONObject().put("id",card.getString("id")).put("season",season).put("episode",episode)
                .put("key",card.getString("id")+":"+season+":"+episode).put("title",card.getString("name"))
                .put("subtitle","Сезон "+season+" · Серия "+episode);
    }
    static JSONObject request(Context context,JSONObject request,java.util.function.Consumer<JSONObject> updated)throws Exception{
        Context app=context.getApplicationContext();
        String signature=request.toString();
        SharedPreferences store=prefs(app);
        store.edit().putString("request",signature).apply();
        GithubCatalog source=catalog(app);
        JSONObject result=compute(app,source,request,false);
        String revision=source.state().optString("revision");
        // Resolve changed cards in the background. Reopening the same shelf must not repeat lookups.
        String token=HomeFeed.hash(signature+revision);
        if(!token.equals(store.getString("lastPlan",""))||System.currentTimeMillis()-store.getLong("planTime",0)>900000){
            store.edit().putString("lastPlan",token).putLong("planTime",System.currentTimeMillis()).apply();
            worker.execute(()->{
                if(!signature.equals(store.getString("request","")))return;
                try{
                    JSONObject value=compute(app,source,request,true);
                    if(!value.toString().equals(result.toString())&&signature.equals(store.getString("request","")))
                        updated.accept(new JSONObject().put("signature",signature).put("value",value));
                }catch(Exception ignored){}
            });
        }
        return result;
    }
    private static JSONObject compute(Context context,GithubCatalog catalog,JSONObject request,boolean fetch)throws Exception{
        JSONArray plans=request.optJSONArray("plans"),updates=new JSONArray(),next=new JSONArray(),films=new JSONArray();
        JSONObject clips=new JSONObject();
        String today=LocalDate.now().toString();
        int seriesBudget=8;
        if(plans!=null)for(int i=0;i<plans.length()&&i<75;i++){
            JSONObject plan=plans.optJSONObject(i);if(plan==null||!catalog.contains(plan))continue;
            JSONObject card=catalog.localCard(plan);
            if(card==null&&fetch&&seriesBudget>0){seriesBudget--;try{card=catalog.detail(plan);}catch(Exception ignored){}}
            if(card==null||!"series".equals(card.optString("type")))continue;
            JSONObject newest=episode(card,plan.optInt("after"),false,today);
            if(newest!=null)updates.put(newest.put("id",plan.getString("id")).put("subscribed",plan.optBoolean("subscribed")));
            JSONObject following=episode(card,plan.optInt("next"),true,today);
            if(following!=null)next.put(following.put("id",plan.getString("id")));
        }
        JSONArray movies=catalog.items("","movie");
        int budget=fetch?4:0;
        for(int i=0;i<movies.length()&&i<40;i++){
            JSONObject row=movies.getJSONObject(i),card=catalog.localCard(row);
            if(card==null&&budget>0){budget--;try{card=catalog.detail(row);}catch(Exception ignored){}}
            if(card==null)continue;
            if(supports(card,request.optString("quality","auto"),-1,0))films.put(row.getString("id"));
            JSONArray trailers=card.optJSONArray("trailers");
            if(trailers!=null)for(int j=0;j<trailers.length();j++){
                JSONObject trailer=trailers.optJSONObject(j);if(trailer==null)continue;
                String id=trailer.optString("source",trailer.optString("ytId"));
                if(id.matches("[A-Za-z0-9_-]{11}")&&"Trailer".equals(trailer.optString("type","Trailer"))){clips.put(row.getString("id"),id);break;}
            }
        }
        SharedPreferences store=prefs(context);
        synchronized(CinemaLibrary.class){
            if(request.toString().equals(store.getString("request",""))&&(!updates.toString().equals(store.getString("updates","[]"))||
                    !next.toString().equals(store.getString("next","[]")))){
                store.edit().putString("updates",updates.toString()).putString("next",next.toString()).apply();
                context.getContentResolver().notifyChange(HomeFeed.URI,null);
            }
        }
        return new JSONObject().put("updates",updates).put("next",next).put("films",films).put("clips",clips);
    }
}
