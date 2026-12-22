package app.airfly;

import android.Manifest;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.webkit.DownloadListener;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.URL;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Airfly for Android: connects to the Airfly app running on a computer in the
 * same Wi-Fi network and shows it in a full-screen WebView.
 */
public class MainActivity extends Activity {
    private static final int REQ_FILES = 1;
    private static final int REQ_STORAGE = 2;
    private static final int DEFAULT_PORT = 3000;
    private static final String PREF_SERVER = "server";

    private static final int BG = Color.parseColor("#020617");
    private static final int CARD = Color.parseColor("#0f172a");
    private static final int BORDER = Color.parseColor("#1e293b");
    private static final int ACCENT = Color.parseColor("#4f46e5");
    private static final int TEXT = Color.parseColor("#e2e8f0");
    private static final int MUTED = Color.parseColor("#94a3b8");

    private final Handler ui = new Handler(Looper.getMainLooper());
    private SharedPreferences prefs;
    private WebView web;
    private View connectView;
    private EditText addressInput;
    private TextView statusText;
    private Button connectButton;
    private Button findButton;
    private String serverUrl;
    private ValueCallback<Uri[]> fileCallback;
    private Uri cameraUri;
    private ExecutorService scanPool;
    private final AtomicBoolean busy = new AtomicBoolean(false);

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences("airfly", MODE_PRIVATE);
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(BG);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BG);
        web = createWebView();
        web.setVisibility(View.GONE);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        connectView = createConnectView();
        root.addView(connectView, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);

        if (Build.VERSION.SDK_INT < 29
                && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] {Manifest.permission.WRITE_EXTERNAL_STORAGE}, REQ_STORAGE);
        }

        String saved = prefs.getString(PREF_SERVER, "");
        if (saved.length() > 0) {
            addressInput.setText(saved.replaceFirst("^https?://", ""));
            connect(saved, true);
        }
    }

    // ---------------------------------------------------------------- UI

    private int dp(float v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()));
    }

    private GradientDrawable rounded(int color, int strokeColor, float radiusDp) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color);
        d.setCornerRadius(dp(radiusDp));
        if (strokeColor != 0) d.setStroke(dp(1), strokeColor);
        return d;
    }

    private Button button(String label, boolean primary) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(primary ? Color.WHITE : TEXT);
        b.setTextSize(15);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setBackground(rounded(primary ? ACCENT : CARD, primary ? 0 : BORDER, 14));
        b.setStateListAnimator(null);
        return b;
    }

    private TextView text(String s, float sizeSp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sizeSp);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER_HORIZONTAL);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private View createConnectView() {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(BG);

        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setPadding(dp(28), dp(40), dp(28), dp(40));
        scroll.addView(box, new FrameLayout.LayoutParams(-1, -2));

        ImageView icon = new ImageView(this);
        icon.setImageResource(R.mipmap.ic_launcher);
        LinearLayout.LayoutParams iconLp = new LinearLayout.LayoutParams(dp(84), dp(84));
        iconLp.gravity = Gravity.CENTER_HORIZONTAL;
        box.addView(icon, iconLp);

        TextView title = text("Airfly", 30, Color.WHITE, true);
        title.setPadding(0, dp(14), 0, dp(4));
        box.addView(title);
        box.addView(text("Fast offline file sharing over Wi-Fi", 14, MUTED, false));

        TextView help = text(
                "Start Airfly on your computer, keep this phone on the same Wi-Fi, "
                        + "then tap \"Find Airfly\" or type the address Airfly shows (for example 192.168.1.5:3000).",
                13, MUTED, false);
        help.setPadding(0, dp(26), 0, dp(18));
        box.addView(help);

        findButton = button("Find Airfly on this Wi-Fi", true);
        box.addView(findButton, new LinearLayout.LayoutParams(-1, dp(52)));
        findButton.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { findAutomatically(); }
        });

        TextView or = text("or enter the address", 12, MUTED, false);
        or.setPadding(0, dp(18), 0, dp(8));
        box.addView(or);

        addressInput = new EditText(this);
        addressInput.setHint("192.168.1.5:3000");
        addressInput.setHintTextColor(Color.parseColor("#475569"));
        addressInput.setTextColor(Color.WHITE);
        addressInput.setTextSize(16);
        addressInput.setSingleLine(true);
        addressInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        addressInput.setImeOptions(EditorInfo.IME_ACTION_GO);
        addressInput.setPadding(dp(16), 0, dp(16), 0);
        addressInput.setBackground(rounded(CARD, BORDER, 14));
        box.addView(addressInput, new LinearLayout.LayoutParams(-1, dp(52)));
        addressInput.setOnEditorActionListener(new TextView.OnEditorActionListener() {
            @Override public boolean onEditorAction(TextView v, int actionId, KeyEvent event) {
                connectFromInput();
                return true;
            }
        });

        connectButton = button("Connect", false);
        LinearLayout.LayoutParams connectLp = new LinearLayout.LayoutParams(-1, dp(52));
        connectLp.topMargin = dp(10);
        box.addView(connectButton, connectLp);
        connectButton.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { connectFromInput(); }
        });

        statusText = text("", 13, MUTED, false);
        statusText.setPadding(0, dp(18), 0, 0);
        box.addView(statusText);
        return scroll;
    }

    private void setStatus(final String message, final boolean error) {
        statusText.setText(message);
        statusText.setTextColor(error ? Color.parseColor("#f87171") : MUTED);
    }

    private void setBusy(boolean value) {
        busy.set(value);
        findButton.setEnabled(!value);
        connectButton.setEnabled(!value);
        findButton.setAlpha(value ? 0.6f : 1f);
        connectButton.setAlpha(value ? 0.6f : 1f);
    }

    private void hideKeyboard() {
        InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
        if (imm != null) imm.hideSoftInputFromWindow(addressInput.getWindowToken(), 0);
    }

    private void showConnectScreen(String message, boolean error) {
        web.setVisibility(View.GONE);
        connectView.setVisibility(View.VISIBLE);
        setBusy(false);
        setStatus(message, error);
    }

    // ---------------------------------------------------------------- Connecting

    /** Turns "192.168.1.5", "192.168.1.5:3000" or a full URL into a base URL. */
    static String normalize(String input) {
        String s = input.trim();
        if (s.length() == 0) return null;
        if (!s.startsWith("http://") && !s.startsWith("https://")) s = "http://" + s;
        while (s.endsWith("/")) s = s.substring(0, s.length() - 1);
        Uri uri = Uri.parse(s);
        if (uri.getHost() == null || uri.getHost().length() == 0) return null;
        String base = uri.getScheme() + "://" + uri.getHost();
        if (uri.getPort() != -1) base += ":" + uri.getPort();
        else if ("http".equals(uri.getScheme())) base += ":" + DEFAULT_PORT;
        return base;
    }

    /** True if an Airfly server answers at the given base URL. */
    static boolean isAirfly(String baseUrl, int connectTimeout, int readTimeout) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(baseUrl + "/api/network-info").openConnection();
            c.setConnectTimeout(connectTimeout);
            c.setReadTimeout(readTimeout);
            if (c.getResponseCode() != 200) return false;
            InputStream in = c.getInputStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[2048];
            int n;
            while ((n = in.read(buf)) > 0 && out.size() < 16384) out.write(buf, 0, n);
            String body = out.toString("UTF-8");
            return body.contains("\"hostname\"") && body.contains("\"ips\"");
        } catch (Exception e) {
            return false;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private void connectFromInput() {
        hideKeyboard();
        String url = normalize(addressInput.getText().toString());
        if (url == null) {
            setStatus("Please enter the address shown by Airfly on your computer.", true);
            return;
        }
        connect(url, false);
    }

    private void connect(final String url, final boolean automatic) {
        if (busy.get()) return;
        setBusy(true);
        setStatus("Connecting to " + url.replaceFirst("^https?://", "") + " ...", false);
        new Thread(new Runnable() {
            @Override public void run() {
                final boolean ok = isAirfly(url, 3000, 4000);
                ui.post(new Runnable() {
                    @Override public void run() {
                        setBusy(false);
                        if (ok) {
                            openAirfly(url);
                        } else if (automatic) {
                            setStatus("Airfly was not found at the last address. Make sure it is running, then try again.", true);
                        } else {
                            setStatus("Could not reach Airfly at this address. Check that Airfly is running "
                                    + "and that both devices are on the same Wi-Fi.", true);
                        }
                    }
                });
            }
        }).start();
    }

    private void openAirfly(String url) {
        prefs.edit().putString(PREF_SERVER, url).apply();
        addressInput.setText(url.replaceFirst("^https?://", ""));
        boolean sameServer = url.equals(serverUrl);
        serverUrl = url;
        connectView.setVisibility(View.GONE);
        web.setVisibility(View.VISIBLE);
        if (!sameServer || web.getUrl() == null) web.loadUrl(url + "/");
    }

    /** Lists the IPv4 /24 networks this phone is on, e.g. "192.168.1.". */
    private static List<String> localPrefixes() {
        Set<String> prefixes = new LinkedHashSet<String>();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress addr : Collections.list(ni.getInetAddresses())) {
                    if (addr instanceof Inet4Address && addr.isSiteLocalAddress()) {
                        String ip = addr.getHostAddress();
                        prefixes.add(ip.substring(0, ip.lastIndexOf('.') + 1));
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return new ArrayList<String>(prefixes);
    }

    private void findAutomatically() {
        if (busy.get()) return;
        hideKeyboard();
        final List<String> prefixes = localPrefixes();
        if (prefixes.isEmpty()) {
            setStatus("This phone is not connected to a Wi-Fi network. Connect to the same Wi-Fi as your computer.", true);
            return;
        }
        setBusy(true);
        setStatus("Searching for Airfly on " + prefixes.get(0) + "x ...", false);

        final int[] ports = {DEFAULT_PORT, DEFAULT_PORT + 1, DEFAULT_PORT + 2};
        final AtomicBoolean found = new AtomicBoolean(false);
        final int total = prefixes.size() * 254 * ports.length;
        final AtomicInteger done = new AtomicInteger(0);
        scanPool = Executors.newFixedThreadPool(64);

        for (final int port : ports) {
            for (final String prefix : prefixes) {
                for (int host = 1; host <= 254; host++) {
                    final String url = "http://" + prefix + host + ":" + port;
                    scanPool.execute(new Runnable() {
                        @Override public void run() {
                            if (!found.get() && isAirfly(url, 500, 1500) && found.compareAndSet(false, true)) {
                                ui.post(new Runnable() {
                                    @Override public void run() {
                                        scanPool.shutdownNow();
                                        setBusy(false);
                                        openAirfly(url);
                                    }
                                });
                            }
                            if (done.incrementAndGet() == total && !found.get()) {
                                ui.post(new Runnable() {
                                    @Override public void run() {
                                        setBusy(false);
                                        setStatus("Airfly was not found. Make sure it is running on your computer and that "
                                                + "Windows Firewall allows it on private networks, or enter the address yourself.", true);
                                    }
                                });
                            }
                        }
                    });
                }
            }
        }
        scanPool.shutdown();
    }

    // ---------------------------------------------------------------- WebView

    private WebView createWebView() {
        WebView w = new WebView(this);
        w.setBackgroundColor(BG);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);

        w.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (serverUrl != null && url.startsWith(serverUrl)) return false;
                // Links to other sites open in the normal browser
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (ActivityNotFoundException ignored) {
                }
                return true;
            }

            @Override
            public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
                // Called for the main page only: the computer is off or Airfly was closed
                showConnectScreen("Lost connection to Airfly. Make sure it is still running, then connect again.", true);
            }
        });

        w.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                return openFileChooser(callback, params);
            }
        });

        w.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimeType, long length) {
                startDownload(url, contentDisposition, mimeType);
            }
        });
        return w;
    }

    private boolean openFileChooser(ValueCallback<Uri[]> callback, WebChromeClient.FileChooserParams params) {
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        fileCallback = callback;
        cameraUri = null;

        boolean wantsImages = false;
        String[] accept = params.getAcceptTypes();
        if (accept == null || accept.length == 0) wantsImages = true;
        else for (String t : accept) if (t == null || t.length() == 0 || t.startsWith("image")) wantsImages = true;

        Intent camera = null;
        if (wantsImages) {
            cameraUri = createPhotoUri();
            if (cameraUri != null) {
                camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                camera.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
                camera.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            }
        }

        Intent intent;
        if (params.isCaptureEnabled() && camera != null) {
            intent = camera;
        } else {
            Intent pick = params.createIntent();
            pick.addCategory(Intent.CATEGORY_OPENABLE);
            if (params.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) {
                pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            }
            intent = Intent.createChooser(pick, "Choose files to share");
            if (camera != null) intent.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] {camera});
        }

        try {
            startActivityForResult(intent, REQ_FILES);
            return true;
        } catch (ActivityNotFoundException e) {
            fileCallback = null;
            deleteUnusedPhoto();
            Toast.makeText(this, "No app found to pick files", Toast.LENGTH_SHORT).show();
            return false;
        }
    }

    private Uri createPhotoUri() {
        try {
            ContentValues values = new ContentValues();
            values.put(MediaStore.Images.Media.DISPLAY_NAME, "Airfly_Camera_" + System.currentTimeMillis() + ".jpg");
            values.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            return getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
        } catch (Exception e) {
            return null;
        }
    }

    private void deleteUnusedPhoto() {
        if (cameraUri != null) {
            try {
                getContentResolver().delete(cameraUri, null, null);
            } catch (Exception ignored) {
            }
            cameraUri = null;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQ_FILES || fileCallback == null) return;

        Uri[] result = null;
        if (resultCode == RESULT_OK) {
            if (data != null && data.getClipData() != null) {
                int count = data.getClipData().getItemCount();
                result = new Uri[count];
                for (int i = 0; i < count; i++) result[i] = data.getClipData().getItemAt(i).getUri();
            } else if (data != null && data.getData() != null) {
                result = new Uri[] {data.getData()};
            } else if (cameraUri != null) {
                result = new Uri[] {cameraUri};
                cameraUri = null; // keep the photo
            }
        }
        if (result == null || (cameraUri != null)) deleteUnusedPhoto();
        fileCallback.onReceiveValue(result);
        fileCallback = null;
    }

    private void startDownload(String url, String contentDisposition, String mimeType) {
        try {
            String name = fileNameFrom(contentDisposition);
            if (name == null) name = URLUtil.guessFileName(url, contentDisposition, mimeType);
            if (Build.VERSION.SDK_INT < 29) {
                java.io.File dir = new java.io.File(
                        Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Airfly");
                if (!dir.exists()) dir.mkdirs();
            }
            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
            if (mimeType != null) request.setMimeType(mimeType);
            request.setTitle(name);
            request.setDescription("Airfly");
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "Airfly/" + name);
            DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
            dm.enqueue(request);
            Toast.makeText(this, "Downloading " + name + " to Downloads/Airfly", Toast.LENGTH_SHORT).show();
        } catch (Exception e) {
            Toast.makeText(this, "Download failed: " + e.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    /**
     * Reads the file name from a Content-Disposition header. Prefers the UTF-8
     * form (filename*=UTF-8''...), so names with Bangla or other non-English
     * letters are kept, and removes characters Android does not allow.
     */
    static String fileNameFrom(String contentDisposition) {
        if (contentDisposition == null) return null;
        String name = null;
        java.util.regex.Matcher m = java.util.regex.Pattern
                .compile("filename\\*\\s*=\\s*(?:UTF-8|utf-8)''([^;]+)").matcher(contentDisposition);
        if (m.find()) {
            try {
                name = java.net.URLDecoder.decode(m.group(1).trim().replace("+", "%2B"), "UTF-8");
            } catch (Exception ignored) {
            }
        }
        if (name == null) {
            m = java.util.regex.Pattern.compile("filename\\s*=\\s*\"([^\"]*)\"").matcher(contentDisposition);
            if (m.find()) name = m.group(1);
        }
        if (name == null) return null;
        name = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        if (name.length() == 0 || name.equals(".") || name.equals("..")) return null;
        if (name.length() > 120) {
            int dot = name.lastIndexOf('.');
            String ext = dot > 0 && name.length() - dot <= 10 ? name.substring(dot) : "";
            name = name.substring(0, 120 - ext.length()) + ext;
        }
        return name;
    }

    // ---------------------------------------------------------------- Lifecycle

    @Override
    public void onBackPressed() {
        if (web.getVisibility() == View.VISIBLE) {
            if (web.canGoBack()) web.goBack();
            else showConnectScreen("Connected to " + serverUrl.replaceFirst("^https?://", "")
                    + ". Tap Connect to go back, or choose another computer.", false);
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (scanPool != null) scanPool.shutdownNow();
        web.destroy();
        super.onDestroy();
    }
}
