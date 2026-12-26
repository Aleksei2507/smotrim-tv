package ru.smotrim.tv;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import java.io.ByteArrayInputStream;
import java.io.EOFException;
import java.io.File;
import java.io.IOException;
import java.io.InterruptedIOException;
import java.lang.reflect.Field;
import java.net.SocketTimeoutException;
import java.util.concurrent.atomic.AtomicInteger;
import static org.junit.Assert.*;

public class TorrentRecoveryTest {
    private final TorrentEngine engine=new TorrentEngine(new File("unused"));

    @Test public void temporaryTimeoutDoesNotDiscardLaterMetadata()throws Exception{
        JSONObject ready=new JSONObject().put("file_stats",new JSONArray().put(new JSONObject()));
        AtomicInteger requests=new AtomicInteger();
        JSONObject result=engine.awaitMetadata(new JSONObject(),10000,timeout->{
            assertTrue(timeout>0&&timeout<=5000);
            if(requests.getAndIncrement()==0)throw new SocketTimeoutException();
            return ready;
        });
        assertSame(ready,result);
        assertEquals(2,requests.get());
    }

    @Test public void pollFailureAndCancellationAreNotRetried(){
        IOException failure=new IOException("HTTP 403");
        assertSame(failure,assertThrows(IOException.class,()->engine.awaitMetadata(new JSONObject(),5000,timeout->{throw failure;})));
        assertThrows(InterruptedIOException.class,()->engine.awaitMetadata(new JSONObject(),5000,timeout->{
            engine.cancel();
            throw new SocketTimeoutException();
        }));
    }

    @Test public void metadataHasAnOverallDeadline(){
        assertThrows(IOException.class,()->engine.awaitMetadata(new JSONObject(),50,timeout->{throw new AssertionError("Deadline already reached");}));
    }

    @Test public void cleanEndOfShortResponseIsNotEndOfMovie()throws Exception{
        // Simulate an established stream which returns only one byte for a two-byte movie.
        setField("selectedFile",new File("movie.mp4"));
        setField("fileSize",2L);
        setField("streamPosition",0L);
        setField("stream",new ByteArrayInputStream(new byte[]{42}));
        byte[] output=new byte[4];
        assertEquals(1,engine.read(0,output,0,4));
        assertThrows(EOFException.class,()->engine.read(1,output,0,3));
        assertEquals(-1,engine.read(2,output,0,1));
    }

    @Test public void independentReadDoesNotMoveCurrentPlayerStream()throws Exception{
        java.net.ServerSocket server=new java.net.ServerSocket(0,1,java.net.InetAddress.getByName("127.0.0.1"));
        java.util.concurrent.FutureTask<String> headers=new java.util.concurrent.FutureTask<>(()->{
            try(java.net.Socket client=server.accept()){
                client.setSoTimeout(2000);
                java.io.BufferedReader in=new java.io.BufferedReader(new java.io.InputStreamReader(client.getInputStream()));
                String line;StringBuilder request=new StringBuilder();
                while((line=in.readLine())!=null&&!line.isEmpty())request.append(line).append('\n');
                client.getOutputStream().write(("HTTP/1.1 206 Partial Content\r\nContent-Range: bytes 4-6/7\r\nContent-Length: 3\r\nConnection: close\r\n\r\n").getBytes(java.nio.charset.StandardCharsets.US_ASCII));
                client.getOutputStream().write(new byte[]{1,2,3});
                return request.toString();
            }
        });
        new Thread(headers).start();
        try{
            setField("base","http://127.0.0.1:"+server.getLocalPort());setField("authorization","local");setField("hash","test");
            setField("selectedFile",new File("movie.mp4"));setField("fileSize",3L);
            setField("streamPosition",1L);setField("stream",new ByteArrayInputStream(new byte[]{42,43}));
            byte[] data=new byte[3];assertEquals(3,engine.auxiliaryRead(9,4,data,0,data.length,1000));assertArrayEquals(new byte[]{1,2,3},data);
            assertEquals(2,engine.read(1,data,0,2));assertEquals(42,data[0]);assertEquals(43,data[1]);
            String request=headers.get(3,java.util.concurrent.TimeUnit.SECONDS);
            assertTrue(request.contains("Range: bytes=4-6"));assertTrue(request.contains("index=9"));assertTrue(request.contains("Authorization: local"));
        }finally{server.close();}
    }
    private void setField(String name,Object value)throws ReflectiveOperationException{
        Field field=TorrentEngine.class.getDeclaredField(name);
        field.setAccessible(true);
        field.set(engine,value);
    }
}
