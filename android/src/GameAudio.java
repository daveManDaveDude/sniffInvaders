package uk.co.davemandave.sniffinvaders.tv;

import android.content.res.AssetFileDescriptor;
import android.content.res.AssetManager;
import android.media.AudioAttributes;
import android.media.SoundPool;
import android.util.Log;
import java.io.IOException;
import java.util.HashMap;

final class GameAudio {
    private static final String[] CUES={"start","hit","chip","fire","drop","bonus","fly","switch",
        "life","clear","over","death","step0","step1","step2","step3"};
    private final int[] streams=new int[12];
    private int cursor,loaded;
    private final SoundPool pool;
    private final HashMap<String,Integer> modern=new HashMap<>(), retro=new HashMap<>();

    GameAudio(AssetManager assets) {
        AudioAttributes attrs=new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        pool=new SoundPool.Builder().setMaxStreams(streams.length).setAudioAttributes(attrs).build();
        pool.setOnLoadCompleteListener((p,id,status)->{
            if(status!=0) Log.e("sniffAudio","Sample "+id+" failed to decode, status "+status);
            else if(++loaded==CUES.length*2) Log.i("sniffAudio","Both sound sets loaded");
        });
        for(String name:CUES) {
            modern.put(name,load(assets,name+".wav"));
            retro.put(name,load(assets,"retro-"+name+".wav"));
        }
    }
    private int load(AssetManager assets,String file) {
        try(AssetFileDescriptor fd=assets.openFd(file)) {
            return pool.load(fd,1);
        } catch(IOException e) { throw new IllegalStateException(file,e); }
    }
    void play(String name,boolean pixel,int x) {
        Integer id=(pixel?retro:modern).get(name);
        if(id==null) return;
        float pan=pixel ? 0 : .43f*(x-640)/640;
        float left=.76f*(1-Math.max(0,pan)), right=.76f*(1+Math.min(0,pan));
        streams[cursor]=pool.play(id,left,right,1,0,1);
        cursor=(cursor+1)%streams.length;
    }
    void stop() {
        for(int i=0;i<streams.length;i++) {
            if(streams[i]!=0) pool.stop(streams[i]);
            streams[i]=0;
        }
    }
    void release() { pool.release(); }
}
