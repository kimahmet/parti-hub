package app.partihub.oyun;

import android.content.pm.ActivityInfo;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Kim Bu?: the WebView cannot lock orientation itself, so the page asks for sensor landscape (works even with rotation lock on)
        getBridge().getWebView().addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void landscape(boolean on) {
                runOnUiThread(() -> setRequestedOrientation(on ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED));
            }
        }, "SamataNative");
        // Back button goes to the page first: in a game it opens the menu; only on the home screen it leaves the app.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                getBridge().getWebView().evaluateJavascript("window.hubBack?hubBack():false", v -> {
                    if (!"true".equals(v)) moveTaskToBack(true);
                });
            }
        });
    }
}
