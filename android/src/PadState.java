package uk.co.davemandave.controls;

/**
 * One player's digital controls, independent of Android. Bits 0..15 use the
 * standard browser Gamepad order. Each stick occupies a separate direction
 * nibble so a platformer can ignore vertical motion while menus can use it.
 */
public final class PadState {
    public static final int CROSS=1, CIRCLE=2, SQUARE=4, TRIANGLE=8,
        L1=16, R1=32, L2=64, R2=128, CREATE=256, OPTIONS=512,
        UP=4096, DOWN=8192, LEFT=16384, RIGHT=32768,
        DPAD=UP|DOWN|LEFT|RIGHT;
    private int keys, axes;
    public int value() { return keys|axes; }
    public void clear() { keys=axes=0; }

    public void button(int bit, boolean down) {
        keys=down ? keys|bit : keys&~bit;
    }
    private int axis(float v, int negative, int positive) {
        if(v<=-0.50f || (v<=-0.32f && (axes&negative)!=0)) return negative;
        if(v>=0.50f || (v>=0.32f && (axes&positive)!=0)) return positive;
        return 0;
    }
    // Keep key, hat and trigger events independent. Some drivers send both.
    public void motion(float x, float y, float rx, float ry, float hatX, float hatY,
                       float l2, float r2) {
        axes=axis(hatX,LEFT,RIGHT)|axis(hatY,UP,DOWN)
            |axis(x,LEFT<<4,RIGHT<<4)|axis(y,UP<<4,DOWN<<4)
            |axis(rx,LEFT<<8,RIGHT<<8)|axis(ry,UP<<8,DOWN<<8)
            |axis(l2,0,L2)|axis(r2,0,R2);
    }
    public static int directions(int bits, boolean verticalStick) {
        int dpad=bits&DPAD;
        int stick=(bits>>4)&(verticalStick?DPAD:LEFT|RIGHT);
        return dpad!=0 ? dpad : stick;
    }
    public static int rightStick(int bits) { return (bits>>8)&DPAD; }

    /** A single menu or cursor step, with stable diagonals and no opposite pairs. */
    public static int cardinal(int directions) {
        int vertical=directions&(UP|DOWN);
        if(vertical==UP || vertical==DOWN) return vertical;
        int horizontal=directions&(LEFT|RIGHT);
        return horizontal==(LEFT|RIGHT)?0:horizontal;
    }
}
