package com.heyvian.blindzone;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;

public final class GameActivity extends Activity {
    private static final String ASSET_HOST = "appassets.androidplatform.net";
    private static final String ENTRY = "https://" + ASSET_HOST + "/index.html";
    private WebView game;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout surface = new FrameLayout(this);
        surface.setBackgroundColor(Color.rgb(220, 235, 211));
        game = new WebView(this);
        game.setBackgroundColor(Color.rgb(220, 235, 211));
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        surface.addView(game, new FrameLayout.LayoutParams(-1, -1));
        setContentView(surface);

        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        surface.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets edges = insets.getInsets(WindowInsets.Type.displayCutout() | WindowInsets.Type.systemBars());
                view.setPadding(edges.left, edges.top, edges.right, edges.bottom);
            } else {
                DisplayCutout cutout = insets.getDisplayCutout();
                if (cutout != null) view.setPadding(cutout.getSafeInsetLeft(), cutout.getSafeInsetTop(),
                        cutout.getSafeInsetRight(), cutout.getSafeInsetBottom());
            }
            return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : insets.consumeSystemWindowInsets();
        });
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSupportMultipleWindows(false);
        game.setWebViewClient(new OfflineClient());
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::backToMenu);
        }
        game.loadUrl(ENTRY);
        fillScreen();
    }

    private void fillScreen() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
                    View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN |
                    View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) fillScreen();
    }

    @Override protected void onPause() {
        if (game != null) {
            game.evaluateJavascript("window.blindZoneSetActive?.(false)", null);
            game.onPause();
        }
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (game != null) {
            game.onResume();
            game.evaluateJavascript("window.blindZoneSetActive?.(true)", null);
        }
        fillScreen();
    }

    @Override public void onBackPressed() {
        backToMenu();
    }

    private void backToMenu() {
        if (game == null) return;
        game.evaluateJavascript("window.blindZoneBack?.() === true", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }

    @Override protected void onDestroy() {
        if (game != null) {
            ((FrameLayout) game.getParent()).removeView(game);
            game.destroy();
            game = null;
        }
        super.onDestroy();
    }

    // Serve packaged files under a stable secure origin for WebGL and saves.
    // The app needs neither a local web server nor Internet permission.
    private final class OfflineClient extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !ENTRY.equals(request.getUrl().toString());
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            String path = url.getPath();
            if (!"https".equals(url.getScheme()) || !ASSET_HOST.equals(url.getHost()) ||
                    url.getPort() != -1 || path == null || path.length() < 2 ||
                    path.contains("..") || path.contains("\\") || !"GET".equals(request.getMethod())) {
                return error(403, "Forbidden");
            }
            String asset = path.substring(1);
            try {
                InputStream data = getAssets().open(asset);
                String type = contentType(asset);
                String encoding = type.startsWith("text/") || type.equals("application/javascript") ? "UTF-8" : null;
                return new WebResourceResponse(type, encoding, data);
            } catch (IOException missing) {
                return error(404, "Not Found");
            }
        }

        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            ((FrameLayout) view.getParent()).removeView(view);
            view.destroy();
            game = null;
            recreate();
            return true;
        }
    }

    private static String contentType(String path) {
        String extension = path.substring(path.lastIndexOf('.') + 1);
        return switch (extension) {
            case "html" -> "text/html";
            case "css" -> "text/css";
            case "js" -> "application/javascript";
            case "webp" -> "image/webp";
            case "png" -> "image/png";
            case "svg" -> "image/svg+xml";
            case "woff2" -> "font/woff2";
            case "ttf" -> "font/ttf";
            case "txt" -> "text/plain";
            default -> "application/octet-stream";
        };
    }

    private static WebResourceResponse error(int code, String response) {
        return new WebResourceResponse("text/plain", "UTF-8", code, response, Collections.emptyMap(),
                new ByteArrayInputStream(new byte[0]));
    }
}
