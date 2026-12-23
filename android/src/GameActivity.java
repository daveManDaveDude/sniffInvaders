package uk.co.davemandave.sniffinvaders.tv;

import android.app.Activity;
import android.os.Bundle;
import uk.co.davemandave.controls.Gamepad;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.WindowInsets;
import android.view.WindowManager;

public final class GameActivity extends Activity implements Gamepad.Listener {
    private GameView view;
    private Gamepad gamepad;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setDecorFitsSystemWindows(false);
        view=new GameView(this);
        gamepad=new Gamepad(this,this);
        setContentView(view);
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) getWindow().getInsetsController().hide(WindowInsets.Type.systemBars());
        else if (view!=null) {gamepad.reset();view.interrupt();}
    }

    @Override public void onPause() {
        gamepad.stop();
        view.interrupt();
        view.awake(false);
        super.onPause();
    }
    @Override public void onResume() {
        super.onResume();
        gamepad.start();
        view.awake(true);
    }
    @Override public void onDestroy() {
        view.release();
        super.onDestroy();
    }
    @Override public void onBackPressed() {
        if(!view.back()) finish();
    }

    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        if(view==null || event.getAction()==KeyEvent.ACTION_MULTIPLE) return super.dispatchKeyEvent(event);
        if(gamepad.key(event)) return true;
        boolean down=event.getAction()==KeyEvent.ACTION_DOWN;
        boolean fresh=down && event.getRepeatCount()==0;
        if(fresh && view.padMode) {
            switch(event.getKeyCode()) {
                case KeyEvent.KEYCODE_DPAD_LEFT: case KeyEvent.KEYCODE_DPAD_RIGHT:
                case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_DPAD_UP:
                case KeyEvent.KEYCODE_DPAD_DOWN: case KeyEvent.KEYCODE_BACK:
                case KeyEvent.KEYCODE_A: case KeyEvent.KEYCODE_D: case KeyEvent.KEYCODE_SPACE:
                case KeyEvent.KEYCODE_ENTER: case KeyEvent.KEYCODE_NUMPAD_ENTER:
                case KeyEvent.KEYCODE_P: case KeyEvent.KEYCODE_ESCAPE:
                case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: case KeyEvent.KEYCODE_MEDIA_PLAY:
                case KeyEvent.KEYCODE_PROG_RED: case KeyEvent.KEYCODE_MEDIA_PAUSE:
                    view.useRemote();gamepad.reset();break;
                default: break;
            }
        }
        switch(event.getKeyCode()) {
            case KeyEvent.KEYCODE_DPAD_LEFT: case KeyEvent.KEYCODE_A:
                view.steer(-1,down,fresh); break;
            case KeyEvent.KEYCODE_DPAD_RIGHT: case KeyEvent.KEYCODE_D:
                view.steer(1,down,fresh); break;
            case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER:
            case KeyEvent.KEYCODE_PROG_RED: case KeyEvent.KEYCODE_MEDIA_PLAY:
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:
            case KeyEvent.KEYCODE_SPACE:
                view.trigger(event.getKeyCode(),down,fresh); break;
            case KeyEvent.KEYCODE_DPAD_UP: case KeyEvent.KEYCODE_G:
                if(fresh) view.graphics(); break;
            case KeyEvent.KEYCODE_DPAD_DOWN: case KeyEvent.KEYCODE_M:
                if(fresh) view.sound(); break;
            case KeyEvent.KEYCODE_MEDIA_PAUSE:
            case KeyEvent.KEYCODE_P:
                if(fresh) view.playPause(); break;
            case KeyEvent.KEYCODE_BACK: case KeyEvent.KEYCODE_ESCAPE:
                if(!down && !event.isCanceled()) onBackPressed();
                break;
            default: return super.dispatchKeyEvent(event);
        }
        return true;
    }

    @Override public boolean dispatchGenericMotionEvent(MotionEvent event) {
        return gamepad.motion(event) || super.dispatchGenericMotionEvent(event);
    }
    @Override public void padChanged(int before,int now) {
        if(!view.padInput(before,now)) finish();
    }
    @Override public void padLost() {
        if(view.padMode) {view.useRemote();view.interrupt();}
    }
}
