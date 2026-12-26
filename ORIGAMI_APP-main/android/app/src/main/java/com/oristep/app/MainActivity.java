package com.oristep.app;

import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.TextView;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    private static final String TAG = "OristepStartup";
    private static final long STARTUP_TIMEOUT_MS = 15_000;
    private static final long PROBE_INTERVAL_MS = 250;
    private final Handler startupHandler = new Handler(Looper.getMainLooper());
    private final Runnable startupTimeout = () -> showRecovery("WebView startup timed out", null);
    private View startupOverlay;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        try {
            SplashScreen.installSplashScreen(this);
        } catch (RuntimeException error) {
            Log.w(TAG, "Could not install Android splash screen", error);
        }

        bridgeBuilder.addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                boolean crashed = true;
                if (detail != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    crashed = detail.didCrash();
                }
                showRecovery("WebView renderer exited; crashed=" + crashed, null);
                try {
                    if (view != null && view.getParent() instanceof ViewGroup) {
                        ((ViewGroup) view.getParent()).removeView(view);
                    }
                    if (bridge != null) {
                        bridge.onDestroy();
                    }
                } catch (RuntimeException error) {
                    Log.w(TAG, "Could not shut down the failed bridge", error);
                } finally {
                    bridge = null;
                    try {
                        if (view != null) {
                            view.destroy();
                        }
                    } catch (RuntimeException error) {
                        Log.w(TAG, "Could not destroy the failed WebView", error);
                    }
                }
                return true;
            }
        });

        try {
            super.onCreate(savedInstanceState);
            if (bridge == null) {
                showRecovery("Capacitor did not create a WebView bridge", null);
                return;
            }
            installStartupOverlay();
            startupHandler.postDelayed(startupTimeout, STARTUP_TIMEOUT_MS);
            startupHandler.post(this::checkWebStartup);
        } catch (RuntimeException error) {
            showRecovery("Capacitor initialization failed", error);
        }
    }

    private void installStartupOverlay() {
        try {
            ViewGroup content = findViewById(android.R.id.content);
            WebView webView = bridge != null ? bridge.getWebView() : null;
            if (content == null || webView == null) {
                showRecovery("Capacitor did not attach a WebView", null);
                return;
            }
            startupOverlay = getLayoutInflater().inflate(R.layout.startup_status, content, false);
            content.addView(startupOverlay);
            webView.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        } catch (RuntimeException error) {
            Log.e(TAG, "Failed to install startup overlay", error);
            showRecovery("Failed to install startup overlay", error);
        }
    }

    private void checkWebStartup() {
        if (startupOverlay == null || bridge == null || isFinishing() || isDestroyed()) return;

        WebView webView = bridge.getWebView();
        if (webView == null) {
            showRecovery("Capacitor WebView became unavailable during startup", null);
            return;
        }
        try {
            webView.evaluateJavascript(
                "document.documentElement && document.documentElement.getAttribute('data-oristep-startup')",
                result -> {
                    if (startupOverlay == null || isFinishing() || isDestroyed()) return;
                    if ("\"ready\"".equals(result) || "\"recovery\"".equals(result)) {
                        try {
                            webView.postVisualStateCallback(0, new WebView.VisualStateCallback() {
                                @Override
                                public void onComplete(long requestId) {
                                    revealWebView(webView);
                                }
                            });
                        } catch (RuntimeException error) {
                            Log.w(TAG, "Visual state callback failed, falling back to immediate reveal", error);
                            revealWebView(webView);
                        }
                    } else {
                        startupHandler.postDelayed(this::checkWebStartup, PROBE_INTERVAL_MS);
                    }
                }
            );
        } catch (RuntimeException error) {
            showRecovery("WebView could not report startup status", error);
        }
    }

    private void revealWebView(WebView webView) {
        if (startupOverlay == null || isFinishing() || isDestroyed()) return;
        try {
            startupHandler.removeCallbacksAndMessages(null);
            if (startupOverlay != null && startupOverlay.getParent() instanceof ViewGroup) {
                ((ViewGroup) startupOverlay.getParent()).removeView(startupOverlay);
            }
            startupOverlay = null;
            if (webView != null) {
                webView.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
            }
        } catch (RuntimeException error) {
            Log.e(TAG, "Error revealing WebView", error);
        }
    }

    private void showRecovery(String reason, RuntimeException error) {
        String logReason = reason != null ? reason : "Unknown startup failure";
        Log.e(TAG, logReason, error);
        try {
            startupHandler.removeCallbacksAndMessages(null);
            startupOverlay = null;
            if (isFinishing() || isDestroyed()) return;

            setContentView(R.layout.startup_status);
            TextView message = findViewById(R.id.startup_message);
            if (message != null) {
                message.setText(R.string.startup_failed);
            }
            View progress = findViewById(R.id.startup_progress);
            if (progress != null) {
                progress.setVisibility(View.GONE);
            }
            Button retry = findViewById(R.id.startup_retry);
            if (retry != null) {
                retry.setVisibility(View.VISIBLE);
                retry.setOnClickListener(view -> {
                    try {
                        recreate();
                    } catch (RuntimeException failure) {
                        Log.e(TAG, "Could not restart the Activity", failure);
                        if (message != null) {
                            message.setText(R.string.startup_restart_manually);
                        }
                    }
                });
            }
        } catch (RuntimeException recoveryError) {
            Log.e(TAG, "Error showing recovery UI", recoveryError);
        }
    }

    @Override
    public void onDestroy() {
        try {
            startupHandler.removeCallbacksAndMessages(null);
            startupOverlay = null;
        } catch (RuntimeException error) {
            Log.w(TAG, "Error cleaning up startup resources on destroy", error);
        }
        super.onDestroy();
    }
}
