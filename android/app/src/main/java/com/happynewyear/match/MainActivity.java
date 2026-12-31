package com.happynewyear.match;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.net.URI;

public class MainActivity extends Activity {
    private static final int BACKGROUND = Color.rgb(25, 24, 56);
    private WebView browser;
    private LinearLayout root;
    private TextView error;
    private String lastAddress;

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        lastAddress = getPreferences(MODE_PRIVATE).getString("server", "");
        if (isServerAddress(lastAddress)) openGame(lastAddress);
        else showSetup("");
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private void makeRoot() {
        if (browser != null) {
            ((ViewGroup) browser.getParent()).removeView(browser);
            browser.destroy();
            browser = null;
        }
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(BACKGROUND);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                var bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            } else {
                view.setPadding(0, insets.getSystemWindowInsetTop(), 0, insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
        setContentView(root);
    }

    private void showSetup(String message) {
        makeRoot();
        LinearLayout form = new LinearLayout(this);
        form.setOrientation(LinearLayout.VERTICAL);
        form.setPadding(dp(22), dp(28), dp(22), dp(16));
        root.addView(form);

        TextView title = new TextView(this);
        title.setText("一二布布跨年默契卷");
        title.setTextSize(26);
        form.addView(title);

        TextView hint = new TextView(this);
        hint.setText("粘贴房主发给你的游戏地址或邀请链接。");
        hint.setPadding(0, dp(16), 0, dp(8));
        form.addView(hint);

        EditText address = new EditText(this);
        address.setHint("https://…");
        address.setSingleLine(true);
        address.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        address.setText(lastAddress);
        form.addView(address, new LinearLayout.LayoutParams(-1, -2));

        error = new TextView(this);
        error.setText(message);
        error.setTextColor(Color.rgb(255, 199, 135));
        form.addView(error);

        Button connect = new Button(this);
        connect.setText("打开游戏");
        connect.setOnClickListener(view -> {
            String value = address.getText().toString().trim();
            if (isServerAddress(value)) openGame(value);
            else error.setText("请输入 HTTPS 地址，或以 http:// 开头的局域网 IP 地址。");
        });
        form.addView(connect, new LinearLayout.LayoutParams(-1, -2));
    }

    private static boolean isServerAddress(String value) {
        try {
            URI parsed = URI.create(value);
            String host = parsed.getHost();
            if (host == null || parsed.getUserInfo() != null) return false;
            if ("https".equalsIgnoreCase(parsed.getScheme())) return true;
            return "http".equalsIgnoreCase(parsed.getScheme())
                && host.matches("127\\.0\\.0\\.1|10\\.(?:[0-9]{1,3}\\.){2}[0-9]{1,3}|192\\.168\\.[0-9]{1,3}\\.[0-9]{1,3}|172\\.(?:1[6-9]|2[0-9]|3[01])\\.[0-9]{1,3}\\.[0-9]{1,3}");
        } catch (IllegalArgumentException invalid) {
            return false;
        }
    }

    private void openGame(String url) {
        makeRoot();
        lastAddress = url;
        getPreferences(MODE_PRIVATE).edit().putString("server", url).apply();
        Button change = new Button(this, null, android.R.attr.borderlessButtonStyle);
        change.setText("更换游戏地址");
        change.setOnClickListener(view -> showSetup(""));
        root.addView(change, new LinearLayout.LayoutParams(-1, dp(42)));

        Uri origin = Uri.parse(url);
        browser = new WebView(this);
        browser.setBackgroundColor(BACKGROUND);
        browser.getSettings().setJavaScriptEnabled(true);
        browser.getSettings().setDomStorageEnabled(true);
        browser.getSettings().setAllowFileAccess(false);
        browser.getSettings().setAllowContentAccess(false);
        browser.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri target = request.getUrl();
                return !origin.getScheme().equals(target.getScheme())
                    || !origin.getHost().equals(target.getHost())
                    || origin.getPort() != target.getPort();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError failure) {
                if (request.isForMainFrame()) {
                    view.post(() -> {
                        if (browser == view) showSetup("连不上游戏服务器，请检查地址和电脑上的后端。");
                    });
                }
            }
        });
        root.addView(browser, new LinearLayout.LayoutParams(-1, 0, 1));
        browser.loadUrl(url);
    }
}
