package uk.co.davemandave.controls;

import android.content.Context;
import android.hardware.input.InputManager;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import static uk.co.davemandave.controls.PadState.*;

/**
 * Foreground-only Android gamepad adapter. The OS owns pairing. Feed this the
 * Activity's key and motion events before the remote or WebView sees them.
 */
public final class Gamepad implements InputManager.InputDeviceListener {
    public interface Listener {
        void padChanged(int before, int now);
        void padLost();
    }
    private static final int NONE=Integer.MIN_VALUE;
    private final InputManager devices;
    private final Listener listener;
    private final PadState pad=new PadState();
    private int owner=NONE;
    private boolean listening;

    public Gamepad(Context context, Listener listener) {
        devices=context.getSystemService(InputManager.class);
        this.listener=listener;
    }
    public void start() {
        if(!listening) devices.registerInputDeviceListener(this,null);
        listening=true;
    }
    public void stop() {
        if(listening) devices.unregisterInputDeviceListener(this);
        listening=false;
        reset();
    }
    public void reset() {
        owner=NONE;
        pad.clear();
    }
    @Override public void onInputDeviceAdded(int id) {}
    @Override public void onInputDeviceRemoved(int id) {
        if(id==owner) {
            reset();
            listener.padLost();
        }
    }
    @Override public void onInputDeviceChanged(int id) {
        if(id==owner && !controller(devices.getInputDevice(id))) onInputDeviceRemoved(id);
    }
    private static boolean controller(InputDevice device) {
        return device!=null && (device.supportsSource(InputDevice.SOURCE_JOYSTICK)
            || device.supportsSource(InputDevice.SOURCE_GAMEPAD));
    }
    private static int bit(KeyEvent event) {
        // Button codes are unambiguous even when delivered as keyboard events.
        switch(event.getKeyCode()) {
            case KeyEvent.KEYCODE_BUTTON_A: return CROSS;
            case KeyEvent.KEYCODE_BUTTON_B: return CIRCLE;
            case KeyEvent.KEYCODE_BUTTON_X: return SQUARE;
            case KeyEvent.KEYCODE_BUTTON_Y: return TRIANGLE;
            case KeyEvent.KEYCODE_BUTTON_L1: return L1;
            case KeyEvent.KEYCODE_BUTTON_R1: return R1;
            case KeyEvent.KEYCODE_BUTTON_L2: return L2;
            case KeyEvent.KEYCODE_BUTTON_R2: return R2;
            case KeyEvent.KEYCODE_BUTTON_SELECT: return CREATE;
            case KeyEvent.KEYCODE_BUTTON_START: return OPTIONS;
        }
        if(!event.isFromSource(InputDevice.SOURCE_GAMEPAD) && !controller(event.getDevice())) return 0;
        switch(event.getKeyCode()) {
            case KeyEvent.KEYCODE_DPAD_LEFT: return LEFT;
            case KeyEvent.KEYCODE_DPAD_RIGHT: return RIGHT;
            case KeyEvent.KEYCODE_DPAD_UP: return UP;
            case KeyEvent.KEYCODE_DPAD_DOWN: return DOWN;
            case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER: return CROSS;
            case KeyEvent.KEYCODE_BACK: return CIRCLE;
            case KeyEvent.KEYCODE_MENU: return OPTIONS;
            default: return 0; // System Home, PS, volume etc. stay with the OS.
        }
    }
    public boolean key(KeyEvent event) {
        int button=bit(event);
        if(button==0 || event.getAction()==KeyEvent.ACTION_MULTIPLE) return false;
        if(!listening || event.getRepeatCount()!=0 && event.getAction()==KeyEvent.ACTION_DOWN) return true;
        int id=event.getDeviceId(), before=pad.value();
        if(id!=owner && (before!=0 || event.getAction()==KeyEvent.ACTION_UP)) return true;
        pad.button(button,event.getAction()==KeyEvent.ACTION_DOWN);
        emit(id,before);
        return true;
    }
    public boolean motion(MotionEvent e) {
        if(!e.isFromSource(InputDevice.SOURCE_JOYSTICK)) return false;
        int id=e.getDeviceId();
        if(e.getAction()==MotionEvent.ACTION_CANCEL) {onInputDeviceRemoved(id);return true;}
        if(e.getAction()!=MotionEvent.ACTION_MOVE) return false;
        if(!listening || id!=owner && pad.value()!=0) return true;
        // A quick flick may begin and end in the same batched MotionEvent.
        for(int i=0;i<=e.getHistorySize();i++) {
            int before=pad.value();
            pad.motion(axis(e,MotionEvent.AXIS_X,i),axis(e,MotionEvent.AXIS_Y,i),
                axis(e,MotionEvent.AXIS_Z,i),axis(e,MotionEvent.AXIS_RZ,i),
                axis(e,MotionEvent.AXIS_HAT_X,i),axis(e,MotionEvent.AXIS_HAT_Y,i),
                Math.max(axis(e,MotionEvent.AXIS_LTRIGGER,i),axis(e,MotionEvent.AXIS_BRAKE,i)),
                Math.max(axis(e,MotionEvent.AXIS_RTRIGGER,i),axis(e,MotionEvent.AXIS_GAS,i)));
            emit(id,before);
        }
        return true;
    }
    private static float axis(MotionEvent e, int code, int i) {
        return i==e.getHistorySize()?e.getAxisValue(code):e.getHistoricalAxisValue(code,i);
    }
    private void emit(int id, int before) {
        int now=pad.value();
        if(before==now) return;
        owner=id;
        listener.padChanged(before,now);
    }
}
