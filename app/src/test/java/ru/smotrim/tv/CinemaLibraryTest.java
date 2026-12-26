package ru.smotrim.tv;
import org.json.*;
import org.junit.Test;
import static org.junit.Assert.*;

public class CinemaLibraryTest {
    private JSONObject card() throws Exception {
        JSONArray videos=new JSONArray();
        for(int i:new int[]{7,4,6,5})videos.put(new JSONObject().put("season",2).put("episode",i)
            .put("released",i==7?"2027-01-01":"2026-02-01"));
        JSONObject source=new JSONObject().put("magnet","local").put("audioLanguage","ru").put("quality","4K")
            .put("season",2).put("episodeFrom",4).put("episodeTo",7);
        return new JSONObject().put("id","tt1234567").put("name","Test").put("videos",videos).put("sources",new JSONArray().put(source));
    }
    @Test public void qualityAndAudioAreBothRequired()throws Exception{
        JSONObject c=card();
        assertTrue(CinemaLibrary.supports(c,"2160",2,4));
        assertFalse(CinemaLibrary.supports(c,"1080",2,4));
        assertFalse(CinemaLibrary.supports(c,"auto",2,3));
        c.getJSONArray("sources").getJSONObject(0).put("audioLanguage","en");
        assertFalse(CinemaLibrary.supports(c,"auto",2,4));
    }
    @Test public void nextIsNotNewestAndNoFutureEpisodeOrMagnetLeaks()throws Exception{
        JSONObject c=card();String today="2026-10-10";
        JSONObject next=CinemaLibrary.episode(c,200004,true,today);
        JSONObject newest=CinemaLibrary.episode(c,200004,false,today);
        assertEquals(5,next.getInt("episode"));assertEquals(6,newest.getInt("episode"));
        assertFalse(newest.has("sources"));assertFalse(newest.has("magnet"));
        assertNull(CinemaLibrary.episode(c,200006,false,today));
        c.getJSONArray("sources").getJSONObject(0).put("episodeFrom",6);
        assertNull(CinemaLibrary.episode(c,200004,true,today));
    }
}
