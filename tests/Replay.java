package uk.co.davemandave.sniffinvaders.tv;

// Emit reproducible state samples, including every shield cell, for the JS parity test.
public final class Replay {
    public static void main(String[] args) {
        Game g = new Game((name,x,y,row,points) -> {});
        for(int period:new int[]{0,65,140,183,240}) {
            g.start();
            g.autoFire=false; // Replay identical manual input on both platforms.
            for(int t=0; t<9000; t++) {
                int dir=period==0 ? 0 : (t+period/2)/period%2==0 ? 1 : -1;
                g.tick(dir,period!=183 || t%41==0);
                if(t%17==0 || g.state==Game.State.OVER) {
                    int hash=0;
                    for(Game.Unit e:g.enemy) hash=hash*31+(e.x*1000+e.y);
                    for(Game.Unit b:g.bombs) hash=hash*31+(b.x*1000+b.y);
                    for(Game.Wall w:g.walls) for(boolean bit:w.cells) hash=hash*31+(bit?1:0);
                    System.out.println(period+" "+t+" "+g.score+" "+g.wave+" "+g.lives+" "+g.player+" "+
                        g.state.name().toLowerCase(java.util.Locale.ROOT)+" "+(g.shot==null?0:g.shot.y)+" "+
                        (g.courier==null?0:g.courier.x)+" "+hash);
                }
                if(g.state==Game.State.OVER) break;
            }
        }
    }
}
