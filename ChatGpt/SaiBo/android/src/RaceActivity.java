package io.github.sagihello.saibo;

import android.annotation.TargetApi;
import android.app.Activity;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** Fullscreen local game host. No network, external intents or JS-to-Java bridge. */
public final class RaceActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/index.html";
    private static final int INK = 0xff060a17;
    private FrameLayout root;
    private WebView page;
    private int edge, top, bottom;
    private boolean loaded, inBackground, waitingBack;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        Window win = getWindow();
        win.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams params = win.getAttributes();
            params.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            win.setAttributes(params);
        }
        if (Build.VERSION.SDK_INT >= 30) win.setDecorFitsSystemWindows(false);
        if (Build.VERSION.SDK_INT >= 33) Back.register(this);
        root = new FrameLayout(this);
        root.setBackgroundColor(INK);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            int x = 0, y = 0, b = 0;
            if (Build.VERSION.SDK_INT >= 28) {
                DisplayCutout cutout = insets.getDisplayCutout();
                if (cutout != null) {
                    x = Math.max(cutout.getSafeInsetLeft(), cutout.getSafeInsetRight());
                    y = cutout.getSafeInsetTop();
                    b = cutout.getSafeInsetBottom();
                }
            }
            if (Build.VERSION.SDK_INT >= 29) {
                android.graphics.Insets mandatory = insets.getMandatorySystemGestureInsets();
                // A hidden three-button navigation bar can still report its full
                // height after rotation. Reserve the gesture edge, not the hidden bar.
                int gestureEdge = Math.round(16 * getResources().getDisplayMetrics().density);
                b = Math.max(b, Math.min(mandatory.bottom, gestureEdge));
            }
            if (x != edge || y != top || b != bottom) {
                edge = x; top = y; bottom = b;
                pushInsets();
            }
            return insets;
        });
        setContentView(root);
        immerse();
        openGame();
    }

    private void immerse() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = window.getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            window.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    private void pushInsets() {
        if (page != null && loaded)
            page.evaluateJavascript("window.apexInsets(" + edge + "," + top + "," + bottom + ")", null);
    }

    private void openGame() {
        loaded = false;
        waitingBack = false;
        root.removeAllViews();
        ImageView intro = new ImageView(this);
        intro.setImageResource(R.drawable.mark);
        int size = (int) (122 * getResources().getDisplayMetrics().density);
        root.addView(intro, new FrameLayout.LayoutParams(size, size, Gravity.CENTER));
        try {
            WebView w = new WebView(this);
            page = w;
            w.setBackgroundColor(INK);
            w.setAlpha(0);
            w.setOverScrollMode(View.OVER_SCROLL_NEVER);
            w.setHorizontalScrollBarEnabled(false);
            w.setVerticalScrollBarEnabled(false);
            w.setHapticFeedbackEnabled(false);
            w.setLongClickable(false);
            WebSettings s = w.getSettings();
            s.setJavaScriptEnabled(true);
            s.setDomStorageEnabled(true);
            s.setAllowFileAccess(false);
            s.setAllowContentAccess(false);
            s.setBlockNetworkLoads(true);
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            s.setMediaPlaybackRequiresUserGesture(false);
            s.setSupportZoom(false);
            s.setSupportMultipleWindows(false);
            s.setTextZoom(100);
            s.setUseWideViewPort(true);
            s.setLoadWithOverviewMode(false);
            s.setCacheMode(WebSettings.LOAD_NO_CACHE);
            if (Build.VERSION.SDK_INT >= 29 && Build.VERSION.SDK_INT < 33)
                s.setForceDark(WebSettings.FORCE_DARK_OFF);
            w.setWebChromeClient(new WebChromeClient());
            w.setWebViewClient(new LocalClient());
            root.addView(w, new FrameLayout.LayoutParams(-1, -1));
            w.requestFocus();
            w.loadUrl(START);
        } catch (RuntimeException | LinkageError unavailable) {
            problem("未能启动本机的 Android 系统 WebView。请启用或更新系统 WebView 后重试。");
        }
    }

    private void problem(String detail) {
        discardPage();
        root.removeAllViews();
        LinearLayout box = new LinearLayout(this);
        box.setGravity(Gravity.CENTER);
        box.setOrientation(LinearLayout.VERTICAL);
        int pad = Math.round(28 * getResources().getDisplayMetrics().density);
        box.setPadding(pad, 0, pad, 0);
        TextView info = new TextView(this);
        info.setText("霓虹疾速  /  NEON APEX\n\n" + detail + "\n");
        info.setTextSize(17);
        info.setGravity(Gravity.CENTER);
        info.setTextColor(Color.WHITE);
        box.addView(info);
        Button retry = new Button(this);
        retry.setText("重新加载");
        retry.setOnClickListener(v -> openGame());
        box.addView(retry);
        root.addView(box, new FrameLayout.LayoutParams(-1, -1));
    }

    private static String contentType(String path) {
        switch (path) {
            case "/index.html": return "text/html";
            case "/game.js": return "application/javascript";
            case "/style.css": return "text/css";
            case "/assets/afterburn.mp3": return "audio/mpeg";
            case "/assets/rajdhani-700.woff2": return "font/woff2";
            case "/assets/icon.svg": return "image/svg+xml";
            case "/assets/ignition.webp": return "image/webp";
            default: return null;
        }
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
            null, new ByteArrayInputStream(new byte[0]));
    }

    private final class LocalClient extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !START.equals(request.getUrl().toString());
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest req) {
            Uri uri = req.getUrl();
            if (!"GET".equals(req.getMethod()) || !"https".equals(uri.getScheme())
                || !HOST.equals(uri.getEncodedAuthority())) return missing();
            String path = uri.getEncodedPath();
            if (path == null) return missing();
            String mime = contentType(path);
            if (mime == null) return missing();
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-store");
            headers.put("X-Content-Type-Options", "nosniff");
            if (path.equals("/index.html")) headers.put("Content-Security-Policy",
                "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
                "font-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; " +
                "connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
            try {
                InputStream data = getAssets().open("site" + path, AssetManager.ACCESS_STREAMING);
                String charset = (mime.startsWith("text/") || mime.endsWith("javascript")
                    || mime.endsWith("+xml")) ? "UTF-8" : null;
                return new WebResourceResponse(mime, charset, 200, "OK", headers, data);
            } catch (IOException e) {
                return missing();
            }
        }
        @Override public void onPageFinished(WebView w, String url) {
            if (w != page) return;
            w.evaluateJavascript("typeof window.apexBack === 'function' && " +
                "document.getElementById('game').dataset.screen === 'home'", value -> {
                if (page != w || isDestroyed()) return;
                if (!"true".equals(value)) {
                    problem("本机网页组件未能载入游戏。请更新 Android 系统 WebView 并确认设备支持 WebGL 2。");
                    return;
                }
                loaded = true;
                pushInsets();
                w.animate().alpha(1f).setDuration(140).start();
                if (inBackground) pauseGame();
            });
        }
        @Override public boolean onRenderProcessGone(WebView w, RenderProcessGoneDetail detail) {
            if (w == page) problem("图形进程已结束。关闭其他应用后重试，进入游戏后可将画质切到流畅。");
            return true;
        }
    }

    private void goBack() {
        WebView current = page;
        if (current == null || !loaded) {
            finish();
            return;
        }
        if (waitingBack) return;
        waitingBack = true;
        current.evaluateJavascript("window.apexBack()", value -> {
            waitingBack = false;
            if (page == current && "false".equals(value)) moveTaskToBack(true);
        });
    }

    @TargetApi(33)
    private static final class Back {
        static void register(RaceActivity activity) {
            activity.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, activity::goBack);
        }
    }

    @Override public void onBackPressed() { goBack(); }

    private void pauseGame() {
        if (page == null) return;
        if (loaded) page.evaluateJavascript("window.apexSuspend()", null);
        page.onPause();
    }
    @Override protected void onPause() {
        inBackground = true;
        pauseGame();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        inBackground = false;
        if (page != null) page.onResume();
        immerse();
    }
    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) immerse();
    }
    private void discardPage() {
        loaded = false;
        WebView old = page;
        page = null;
        if (old != null) {
            root.removeView(old);
            old.destroy();
        }
    }
    @Override protected void onDestroy() {
        discardPage();
        super.onDestroy();
    }
}
