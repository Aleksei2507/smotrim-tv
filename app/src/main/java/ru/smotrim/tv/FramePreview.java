package ru.smotrim.tv;

import android.graphics.Bitmap;
import android.media.MediaDataSource;
import android.media.MediaMetadataRetriever;
import android.os.SystemClock;
import android.util.Base64;
import java.io.*;

/** Keep seek thumbnails optional on poorly indexed files, slow disks or busy peers. */
final class FramePreview extends MediaDataSource {
    private final TorrentEngine engine;
    private final int file;
    private final long size;
    private final long deadline=SystemClock.elapsedRealtime()+3500;
    private int remaining=4*1024*1024;
    private volatile boolean closed;
    FramePreview(TorrentEngine engine,int file,long size){this.engine=engine;this.file=file;this.size=size;}
    @Override public long getSize(){return size;}
    @Override public void close(){closed=true;}
    @Override public int readAt(long pos,byte[] bytes,int off,int len)throws IOException{
        if(pos>=size)return -1;
        if(len==0)return 0;
        if(closed||remaining<=0||SystemClock.elapsedRealtime()>deadline)throw new IOException("Preview budget exceeded");
        int take=(int)Math.min(Math.min(Math.min(len,remaining),512*1024),size-pos);
        remaining-=take;
        return engine.auxiliaryRead(file,pos,bytes,off,take,850);
    }
    String jpeg(long ms)throws IOException{
        MediaMetadataRetriever metadata=new MediaMetadataRetriever();
        Bitmap bitmap=null;
        try{
            metadata.setDataSource(this);
            bitmap=metadata.getScaledFrameAtTime(ms*1000,MediaMetadataRetriever.OPTION_CLOSEST_SYNC,272,153);
            if(bitmap==null)return null;
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            if(!bitmap.compress(Bitmap.CompressFormat.JPEG,76,out))return null;
            return Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);
        }finally{
            if(bitmap!=null)bitmap.recycle();
            close();metadata.release();
        }
    }
}
