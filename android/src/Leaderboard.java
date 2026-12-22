package uk.co.davemandave.sniffinvaders.tv;

import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.view.View;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

final class Leaderboard {
    private static final int CLOSED=0, TABLE=1, NAME=2;
    private static final int CYAN=0xff48f9e8, GOLD=0xffffce64, WHITE=0xfff2f6ff, MUTED=0xffb9c6e6;
    private static final String LETTERS="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    private static final String[] EDIT={"SPACE","ERASE","POST SCORE"};
    private static final DateTimeFormatter DATE=DateTimeFormatter.ofPattern("dd MMM yy",Locale.UK);
    private final View view;
    private final SharedPreferences prefs;
    private final ScoreService service=new ScoreService();
    private final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
    private JSONArray rows=new JSONArray();
    private int page,selected,score,sequence;
    private long mine;
    private String key,postedKey,nickname="",status="";
    private boolean online,loading,writing,confirm,posted;
    private boolean awaitingFinish,fromTable;

    Leaderboard(View view,SharedPreferences prefs,Typeface font) {
        this.view=view;
        this.prefs=prefs;
        p.setTypeface(font);
        score=prefs.getInt("finished",0);
        key=prefs.getString("finishKey","");
        mine=prefs.getLong("myId",-1);
        postedKey=prefs.getString("postedKey","");
        posted=!key.isEmpty() && key.equals(postedKey);
        try {rows=new JSONArray(prefs.getString("standings","[]"));}
        catch(JSONException ignored) {rows=new JSONArray();}
    }
    void release() { service.close(); }
    boolean open() { return page!=CLOSED; }
    int top() { return points(0); }
    String topName() {
        JSONObject first=rows.optJSONObject(0);
        return first==null?"":first.optString("name","");
    }
    private int points(int i) {
        JSONObject row=rows.optJSONObject(i);
        return row==null?0:row.optInt("score",0);
    }
    private int lastPostIndex() {
        for(int i=0;i<rows.length();i++) {
            JSONObject row=rows.optJSONObject(i);
            if(row!=null && row.optLong("id")==mine) return i;
        }
        return -1;
    }
    private boolean eligible() {return !posted && score>0 && (rows.length()<10 || score>points(9));}
    private int actions() {return 1+(eligible()?1:0)+(lastPostIndex()>=0?1:0);}
    private String action(int i) {
        if(i==0) return "REFRESH";
        if(i==1 && eligible()) return "POST "+pretty(score);
        return confirm?"YES, REMOVE":"REMOVE MINE";
    }
    void show() {
        awaitingFinish=false;
        page=TABLE; selected=0; confirm=false;
        refresh();
        view.invalidate();
    }
    void beginRun() {awaitingFinish=false;}
    void finish(int value) {
        if(value<=0) return;
        posted=false;
        score=value;
        key=UUID.randomUUID().toString().replace("-","");
        prefs.edit().putInt("finished",value).putString("finishKey",key).apply();
        awaitingFinish=true;
        if(eligible()) prompt(false);
        refresh();
    }
    private void prompt(boolean table) {
        awaitingFinish=false;
        fromTable=table;
        page=NAME;
        nickname=""; selected=0; confirm=false;
        status=online?"":"Connect to the internet to post.";
        view.invalidate();
    }
    void back() {
        awaitingFinish=false;
        if(page==NAME && fromTable) {page=TABLE; selected=0;}
        else page=CLOSED;
        status=""; confirm=false;
        view.invalidate();
    }
    void refresh() {
        if(writing||loading) return;
        loading=true;
        final int request=++sequence;
        if(page==TABLE) status="Checking scores…";
        service.send(null,result->{
            if(request!=sequence) return;
            loading=false;
            if(!confirm) status="";
            receive(result);
            if(awaitingFinish && eligible()) prompt(false);
            if(page==NAME && !eligible()) {
                page=TABLE; selected=0; status="Another player has taken the last place.";
            }
            awaitingFinish=false;
            view.invalidate();
        });
    }
    private boolean receive(JSONObject data) {
        online=data!=null && data.optJSONArray("scores")!=null;
        if(online) {
            rows=data.optJSONArray("scores");
            prefs.edit().putString("standings",rows.toString()).apply();
            if(page==TABLE && selected>=actions()) selected=0;
        } else status="Offline  ·  Your personal best stays on this TV.";
        return online;
    }
    private void send(boolean remove) {
        if(writing) return;
        JSONObject job=new JSONObject();
        final String receipt=remove?postedKey:key;
        try {
            job.put("key",receipt);
            if(remove) job.put("remove",true);
            else job.put("name",nickname.trim()).put("score",score);
        } catch(JSONException impossible) {return;}
        writing=true;
        confirm=false;
        loading=false;
        int request=++sequence;
        status=remove?"Removing…":"Posting…";
        service.send(job.toString(),result->{
            if(request!=sequence) return;
            writing=false;
            if(receive(result)) {
                int rank=result.optInt("rank",0);
                if(remove) {
                    mine=-1; postedKey="";
                    status="Score removed.";
                } else if(rank>0 && rank<=rows.length()) {
                    JSONObject row=rows.optJSONObject(rank-1);
                    mine=row.optLong("id");
                    postedKey=receipt;
                    status="Posted at #"+rank+"  ·  "+row.optString("name");
                } else status="Another player has taken the last place.";
                posted=key.equals(postedKey);
                prefs.edit().putLong("myId",mine).putString("postedKey",postedKey).apply();
                if(open()) {page=TABLE; selected=0;}
            } else status="Couldn’t reach high scores. Try again when online.";
            view.invalidate();
        });
    }
    void move(int dx,int dy) {
        if(writing) return;
        if(confirm) {confirm=false;status="";}
        if(page==TABLE) selected=(selected+dx+dy+actions())%actions();
        else {
            int y=selected/9,x=selected%9;
            if(dx!=0) {
                int n=y==4?3:9;
                x=(x+n+dx)%n;
            } else {
                int target=(y+5+dy)%5;
                if(target==4) x/=3;
                if(y==4) x=x*3+1;
                y=target;
            }
            selected=y*9+x;
        }
        view.invalidate();
    }
    void accept() {
        if(writing) return;
        if(page==TABLE) {
            if(selected==0) refresh();
            else if(selected==1 && eligible()) prompt(true);
            else if(confirm) send(true);
            else {
                confirm=true;
                status="Remove the highlighted score from the top ten?";
            }
        } else {
            status="";
            if(selected==38) {
                if(nickname.trim().isEmpty()) status="Choose at least one letter or number.";
                else send(false);
            } else if(selected==37) {
                if(!nickname.isEmpty()) nickname=nickname.substring(0,nickname.length()-1);
            } else if(nickname.length()>=16) status="Names can have up to 16 characters.";
            else if(selected==36) {
                if(!nickname.isEmpty() && !nickname.endsWith(" ")) nickname+=" ";
            } else nickname+=LETTERS.charAt(selected);
        }
        view.invalidate();
    }

    private static String pretty(int value) {return String.format(Locale.UK,"%,d",value);}
    private static String date(String date) {
        try { return LocalDate.parse(date.substring(0,10)).format(DATE); }
        catch(RuntimeException invalid) { return ""; }
    }
    private void box(Canvas c,float x,float y,float w,float h,float radius,int color) {
        p.setColor(color);
        c.drawRoundRect(x-w/2,y-h/2,x+w/2,y+h/2,radius,radius,p);
    }
    private void label(Canvas c,String text,float x,float y,float size,int color) {
        text(c,text,x,y,size,color,Paint.Align.CENTER,990);
    }
    private void text(Canvas c,String text,float x,float y,float size,int color,Paint.Align align,float width) {
        p.setTextSize(size);
        float required=p.measureText(text);
        if(required>width) p.setTextSize(size*width/required);
        p.setTextAlign(align);
        p.setColor(color);
        c.drawText(text,x,y,p);
    }
    private void button(Canvas c,int id,String title,float x,float y,float w,float h) {
        boolean focus=selected==id && !writing;
        int accent=confirm?GOLD:CYAN;
        box(c,x,y,w,h,11,focus?0xffddffff:0xff405279);
        box(c,x,y,w-4,h-4,9,focus?accent:0xff182544);
        label(c,title,x,y+10,h>60?31:26,focus?0xff071931:WHITE);
    }
    void draw(Canvas c,int best) {
        box(c,960,540,1920,1080,0,0xcc020619);
        box(c,960,540,1120,920,28,0xff45678e);
        box(c,960,540,1116,916,26,0xff0b132d);
        label(c,"O N L I N E     /     T O P   1 0",960,144,24,CYAN);
        if(page==NAME) {
            label(c,!online?"GAME OVER":score>top()?"NEW HIGH SCORE!":"TOP TEN!",960,207,52,WHITE);
            label(c,pretty(score)+" POINTS",960,263,38,GOLD);
            box(c,960,341,920,88,14,0xff3f6a85);
            box(c,960,341,916,84,12,0xff050d22);
            label(c,nickname.isEmpty()?"Enter your name":nickname+"_",960,354,40,nickname.isEmpty()?MUTED:WHITE);
            for(int i=0;i<36;i++) {
                button(c,i,LETTERS.substring(i,i+1),960+(i%9-4)*104,452+i/9*80,91,67);
            }
            for(int i=0;i<3;i++) button(c,36+i,EDIT[i],960+(i-1)*312,779,299,70);
            label(c,"Posting shares your name, score and date publicly.",960,866,28,MUTED);
            label(c,status,960,913,26,GOLD);
            label(c,"Arrows to move     ·     OK to select     ·     Back to skip",960,963,27,CYAN);
        } else {
            label(c,"HIGH SCORES",960,202,49,WHITE);
            label(c,"Best on this TV   "+pretty(best),960,250,28,CYAN);
            label(c,"RANK",540,307,23,MUTED);
            text(c,"PLAYER",625,307,23,MUTED,Paint.Align.LEFT,400);
            label(c,"DATE",1125,307,23,MUTED);
            text(c,"SCORE",1428,307,23,MUTED,Paint.Align.RIGHT,220);
            for(int i=0;i<10;i++) {
                int y=346+i*48;
                JSONObject row=rows.optJSONObject(i);
                boolean own=row!=null && row.optLong("id")==mine;
                box(c,960,y,984,46,5,own?0xff13414d:i==0?0xff272538:i%2==0?0xff131e39:0xff101932);
                int ink=row==null?0xff657295:i==0?GOLD:own?CYAN:WHITE;
                label(c,Integer.toString(i+1),540,y+10,27,ink);
                if(row==null) {
                    text(c,"—",625,y+10,26,ink,Paint.Align.LEFT,400);
                    continue;
                }
                text(c,row.optString("name"),625,y+10,29,ink,Paint.Align.LEFT,395);
                label(c,date(row.optString("date")),1125,y+10,26,MUTED);
                text(c,pretty(row.optInt("score")),1428,y+10,30,ink,Paint.Align.RIGHT,200);
            }
            String note=loading?"Checking scores…":status.isEmpty() && rows.length()==0?"Play a game to set the first record.":status;
            label(c,note,960,842,26,GOLD);
            int n=actions();
            for(int i=0;i<n;i++) button(c,i,action(i),960+(i-(n-1)*.5f)*324,901,305,60);
            label(c,n>1?"Left or Right to choose     ·     OK to select     ·     Back to close":"OK to refresh     ·     Back to close",960,972,25,MUTED);
        }
    }
}
