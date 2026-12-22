package uk.co.davemandave.sniffinvaders.tv;

import android.app.Activity;
import android.os.Bundle;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.WindowInsets;
import android.view.WindowManager;

public final class GameActivity extends Activity {
    private GameView view;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setDecorFitsSystemWindows(false);
        view=new GameView(this);
        setContentView(view);
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) getWindow().getInsetsController().hide(WindowInsets.Type.systemBars());
        else if (view!=null) view.interrupt();
    }

    @Override public void onPause() {
        view.interrupt();
        view.awake(false);
        super.onPause();
    }
    @Override public void onResume() {
        super.onResume();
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
        boolean down=event.getAction()==KeyEvent.ACTION_DOWN;
        boolean fresh=down && event.getRepeatCount()==0;
        switch(event.getKeyCode()) {
            case KeyEvent.KEYCODE_DPAD_LEFT: case KeyEvent.KEYCODE_A:
                view.steer(-1,down,fresh); break;
            case KeyEvent.KEYCODE_DPAD_RIGHT: case KeyEvent.KEYCODE_D:
                view.steer(1,down,fresh); break;
            case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER: case KeyEvent.KEYCODE_BUTTON_A:
            case KeyEvent.KEYCODE_PROG_RED: case KeyEvent.KEYCODE_MEDIA_PLAY:
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:
            case KeyEvent.KEYCODE_SPACE: case KeyEvent.KEYCODE_BUTTON_R1: case KeyEvent.KEYCODE_BUTTON_R2:
                view.trigger(event.getKeyCode(),down,fresh); break;
            case KeyEvent.KEYCODE_DPAD_UP: case KeyEvent.KEYCODE_G: case KeyEvent.KEYCODE_BUTTON_X:
                if(fresh) view.graphics(); break;
            case KeyEvent.KEYCODE_DPAD_DOWN: case KeyEvent.KEYCODE_M: case KeyEvent.KEYCODE_BUTTON_Y:
                if(fresh) view.sound(); break;
            case KeyEvent.KEYCODE_BUTTON_START: case KeyEvent.KEYCODE_MEDIA_PAUSE:
            case KeyEvent.KEYCODE_P:
                if(fresh) view.playPause(); break;
            case KeyEvent.KEYCODE_BACK: case KeyEvent.KEYCODE_ESCAPE: case KeyEvent.KEYCODE_BUTTON_B:
                if(!down && !event.isCanceled()) onBackPressed();
                break;
            default: return super.dispatchKeyEvent(event);
        }
        return true;
    }

    @Override public boolean onGenericMotionEvent(MotionEvent event) {
        if(event.isFromSource(InputDevice.SOURCE_JOYSTICK) && event.getAction()==MotionEvent.ACTION_MOVE) {
            float x=event.getAxisValue(MotionEvent.AXIS_HAT_X);
            if(Math.abs(x)<.3f) x=event.getAxisValue(MotionEvent.AXIS_X);
            view.analog=x<-.35f ? -1 : x>.35f ? 1 : 0;
            return true;
        }
        return super.onGenericMotionEvent(event);
    }
}
