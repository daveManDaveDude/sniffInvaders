package uk.co.davemandave.sniffinvaders.tv;

import java.util.ArrayList;
import java.util.Arrays;
import static java.lang.Math.*;

// This class has no Android dependencies. The PC replay compares it with dist/client/game.js.
final class Game {
    static final int WIDTH = 1280, HEIGHT = 720, BASE_Y = 651, WALL_Y = 531;
    static final int[] POINTS = {40,30,20,10,0,150};
    enum State { READY, PLAYING, HIT, CLEAR, OVER }
    interface Effects { void emit(String cue, int x, int y, int type, int value); }

    static final class Unit {
        int x, y, row, col, v;
        Unit(int x, int y, int v) { this.x=x; this.y=y; this.v=v; }
        Unit(int x, int y, int row, int col) { this(x,y,0); this.row=row; this.col=col; }
    }
    static final class Wall {
        final int left;
        final boolean[] cells = new boolean[240];
        int version;
        Wall(int center) { left = center - 60; repair(); }
        static boolean intact(int i) {
            int y=i/24, edge=min(i%24,23-i%24);
            return edge >= 5-y && (y<6 || edge<16-y);
        }
        void repair() {
            for(int i=0;i<240;i++) cells[i]=intact(i);
            version++;
        }
        int count() {
            int total=0;
            for(boolean cell:cells) if(cell) total++;
            return total;
        }
        boolean blocks(int x) {
            if(x<left || x>=left+120) return false;
            for(int i=(x-left)/5; i<cells.length; i+=24) if(cells[i]) return true;
            return false;
        }
        boolean hit(int x, int y, int radius) {
            if (x<left || x>=left+120 || y<WALL_Y || y>=WALL_Y+50) return false;
            int col=(x-left)/5, row=(y-WALL_Y)/5;
            if (!cells[24*row+col]) return false;
            for(int i=0; i<240; i++) {
                int dx=i%24-col, dy=i/24-row;
                if(dx*dx+dy*dy<=radius) cells[i]=false;
            }
            version++;
            return true;
        }
        void crush(int x, int y) {
            if(abs(left+60-x)>92 || y<WALL_Y-20) return;
            for(int i=0; i<240; i++) {
                if(cells[i] && abs(left+i%24*5+2-x)<33 && WALL_Y+i/24*5<=y+20) {
                    cells[i]=false;
                    version++;
                }
            }
        }
    }

    final Wall[] walls = {new Wall(235),new Wall(505),new Wall(775),new Wall(1045)};
    final ArrayList<Unit> enemy = new ArrayList<>(36), bombs = new ArrayList<>(10);
    private final Unit[] front = new Unit[9];
    private final Effects effects;
    State state;
    boolean autoFire;
    int score,lives,wave,frame,player,steps,invincible,slide,slideTime,shiftX,shiftY;
    private int seed,wait,reload,volley,direction,untilMarch,untilBomb,untilCourier;
    Unit shot,courier;

    Game(Effects effects) { this.effects=effects; reset(); }
    void reset() {
        state=State.READY;
        autoFire=true;
        score=frame=0;
        lives=3;
        wave=1;
        seed=31;
        arrange();
    }
    void start() {
        reset();
        state=State.PLAYING;
        sound("start");
    }
    private void sound(String name) { effects.emit(name,WIDTH/2,0,0,0); }
    boolean protectedByShield() {
        for(Wall wall:walls) if(wall.blocks(player)) return true;
        return false;
    }
    private int random(int limit) {
        seed = seed*1664525 + 1013904223;
        return (seed>>>8)%limit;
    }
    private void arrange() {
        enemy.clear();
        for(Wall w:walls) w.repair();
        player=640;
        invincible=wait=reload=volley=steps=0;
        shot=courier=null;
        bombs.clear();
        direction=wave%2==1 ? 1 : -1;
        untilMarch=25;
        untilBomb=71;
        untilCourier=690;
        shiftX=shiftY=slideTime=slide=0;
        int shape=(wave-1)%4;
        for(int row=0; row<4; row++) {
            for(int col=0; col<9; col++) {
                if((shape==1 && abs(col-4)>row+2) || (shape==2 && row==3 && col%2==1)) continue;
                int offset=shape==2 ? 10*(4-abs(col-4)) : shape==3 ? (col%2)*31 :
                    shape==1 ? 5*abs(col-4) : 0;
                enemy.add(new Unit(640+(col-4)*100,105+row*73+offset+min(48,(wave-1)*8),row,col));
            }
        }
    }
    private void march() {
        int dx=direction*16;
        boolean down=false;
        for(Unit e:enemy) if(e.x+dx<72 || e.x+dx>WIDTH-72) down=true;
        shiftX=down?0:dx;
        shiftY=down?24:0;
        if(down) direction *= -1;
        untilMarch=max(3,3+enemy.size()*2/3-min(10,wave-1));
        slideTime=slide=min(11,untilMarch);
        effects.emit("step",steps++%4,0,0,0);
        for(Unit e:enemy) {
            e.x+=shiftX;
            e.y+=shiftY;
            if(e.y+21>=BASE_Y-22) {
                lives=0;
                loseShip(true);
                return;
            }
            for(Wall w:walls) w.crush(e.x,e.y);
        }
    }
    private void drop() {
        // Preserve the formation's row-major order when sampling the bottom of each column.
        Arrays.fill(front,null);
        int n=0;
        for(Unit e:enemy) {
            boolean covered=false;
            for(Unit other:enemy) if(e.col==other.col && other.y>e.y) { covered=true; break; }
            if (!covered) front[n++]=e;
        }
        Unit shooter=front[random(n)];
        if(++volley%3==0) {
            for(int i=0;i<n;i++) if(abs(front[i].x-player)<abs(shooter.x-player)) shooter=front[i];
        }
        bombs.add(new Unit(shooter.x,shooter.y+21,4+min(4,wave/2)));
        untilBomb=max(22,58-3*wave-(36-enemy.size())/3)+random(21);
        effects.emit("drop",shooter.x,shooter.y,0,0);
    }
    private void award(Unit e, int type) {
        int value=POINTS[type];
        score+=value;
        effects.emit(type==5?"bonus":"hit",e.x,e.y,type,value);
        if(score%2000<value && lives<5) {
            lives++;
            effects.emit("life",player,BASE_Y-40,4,0);
        }
        if(type==5) {
            Wall weakest=walls[0];
            for(Wall w:walls) if(w.count()<weakest.count()) weakest=w;
            weakest.repair();
        }
    }
    private void loseShip(boolean breached) {
        state=State.HIT;
        wait=65;
        if(!breached) lives--;
        shot=null;
        bombs.clear();
        effects.emit("death",player,BASE_Y,4,0);
    }
    private boolean advance(Unit b, int speed) {
        boolean friendly=speed<0;
        for(int n=0; n<abs(speed); n+=3) {
            b.y+=Integer.signum(speed)*min(3,abs(speed)-n);
            if(b.y < -16 || b.y>HEIGHT) return true;
            if(b.y>=WALL_Y && b.y<WALL_Y+50) {
                for(Wall wall:walls) if(wall.hit(b.x,b.y,friendly?7:12)) {
                    effects.emit("chip",b.x,b.y,4,0);
                    return true;
                }
            }
            if(friendly) {
                if(courier!=null && abs(courier.x-b.x)<=37 && abs(b.y-36)<=16) {
                    award(courier,5);
                    courier=null;
                    return true;
                }
                for(int i=enemy.size()-1; i>=0; i--) {
                    Unit e=enemy.get(i);
                    if(abs(e.x-b.x)<=31 && abs(e.y-b.y)<=20) {
                        enemy.remove(i);
                        award(e,e.row);
                        if(enemy.isEmpty()) {
                            state=State.CLEAR;
                            wait=102;
                            bombs.clear();
                            courier=null;
                            sound("clear");
                        }
                        return true;
                    }
                }
                for(int i=0; i<bombs.size(); i++) {
                    Unit t=bombs.get(i);
                    if(abs(t.x-b.x)<=6 && abs(t.y-b.y)<=12) {
                        bombs.remove(i);
                        effects.emit("chip",b.x,b.y,4,0);
                        return true;
                    }
                }
            } else if(invincible==0 && abs(b.x-player)<=27 && abs(b.y-BASE_Y)<=19) {
                loseShip(false);
                return true;
            }
        }
        return false;
    }
    void tick(int dir, boolean fire) {
        if(state==State.READY || state==State.OVER) return;
        frame++;
        if(wait>0) {
            if(--wait>0) return;
            if(lives==0) {
                state=State.OVER;
                sound("over");
                return;
            }
            if(state==State.CLEAR) {
                wave++;
                arrange();
                sound("start");
            } else {
                player=640;
                invincible=105;
                untilBomb=45;
            }
            state=State.PLAYING;
            return;
        }
        if(invincible>0) invincible--;
        if(reload>0) reload--;
        if(slide>0) slide--;
        player=max(52,min(WIDTH-52,player+dir*7));
        if(--untilMarch==0) march();
        if(state!=State.PLAYING) return;
        if(--untilBomb==0) drop();
        if(--untilCourier==0) {
            boolean left=random(2)==0;
            courier=new Unit(left?-44:WIDTH+44,36,left?4:-4);
            untilCourier=920+random(360);
            sound("fly");
        }
        if(courier!=null) {
            courier.x+=courier.v;
            if(abs(courier.x-640)>690) courier=null;
        }
        // Use the actual launch column after steering. A breach in the wall opens a firing lane.
        if(shot==null && reload==0 && (autoFire ? !protectedByShield() : fire)) {
            shot=new Unit(player,BASE_Y-25,-14);
            reload=12;
            effects.emit("fire",player,BASE_Y-28,4,0);
        }
        if(shot!=null && advance(shot,-14)) shot=null;
        for(int i=bombs.size()-1;i>=0;i--) {
            Unit bomb=bombs.get(i);
            if(advance(bomb,bomb.v)) {
                if(state==State.HIT) break;
                bombs.remove(i);
            }
        }
    }
}
