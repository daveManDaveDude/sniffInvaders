package uk.co.davemandave.sniffinvaders.tv;

import android.os.Handler;
import android.os.Looper;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

// Keep DNS, TLS and JSON parsing off the game thread. The client only contacts
// this game's scoreboard. The production manifest also rejects cleartext.
final class ScoreService {
    private static final String ENDPOINT="https://sniffinvaders.davemandave.chatgpt.site/api/scores";
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final Handler main=new Handler(Looper.getMainLooper());
    private boolean closed;
    interface Callback { void receive(JSONObject result); }

    void send(String body, Callback callback) {
        if(closed) return;
        worker.execute(()->{
            JSONObject response=null;
            try { response=request(body); }
            catch(Exception unavailable) { /* Keep the cached standings. */ }
            final JSONObject result=response;
            main.post(()->{if(!closed) callback.receive(result);});
        });
    }
    void close() { closed=true; worker.shutdownNow(); }

    private static JSONObject request(String body) throws Exception {
        HttpURLConnection connection=(HttpURLConnection)new URL(ENDPOINT).openConnection();
        try {
            connection.setConnectTimeout(4500);
            connection.setReadTimeout(5000);
            connection.setInstanceFollowRedirects(false);
            connection.setUseCaches(false);
            connection.setRequestProperty("Accept","application/json");
            if(body!=null) {
                byte[] data=body.getBytes(StandardCharsets.UTF_8);
                connection.setRequestMethod("POST");
                connection.setDoOutput(true);
                connection.setFixedLengthStreamingMode(data.length);
                connection.setRequestProperty("Content-Type","application/json");
                try(OutputStream stream=connection.getOutputStream()) { stream.write(data); }
            }
            if(connection.getResponseCode()!=200) return null;
            try(InputStream stream=connection.getInputStream()) {
                ByteArrayOutputStream response=new ByteArrayOutputStream();
                byte[] buffer=new byte[2048];
                int size;
                while((size=stream.read(buffer))!=-1) {
                    if(response.size()+size>16384) return null;
                    response.write(buffer,0,size);
                }
                JSONObject data=new JSONObject(response.toString("UTF-8"));
                if(data.getJSONArray("scores").length()>10) return null;
                return data;
            }
        } finally { connection.disconnect(); }
    }
}
