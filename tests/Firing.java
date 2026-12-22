package uk.co.davemandave.sniffinvaders.tv;

import java.util.Arrays;

public final class Firing {
    static void check(boolean ok, String problem) {
        if(!ok) throw new AssertionError(problem);
    }
    public static void main(String[] args) {
        int[] shots = {0};
        Game g = new Game((name,x,y,row,points) -> { if(name.equals("fire")) shots[0]++; });
        g.start();
        check(g.autoFire, "Auto-fire must start enabled");
        g.tick(0,false);
        check(g.shot!=null && shots[0]==1,"First shot should fire automatically");
        g.start();
        g.autoFire=false;
        shots[0]=0;
        for(int t=0;t<50;t++) g.tick(0,false);
        check(g.shot==null && g.score==0, "No firing until a press");
        g.tick(0,true);
        check(g.shot!=null, "A manual tap launches a shot");
        for(int t=0;t<60;t++) g.tick(0,false);
        check(shots[0]==1 && g.shot==null, "A tap fires once");

        for(int i=0;i<4;i++) {
            Game.Wall wall=g.walls[i];
            for(int x=wall.left;x<wall.left+120;x++) {
                g.start();
                g.autoFire=true;
                g.player=x;
                int total=wall.count();
                for(int t=0;t<20;t++) g.tick(0,t%2==0);
                check(g.shot==null && total==wall.count(),"Auto-fire cut into cover at "+x);
            }
            g.start();
            g.autoFire=true;
            g.player=wall.left-6;
            g.tick(1,false);
            check(g.shot==null, "Steering under the edge before firing");
            g.tick(-1,false);
            check(g.shot!=null,"Steering clear of the edge should fire immediately");

            g.start();
            g.autoFire=true;
            g.player=wall.left+50;
            Arrays.fill(wall.cells,false);
            for(int row=0;row<10;row++) {
                int cell=row*24+10;
                wall.cells[cell]=true;
                g.tick(0,false);
                check(g.shot==null,"One remaining cell in the lane must still block fire");
                wall.cells[cell]=false;
            }
            wall.repair();
            for(int j=10;j<240;j+=24) wall.cells[j]=false;
            int count=wall.count();
            g.tick(0,false);
            check(g.shot!=null,"An open channel should allow fire");
            for(int t=0;t<10;t++) g.tick(0,false);
            check(wall.count()==count,"A shot through a channel damaged the wall");

            g.start();
            check(g.autoFire,"New runs must restore auto-fire");
            g.autoFire=false;
            g.player=wall.left+60;
            int full=wall.count();
            g.tick(0,true);
            for(int t=0;t<12;t++) g.tick(0,false);
            check(wall.count()<full,"A deliberate manual shot can still hit cover");
        }
        System.out.println("Manual taps, release, all 480 covered positions, shield edges and open lanes passed");
    }
}
