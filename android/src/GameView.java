package uk.co.davemandave.sniffinvaders.tv;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PorterDuff;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.view.View;
import java.io.IOException;
import java.io.InputStream;
import java.util.BitSet;
import java.util.Random;
import static java.lang.Math.*;
import static uk.co.davemandave.sniffinvaders.tv.Game.State.*;
import static uk.co.davemandave.controls.PadState.*;

final class GameView extends View implements Game.Effects {
    private static final int ICE=0xff47fae9, WHITE=0xfff1f6ff, GOLD=0xffffcd64, LABEL=0xffbdc7e2;
    private static final int[] COLORS={0xffff5187,0xffcf8fff,0xff39deff,0xff8bff66,0xff65f6ff,0xffffcd57};
    private static final String[] STEPS={"step0","step1","step2","step3"};
    private final Game game=new Game(this);
    private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG), image=new Paint(Paint.FILTER_BITMAP_FLAG);
    private final Rect src=new Rect();
    private final RectF dst=new RectF();
    private final Path playIcon=new Path();
    private final Typeface lettering;
    private final LinearGradient aqua=new LinearGradient(0,-40,0,40,0xff99fff2,0xff1ee5d9, Shader.TileMode.CLAMP);
    private final Bitmap space, logo;
    private final Bitmap[] ships, shields;
    private final Bitmap[] covers=new Bitmap[4];
    private final int[] revisions=new int[4];
    private final SharedPreferences prefs;
    private final GameAudio audio;
    private final Leaderboard scores;
    private final BitSet heldFire=new BitSet();
    private final Random rng=new Random(42);
    private final float[] stars=new float[180*3];
    private final Spark[] sparks=new Spark[120];
    private final Popup[] popups=new Popup[10];
    private int nextSpark,nextPopup;
    private int best,record,prevScore=-1,prevWave=-1,prevBest=-1;
    private String scoreText,highText,waveText;
    private String holder="";
    private float holderSize,holderWidth,pointsWidth,pointsSize;
    private boolean stacked;
    private boolean pixel,audible,paused,left,right,tap,running;
    private int analog;
    boolean padMode;
    private int nudge,nudgeTime;
    private long lastNanos;
    private float elapsed,carry,shake;

    GameView(Context context) {
        super(context);
        setFocusable(true);
        playIcon.moveTo(-16,-12);
        playIcon.lineTo(1,0);
        playIcon.lineTo(-16,12);
        playIcon.close();
        prefs=context.getSharedPreferences("settings",Context.MODE_PRIVATE);
        pixel=prefs.getBoolean("pixel",false);
        best=prefs.getInt("best",0);
        audible=prefs.getBoolean("sound",true);
        AssetManager assets=context.getAssets();
        lettering=new Typeface.Builder(assets,"Oxanium.ttf").setFontVariationSettings("'wght' 700").build();
        image.setFilterBitmap(!pixel);
        space=load(assets,"space.webp");
        logo=load(assets,"logo.png");
        ships=new Bitmap[]{load(assets,"ships.png"),load(assets,"pixels.png")};
        shields=new Bitmap[]{load(assets,"barrier.png"),load(assets,"blocks.png")};
        for(int i=0;i<4;i++) covers[i]=Bitmap.createBitmap(360,150,Bitmap.Config.ARGB_8888);
        for(int i=0;i<stars.length;i++) stars[i]=rng.nextFloat();
        for(int i=0;i<sparks.length;i++) sparks[i]=new Spark();
        for(int i=0;i<popups.length;i++) popups[i]=new Popup();
        audio=new GameAudio(assets);
        scores=new Leaderboard(this,prefs,lettering);
    }
    private Bitmap load(AssetManager assets, String name) {
        try(InputStream in=assets.open(name)) { return BitmapFactory.decodeStream(in); }
        catch(IOException e) { throw new IllegalStateException(name,e); }
    }
    private final Runnable checkLeader=new Runnable() {
        @Override public void run() {
            if(!running) return;
            if(!scores.open()) scores.refresh();
            postDelayed(this,60000);
        }
    };
    void awake(boolean active) {
        running=active;
        lastNanos=0;
        removeCallbacks(checkLeader);
        if(active) {checkLeader.run(); postInvalidateOnAnimation();}
        else audio.stop();
    }
    void release() { removeCallbacks(checkLeader); scores.release(); audio.release(); }
    private void clearKeys() {
        left=right=tap=false;
        heldFire.clear();
        analog=nudgeTime=0;
    }
    private void clearEffects() {
        shake=0;
        for(Spark s:sparks) s.life=0;
        for(Popup p:popups) p.life=0;
    }
    void interrupt() {
        audio.stop();
        clearKeys();
        if(game.state!=READY && game.state!=OVER) paused=true;
        lastNanos=0;
        invalidate();
    }
    void useRemote() {
        padMode=false;
        clearKeys();
        invalidate();
    }
    boolean padInput(int before,int now) {
        int pressed=now&~before;
        if(!padMode) {
            if(pressed==0) return true;
            clearKeys();
            padMode=true;
            invalidate();
        }
        int shoot=CROSS|R1|R2;
        if((now&shoot)==0) heldFire.clear(0);
        int move=cardinal(directions(now,true));
        int step=move==cardinal(directions(before,true))?0:move;
        int dx=step==LEFT?-1:step==RIGHT?1:0;
        int dy=step==UP?-1:step==DOWN?1:0;
        if((pressed&CIRCLE)!=0) return back();
        if((pressed&OPTIONS)!=0) {playPause();return true;}
        if(scores.open()) {
            if((pressed&CROSS)!=0) {scores.accept();cue("switch");}
            else if(step!=0) scores.move(dx,dy);
            return true;
        }
        if((pressed&SQUARE)!=0) graphics();
        if((pressed&TRIANGLE)!=0) sound();
        boolean title=game.state==READY || game.state==OVER;
        if((pressed&L1)!=0 && (paused || title)) {clearKeys();scores.show();cue("switch");return true;}
        if(paused || title) {
            if((pressed&shoot)!=0) {
                select();
                if(title) {heldFire.set(0);tap=true;}
            } else if(dx!=0) steer(dx,true,true);
            return true;
        }
        int run=directions(now,false);
        analog=(run&LEFT)!=0?-1:(run&RIGHT)!=0?1:0;
        if((pressed&shoot)!=0) {heldFire.set(0);tap=true;}
        return true;
    }
    void steer(int dir, boolean down, boolean fresh) {
        if(scores.open()) {
            if(fresh) scores.move(dir,0);
            return;
        }
        if(paused) {
            if(fresh) {
                game.autoFire=!game.autoFire;
                cue("switch");
                invalidate();
            }
            return;
        }
        if(game.state==READY || game.state==OVER) {
            if(fresh) {clearKeys();scores.show();cue("switch");}
            return;
        }
        if(dir<0) left=down; else right=down;
        // Remotes can deliver a complete tap between two frames.
        if(fresh) { nudge=dir; nudgeTime=4; }
    }
    void trigger(int key, boolean down, boolean fresh) {
        if(!down) { heldFire.clear(key); return; }
        if(!fresh) return;
        if(scores.open()) {scores.accept();cue("switch");return;}
        // Starting or resuming consumes this press, including its repeat events.
        if(game.state==READY || game.state==OVER || paused) { select(); return; }
        heldFire.set(key);
        tap=true;
    }
    private void select() {
        audio.stop();
        if(paused) {
            paused=false;
            cue("switch");
        } else if(game.state==READY || game.state==OVER) {
            scores.beginRun();
            record=best;
            clearKeys();
            clearEffects();
            game.start();
            if(padMode) game.autoFire=false;
        }
        lastNanos=0;
        invalidate();
    }
    void playPause() {
        if(scores.open()) {scores.back();return;}
        if(paused || game.state==READY || game.state==OVER) select();
        else interrupt();
    }
    boolean back() {
        if(scores.open()) {scores.back();cue("switch");return true;}
        if(game.state==READY) return false;
        scores.beginRun();
        audio.stop();
        if(paused || game.state==OVER) {
            paused=false;
            clearKeys();
            clearEffects();
            game.reset();
            invalidate();
        } else interrupt();
        cue("switch");
        return true;
    }
    void graphics() {
        if(scores.open()) {scores.move(0,-1);return;}
        audio.stop();
        pixel=!pixel;
        prefs.edit().putBoolean("pixel",pixel).apply();
        image.setFilterBitmap(!pixel);
        cue("switch");
        invalidate();
    }
    void sound() {
        if(scores.open()) {scores.move(0,1);return;}
        audible=!audible;
        prefs.edit().putBoolean("sound",audible).apply();
        if(!audible) audio.stop();
        else cue("switch");
        invalidate();
    }
    private void cue(String name) {
        if(audible) audio.play(name,pixel,640);
    }
    private static final class Spark { float x,y,dx,dy,life,total,r; int color; }
    private static final class Popup { int x,y,color; float life; String text; }
    @Override public void emit(String name,int x,int y,int type,int value) {
        if(name.equals("over")) {clearKeys();scores.finish(game.score);}
        if(name.equals("step")) cue(STEPS[x]);
        else if(audible) audio.play(name,pixel,x);
        if(value>0 || name.equals("life")) {
            Popup p=popups[nextPopup++%popups.length];
            p.x=x; p.y=y; p.color=COLORS[type]; p.life=39;
            p.text=value==0 ? "+1 LIFE" : "+"+value;
        }
        boolean death=name.equals("death"), small=name.equals("fire") || name.equals("chip");
        if(!death && !small && value==0) return;
        if(death) shake=12;
        int n=death?48:small?7:20;
        for(int i=0;i<n;i++) {
            Spark s=sparks[nextSpark++%sparks.length];
            float r=rng.nextFloat()*6.283f, v=(1+rng.nextFloat()*5)*(small?.55f:1);
            s.x=x; s.y=y; s.dx=(float)cos(r)*v; s.dy=(float)sin(r)*v;
            s.life=s.total=(small?6:death?24:14)*(1+rng.nextFloat());
            s.r=2+rng.nextFloat()*4;
            s.color=i%4==0?WHITE:death && i%2==1?0xffff7552:COLORS[type];
        }
    }

    @Override protected void onDraw(Canvas c) {
        long now=System.nanoTime();
        float dt=lastNanos==0 || paused || !running || scores.open() ? 0 : min(6f,(now-lastNanos)*.00000006f);
        lastNanos=now;
        elapsed+=dt;
        carry+=dt;
        while(carry>=1) {
            int dir=left==right ? analog : left?-1:1;
            if(nudgeTime>0) { if(dir==0) dir=nudge; nudgeTime--; }
            game.tick(dir,!heldFire.isEmpty()||tap);
            tap=false;
            carry--;
        }
        if(game.score>best) {
            best=game.score;
            prefs.edit().putInt("best",best).apply();
        }
        c.save();
        c.scale(getWidth()/1920f,getHeight()/1080f);
        c.drawColor(0xff020413);
        c.save();
        c.clipRect(0,146,1920,945);
        if(!pixel) bitmap(c,space,0,146,1920,945);
        c.translate(96,146);
        c.scale(1.35f,799f/720);
        field(c,dt);
        c.restore();
        hud(c);
        if(scores.open()) scores.draw(c,best);
        c.restore();
        if(running && !paused && !scores.open() && game.state!=OVER) postInvalidateOnAnimation();
    }
    private void bitmap(Canvas c, Bitmap b, float x,float y,float x2,float y2) {
        dst.set(x,y,x2,y2);
        c.drawBitmap(b,null,dst,image);
    }
    private void actor(Canvas c,int row,int frame,float x,float y,float w) {
        src.set(256*frame,192*row,256*(frame+1),192*(row+1));
        dst.set(x-w/2,y-w*.45f,x+w/2,y+w*.45f);
        c.drawBitmap(ships[pixel?1:0],src,dst,image);
    }
    private void wall(Canvas c, int i) {
        Game.Wall w=game.walls[i];
        int revision=pixel?-w.version:w.version;
        if(revisions[i]!=revision) {
            Canvas tile=new Canvas(covers[i]);
            tile.drawColor(Color.TRANSPARENT,PorterDuff.Mode.CLEAR);
            tile.drawBitmap(shields[pixel?1:0],0,0,null);
            paint.setBlendMode(android.graphics.BlendMode.CLEAR);
            paint.setStyle(Paint.Style.FILL);
            for(int j=0;j<240;j++) if(!w.cells[j] && Game.Wall.intact(j)) {
                int x=j%24*15,y=j/24*15;
                tile.drawRect(x,y,x+15,y+15,paint);
            }
            paint.setBlendMode(null);
            revisions[i]=revision;
        }
        bitmap(c,covers[i],w.left,Game.WALL_Y,w.left+120,Game.WALL_Y+50);
    }
    private void field(Canvas c, float dt) {
        for(int i=0;i<stars.length;i+=3) {
            float z=stars[i+2];
            if(pixel && z<.65f) continue;
            float x=stars[i]*1420-70, y=((stars[i+1]+elapsed*.00007f*(1+z*2))%1)*720;
            float size=1.1f+z*1.6f;
            paint.setColor(z>.55f?WHITE:0xff8793ff);
            paint.setAlpha((int)(114+70*sin(i+elapsed*.03)));
            c.drawRect(x,y,x+size,y+size,paint);
        }
        shake=max(0,shake-dt*.85f);
        if(shake>0)c.translate((rng.nextFloat()-.5f)*shake,(rng.nextFloat()-.5f)*shake);
        float slip=pixel||game.slideTime==0 ? 0 : (float)game.slide/game.slideTime;
        slip*=slip;
        boolean idle=game.state==READY;
        float drift=idle&&!pixel ? (float)sin(elapsed*.016)*8 : 0;
        for(int i=0;i<game.enemy.size();i++) {
            Game.Unit e=game.enemy.get(i);
            float bob=pixel?0:(float)sin(elapsed*.055+e.col*.66+e.row*1.1)*3;
            int pose=pixel?(idle?(int)(elapsed/31):game.steps)%2*2:(int)(elapsed/10+e.col*.45+e.row)%4;
            actor(c,e.row,pose,e.x+drift-game.shiftX*slip,e.y+bob-game.shiftY*slip,97);
        }
        if(game.courier!=null) actor(c,5,(int)(elapsed/7)%4,game.courier.x,36,110);
        for(int i=0;i<4;i++) wall(c,i);
        if(game.lives>0 && game.state!=HIT && game.invincible/5%2==0) {
            actor(c,4,(int)(elapsed/4)%4,game.player,Game.BASE_Y,114);
        }
        if(game.shot!=null) bolt(c,game.shot,true);
        for(int i=0;i<game.bombs.size();i++) bolt(c,game.bombs.get(i),false);
        for(Spark s:sparks) if(s.life>0) {
            s.life-=dt;
            s.x+=s.dx*dt;
            s.y+=s.dy*dt;
            s.dx*=.96f;
            s.dy=s.dy*.96f+.085f;
            paint.setColor(s.color);
            paint.setAlpha(max(0,(int)(s.life/s.total*255)));
            c.drawRect(s.x,s.y,s.x+s.r,s.y+s.r,paint);
        }
        for(Popup p:popups) if(p.life>0) {
            p.life-=dt;
            text(c,p.text,p.x,max(25,p.y-39+p.life),23,p.color);
        }
        if(pixel) {
            paint.setColor(0x30000000);
            for(int y=0;y<720;y+=4) c.drawRect(-72,y,1352,y+1,paint);
        }
    }
    private void bolt(Canvas c, Game.Unit b, boolean friendly) {
        int x=b.x, y=b.y, d=friendly?1:-1;
        int color=friendly?0xff37ffff:0xffff316c;
        paint.setColor(color);
        paint.setAlpha(90);
        c.drawRect(x-6,min(y,y+d*23),x+6,max(y,y+d*23),paint);
        paint.setColor(color);
        c.drawRect(x-3,min(y,y+d*21),x+3,max(y,y+d*21),paint);
        if(!pixel) {
            paint.setColor(WHITE);
            c.drawRect(x-1.4f,min(y,y+d*17),x+1.4f,max(y,y+d*17),paint);
            c.drawCircle(x,y,3.1f,paint);
        }
    }

    private void text(Canvas c,String str,float x,float y,float size,int color) {
        paint.setTypeface(lettering);
        paint.setTextAlign(Paint.Align.CENTER);
        paint.setColor(color);
        paint.setTextSize(size);
        c.drawText(str,x,y,paint);
    }
    private void box(Canvas c,float x,float y,float w,float h,float r,int color) {
        paint.setColor(color);
        c.drawRoundRect(x-w/2,y-h/2,x+w/2,y+h/2,r,r,paint);
    }
    private String number(int n,int width) {
        String s=Integer.toString(n);
        return s.length()>=width?s:"000000".substring(s.length(),width)+s;
    }
    private void label(Canvas c,String key,float x,float y) {
        float width=key.length()>2?88:61;
        box(c,x,y,width,46,9,0xff505b7b);
        box(c,x,y,width-3,43,8,0xff151e39);
        text(c,key,x,y+9,24,WHITE);
    }
    private void arrow(Canvas c,float x,float y,int degrees) {
        label(c,"",x,y);
        c.save();
        c.rotate(degrees,x,y);
        paint.setStrokeWidth(3);
        c.drawLine(x,y-11,x,y+11,paint);
        c.drawLine(x,y-11,x-9,y-2,paint);
        c.drawLine(x,y-11,x+9,y-2,paint);
        c.restore();
    }
    private void controls(Canvas c) {
        if(padMode) {
            boolean title=game.state==READY || game.state==OVER;
            text(c,title?"Left / Right   ·   High scores":"Left stick or D-pad   ·   Move",746,1009,27,LABEL);
            text(c,title?"Cross   ·   Start":game.autoFire?"Auto-fire on":"Cross or R2   ·   Fire",1195,1009,27,ICE);
            return;
        }
        if(game.state==READY || game.state==OVER) {
            arrow(c,627,998,-90); arrow(c,697,998,90);
            text(c,"High scores",843,1009,30,GOLD);
            box(c,986,998,2,45,0,0xff334565);
            text(c,game.state==READY?"Auto-fire on":"OK to play again",1160,1009,28,ICE);
            return;
        }
        arrow(c,638,998,-90); arrow(c,708,998,90);
        text(c,"Move",799,1009,29,LABEL);
        if(game.autoFire && game.state!=OVER) {
            boolean blocked=game.protectedByShield();
            text(c,blocked?"Auto-fire  ·  Shield above":"Auto-fire on",1117,1009,28,blocked?GOLD:ICE);
            return;
        }
        label(c,"OK",975,998);
        label(c,"",1060,998);
        c.save();
        c.translate(1060,998);
        paint.setColor(WHITE);
        c.drawPath(playIcon,paint);
        c.drawRect(5,-11,9,11,paint);
        c.drawRect(13,-11,17,11,paint);
        c.restore();
        text(c,"Fire",1160,1009,29,LABEL);
    }
    private void action(Canvas c,String title,float y) {
        c.save();
        c.translate(960,y);
        int radius=pixel?0:16;
        if(!pixel) {
            for(int i=1;i<6;i++) box(c,0,2,396+8*i,85+7*i,radius+4*i,0x0c35fff2);
        }
        box(c,0,6,392,84,radius,0xff068c94);
        box(c,0,0,392,84,radius,0xffbafff8);
        if(!pixel) paint.setShader(aqua);
        box(c,0,0,388,80,radius,pixel?0xff70ffad:ICE);
        paint.setShader(null);
        box(c,-131,0,70,49,pixel?0:8,0xff081a2d);
        text(c,padMode?"Cross":"OK",-131,10,padMode?19:27,ICE);
        text(c,title,46,13,36,0xff011829);
        for(int i=0;i<3;i++) {
            int color=(175-i*50)<<24|0x0044ffee;
            box(c,-220-i*14,0,7,22,0,color);
            box(c,220+i*14,0,7,22,0,color);
        }
        c.restore();
    }
    private void layoutRecord() {
        int online=scores.top(), target=online>0?online:best;
        String leader=online>0?scores.topName():"";
        // A tie or withdrawal can change the name without changing the points.
        if(prevBest==target && holder.equals(leader)) return;
        highText=number(prevBest=target,6);
        holder=leader;
        paint.setTypeface(lettering);
        pointsSize=highText.length()>7?34:43;
        paint.setTextSize(pointsSize);
        pointsWidth=paint.measureText(highText);
        if(holder.isEmpty()) return;
        paint.setTextSize(36);
        float width=max(1,paint.measureText(holder));
        float room=394-pointsWidth-36;
        stacked=width*25/36>room;
        holderSize=stacked?min(30,36*394/width):min(36,36*room/width);
        paint.setTextSize(holderSize);
        holderWidth=paint.measureText(holder);
    }
    private void drawRecord(Canvas c) {
        if(holder.isEmpty() || stacked) {
            text(c,holder.isEmpty()?"TV BEST":holder,978,74,holder.isEmpty()?23:holderSize,holder.isEmpty()?LABEL:WHITE);
            text(c,highText,978,120,pointsSize,GOLD);
            return;
        }
        text(c,"ONLINE BEST",978,74,23,LABEL);
        float dot=978+(holderWidth-pointsWidth)/2;
        text(c,holder,dot-18-holderWidth/2,117,holderSize,WHITE);
        paint.setColor(GOLD);
        c.drawCircle(dot,105,4,paint);
        text(c,highText,dot+18+pointsWidth/2,120,pointsSize,GOLD);
    }
    private void hud(Canvas c) {
        if(prevScore!=game.score) scoreText=number(prevScore=game.score,6);
        layoutRecord();
        if(prevWave!=game.wave) waveText=number(prevWave=game.wave,2);
        box(c,960,73,1920,146,0,0xff06091b);
        box(c,960,145,1920,2,0,0xff233350);
        bitmap(c,logo,95,66,507,112);
        boolean named=!holder.isEmpty();
        float xScore=named?647:729, xWave=named?1276:1185;
        text(c,"SCORE",xScore,74,23,LABEL);
        text(c,scoreText,xScore,120,scoreText.length()>7?32:43,ICE);
        drawRecord(c);
        text(c,"WAVE",xWave,74,23,LABEL);
        text(c,waveText,xWave,120,43,WHITE);
        box(c,named?762:852,92,2,53,0,0xff293655);
        box(c,named?1194:1104,92,2,53,0,0xff293655);
        if(padMode) text(c,"Square",1416,99,21,LABEL);
        else arrow(c,1420,90,0);
        text(c,pixel?"Retro":"Modern",1526,100,29,ICE);
        if(padMode) text(c,"Triangle",1652,99,21,LABEL);
        else arrow(c,1656,90,180);
        text(c,audible?"Sound on":"Sound off",1770,100,26,WHITE);
        box(c,960,1013,1920,136,0,0xff06091b);
        box(c,960,946,1920,2,0,0xff233350);
        text(c,"LIVES",139,1008,24,LABEL);
        for(int i=0;i<game.lives;i++) {
            src.set(0,768,256,960);
            float x=225+i*52;
            dst.set(x-34,974,x+34,1025);
            c.drawBitmap(ships[pixel?1:0],src,dst,image);
        }
        controls(c);
        boolean menu=paused || game.state==OVER;
        if(padMode) text(c,game.state==READY||menu?"Circle":"Options",menu?1568:1640,1009,26,ICE);
        else label(c,"Back",menu?1583:1650,998);
        text(c,game.state==READY?"Exit":menu?"Main screen":"Pause",menu?1740:1781,1009,26,LABEL);
        if(scores.open()) return;
        if(paused || game.state==OVER) {
            box(c,960,545,1920,798,0,0xb4030618);
            float height=paused?414:340;
            box(c,960,537,690,height,28,0xff3f5779);
            box(c,960,537,686,height-4,27,0xff0c122b);
            if(paused) {
                text(c,"PAUSED",960,418,55,WHITE);
                arrow(c,765,490,-90);
                text(c,game.autoFire?"Auto-fire":"Manual fire",960,503,36,ICE);
                arrow(c,1155,490,90);
                text(c,game.autoFire?"Waits for a clear shot past your shields":"Tap to fire once or hold to keep firing",960,563,26,LABEL);
                action(c,"RESUME",649);
            } else {
                text(c,"GAME OVER",960,453,55,WHITE);
                text(c,game.score>record?"New personal best   "+scoreText:"Score   "+scoreText,960,516,30,GOLD);
                action(c,"PLAY AGAIN",610);
            }
        } else if(game.state==READY) action(c,"START GAME",638);
        else if(game.state==CLEAR) text(c,"WAVE "+waveText+" CLEARED",960,638,52,WHITE);
    }
}
