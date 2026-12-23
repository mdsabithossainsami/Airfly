package app.airfly;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.DialogInterface;
import android.database.Cursor;
import android.provider.OpenableColumns;
import android.provider.Settings;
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
import java.io.OutputStream;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.json.JSONObject;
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
    /** Files shared to Airfly from another app, sent once connected */
    private final List<Uri> pendingShares = new ArrayList<Uri>();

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

        takeSharedFiles(getIntent());

        String saved = prefs.getString(PREF_SERVER, "");
        if (saved.length() > 0) {
            addressInput.setText(saved.replaceFirst("^https?://", ""));
            connect(saved, true);
        }
        checkForUpdate();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (takeSharedFiles(intent) && serverUrl != null && web.getVisibility() == View.VISIBLE) {
            sendPendingShares();
        }
    }

    // ---------------------------------------------------------------- This phone

    /** The phone's name as set in Android settings, e.g. "Galaxy A52". */
    private String phoneName() {
        String name = null;
        try {
            if (Build.VERSION.SDK_INT >= 25) name = Settings.Global.getString(getContentResolver(), "device_name");
        } catch (Exception ignored) {
        }
        if (name == null || name.trim().length() == 0) {
            String maker = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.trim();
            String model = Build.MODEL == null ? "Android phone" : Build.MODEL.trim();
            if (maker.length() > 0 && !model.toLowerCase().startsWith(maker.toLowerCase())) {
                model = Character.toUpperCase(maker.charAt(0)) + maker.substring(1) + " " + model;
            }
            name = model;
        }
        name = name.trim();
        return name.length() > 40 ? name.substring(0, 40) : name;
    }

    /** A stable id for this phone, shared with the web page so its files show as "You". */
    private String phoneId() {
        String id = prefs.getString("device_id", "");
        if (id.length() == 0) {
            id = "android_" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
            prefs.edit().putString("device_id", id).apply();
        }
        return id;
    }

    private static String enc(String s) {
        try {
            return URLEncoder.encode(s, "UTF-8").replace("+", "%20");
        } catch (Exception e) {
            return "Android";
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
        return airflyName(baseUrl, connectTimeout, readTimeout) != null;
    }

    /** Name of the computer if an Airfly server answers at the base URL, else null. */
    static String airflyName(String baseUrl, int connectTimeout, int readTimeout) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(baseUrl + "/api/network-info").openConnection();
            c.setConnectTimeout(connectTimeout);
            c.setReadTimeout(readTimeout);
            if (c.getResponseCode() != 200) return null;
            InputStream in = c.getInputStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[2048];
            int n;
            while ((n = in.read(buf)) > 0 && out.size() < 16384) out.write(buf, 0, n);
            JSONObject info = new JSONObject(out.toString("UTF-8"));
            if (!info.has("hostname") || !info.has("ips")) return null;
            String name = info.optString("name", "");
            return name.length() > 0 ? name : info.optString("hostname", "Computer");
        } catch (Exception e) {
            return null;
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
                            // The computer may have a new address: look for it
                            findAutomatically();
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
        sendPendingShares();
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
        setStatus("Looking for Airfly on this Wi-Fi ...", false);

        final int[] ports = {DEFAULT_PORT, DEFAULT_PORT + 1, DEFAULT_PORT + 2};
        final Map<String, String> found = new ConcurrentHashMap<String, String>();
        final int total = prefixes.size() * 254 * ports.length;
        final AtomicInteger done = new AtomicInteger(0);
        scanPool = Executors.newFixedThreadPool(64);

        for (final int port : ports) {
            for (final String prefix : prefixes) {
                for (int host = 1; host <= 254; host++) {
                    final String url = "http://" + prefix + host + ":" + port;
                    scanPool.execute(new Runnable() {
                        @Override public void run() {
                            String name = airflyName(url, 500, 1500);
                            if (name != null) found.put(url, name);
                            final int n = done.incrementAndGet();
                            if (n % 120 == 0 && n < total) {
                                ui.post(new Runnable() {
                                    @Override public void run() {
                                        setStatus("Looking for Airfly on this Wi-Fi ... " + (n * 100 / total) + "%"
                                                + (found.isEmpty() ? "" : " (found " + found.size() + ")"), false);
                                    }
                                });
                            }
                            if (n == total) {
                                ui.post(new Runnable() {
                                    @Override public void run() { showFound(found); }
                                });
                            }
                        }
                    });
                }
            }
        }
        scanPool.shutdown();
    }

    /** Opens the only computer found, or lets the user pick one by name. */
    private void showFound(Map<String, String> found) {
        setBusy(false);
        if (found.isEmpty()) {
            setStatus("Airfly was not found. Make sure it is running on your computer and that "
                    + "Windows Firewall allows it on private networks, or enter the address yourself.", true);
            return;
        }
        if (found.size() == 1) {
            openAirfly(found.keySet().iterator().next());
            return;
        }
        final List<String> urls = new ArrayList<String>(found.keySet());
        Collections.sort(urls);
        String[] labels = new String[urls.size()];
        for (int i = 0; i < urls.size(); i++) {
            labels[i] = found.get(urls.get(i)) + "\n" + urls.get(i).replaceFirst("^https?://", "");
        }
        setStatus("Found " + urls.size() + " computers running Airfly.", false);
        new AlertDialog.Builder(this)
                .setTitle("Choose a computer")
                .setItems(labels, new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface d, int which) { openAirfly(urls.get(which)); }
                })
                .setNegativeButton("Cancel", null)
                .show();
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
        // Tells the web page the phone's name and id
        s.setUserAgentString(s.getUserAgentString() + " AirflyAndroid/" + appVersion()
                + " DeviceName/" + enc(phoneName()) + " DeviceId/" + phoneId());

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

    // ---------------------------------------------------------------- Share to Airfly

    /** Remembers files shared to Airfly from another app (Gallery, Files, ...). */
    private boolean takeSharedFiles(Intent intent) {
        if (intent == null) return false;
        String action = intent.getAction();
        List<Uri> uris = new ArrayList<Uri>();
        if (Intent.ACTION_SEND.equals(action)) {
            Uri uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (uri != null) uris.add(uri);
            else {
                CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
                if (text != null && text.length() > 0) shareTextLater(text.toString());
            }
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            ArrayList<Uri> list = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (list != null) uris.addAll(list);
        }
        intent.setAction(Intent.ACTION_MAIN); // handle it only once
        if (uris.isEmpty()) return pendingText != null;
        pendingShares.addAll(uris);
        if (serverUrl == null) {
            Toast.makeText(this, "Connect to Airfly to send " + uris.size() + (uris.size() == 1 ? " file" : " files"), Toast.LENGTH_LONG).show();
        }
        return true;
    }

    private String pendingText;

    private void shareTextLater(String text) {
        pendingText = text;
    }

    private void sendPendingShares() {
        if (serverUrl == null) return;
        final String base = serverUrl;
        if (pendingText != null) {
            final String text = pendingText;
            pendingText = null;
            new Thread(new Runnable() {
                @Override public void run() {
                    final boolean ok = postClip(base, text);
                    ui.post(new Runnable() {
                        @Override public void run() {
                            Toast.makeText(MainActivity.this, ok ? "Text sent to Airfly clipboard" : "Could not send the text", Toast.LENGTH_SHORT).show();
                        }
                    });
                }
            }).start();
        }
        if (pendingShares.isEmpty()) return;
        final List<Uri> uris = new ArrayList<Uri>(pendingShares);
        pendingShares.clear();

        final TextView message = text("Sending ...", 14, TEXT, false);
        message.setGravity(Gravity.START);
        message.setPadding(dp(24), dp(16), dp(24), dp(8));
        final AlertDialog dialog = new AlertDialog.Builder(this).setTitle("Sending to Airfly").setView(message).setCancelable(false).show();

        new Thread(new Runnable() {
            @Override public void run() {
                int sent = 0;
                for (int i = 0; i < uris.size(); i++) {
                    final int index = i;
                    final String name = displayName(uris.get(i));
                    ui.post(new Runnable() {
                        @Override public void run() {
                            message.setText((uris.size() > 1 ? (index + 1) + " of " + uris.size() + "\n" : "") + name);
                        }
                    });
                    if (uploadFile(base, uris.get(i), name)) sent++;
                }
                final int ok = sent;
                ui.post(new Runnable() {
                    @Override public void run() {
                        dialog.dismiss();
                        String msg = ok == uris.size()
                                ? "Sent " + ok + (ok == 1 ? " file" : " files")
                                : "Sent " + ok + " of " + uris.size() + " files";
                        Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show();
                    }
                });
            }
        }).start();
    }

    private String displayName(Uri uri) {
        Cursor c = null;
        try {
            c = getContentResolver().query(uri, new String[] {OpenableColumns.DISPLAY_NAME}, null, null, null);
            if (c != null && c.moveToFirst()) {
                String n = c.getString(0);
                if (n != null && n.length() > 0) return n;
            }
        } catch (Exception ignored) {
        } finally {
            if (c != null) c.close();
        }
        String last = uri.getLastPathSegment();
        return last != null && last.length() > 0 ? last : "file";
    }

    /** Uploads one file the same way the web page does (multipart/form-data). */
    private boolean uploadFile(String base, Uri uri, String name) {
        HttpURLConnection c = null;
        InputStream in = null;
        try {
            String boundary = "----Airfly" + UUID.randomUUID().toString().replace("-", "");
            String mime = getContentResolver().getType(uri);
            if (mime == null) mime = "application/octet-stream";
            in = getContentResolver().openInputStream(uri);
            if (in == null) return false;
            c = (HttpURLConnection) new URL(base + "/api/upload").openConnection();
            c.setDoOutput(true);
            c.setRequestMethod("POST");
            c.setConnectTimeout(5000);
            c.setReadTimeout(120000);
            c.setChunkedStreamingMode(64 * 1024);
            c.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + boundary);
            OutputStream out = c.getOutputStream();
            String[][] fields = {
                {"uploaderId", phoneId()}, {"uploaderName", phoneName()}, {"uploaderDevice", phoneName()}, {"uploaderDeviceType", "mobile"}};
            for (String[] f : fields) {
                out.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + f[0] + "\"\r\n\r\n" + f[1] + "\r\n").getBytes("UTF-8"));
            }
            String safeName = name.replace("\"", "_").replace("\r", "_").replace("\n", "_");
            out.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"files\"; filename=\"" + safeName
                    + "\"\r\nContent-Type: " + mime + "\r\n\r\n").getBytes("UTF-8"));
            byte[] buf = new byte[64 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            out.write(("\r\n--" + boundary + "--\r\n").getBytes("UTF-8"));
            out.flush();
            int code = c.getResponseCode();
            return code >= 200 && code < 300;
        } catch (Exception e) {
            return false;
        } finally {
            try {
                if (in != null) in.close();
            } catch (Exception ignored) {
            }
            if (c != null) c.disconnect();
        }
    }

    private boolean postClip(String base, String text) {
        HttpURLConnection c = null;
        try {
            JSONObject body = new JSONObject();
            body.put("text", text);
            body.put("uploaderName", phoneName());
            body.put("uploaderDeviceType", "mobile");
            c = (HttpURLConnection) new URL(base + "/api/clipboard").openConnection();
            c.setDoOutput(true);
            c.setRequestMethod("POST");
            c.setConnectTimeout(5000);
            c.setRequestProperty("Content-Type", "application/json");
            c.getOutputStream().write(body.toString().getBytes("UTF-8"));
            int code = c.getResponseCode();
            return code >= 200 && code < 300;
        } catch (Exception e) {
            return false;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    // ---------------------------------------------------------------- Updates

    private String appVersion() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "0";
        }
    }

    static boolean isNewer(String a, String b) {
        String[] pa = a.split("\\."), pb = b.split("\\.");
        for (int i = 0; i < 3; i++) {
            int x = i < pa.length ? parse(pa[i]) : 0, y = i < pb.length ? parse(pb[i]) : 0;
            if (x != y) return x > y;
        }
        return false;
    }

    private static int parse(String s) {
        try {
            return Integer.parseInt(s.replaceAll("[^0-9]", ""));
        } catch (Exception e) {
            return 0;
        }
    }

    /** Once a day: is a newer Airfly on GitHub? (Needs internet; silently skipped without.) */
    private void checkForUpdate() {
        long last = prefs.getLong("update_checked", 0);
        if (System.currentTimeMillis() - last < 24L * 3600 * 1000) return;
        new Thread(new Runnable() {
            @Override public void run() {
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL("https://api.github.com/repos/mdsabithossainsami/Airfly/releases/latest").openConnection();
                    c.setConnectTimeout(5000);
                    c.setReadTimeout(5000);
                    c.setRequestProperty("Accept", "application/vnd.github+json");
                    if (c.getResponseCode() != 200) return;
                    InputStream in = c.getInputStream();
                    ByteArrayOutputStream out = new ByteArrayOutputStream();
                    byte[] buf = new byte[4096];
                    int n;
                    while ((n = in.read(buf)) > 0 && out.size() < 512 * 1024) out.write(buf, 0, n);
                    final String latest = new JSONObject(out.toString("UTF-8")).optString("tag_name", "").replaceFirst("^v", "");
                    prefs.edit().putLong("update_checked", System.currentTimeMillis()).apply();
                    if (latest.length() == 0 || !isNewer(latest, appVersion())) return;
                    ui.post(new Runnable() {
                        @Override public void run() {
                            if (isFinishing()) return;
                            new AlertDialog.Builder(MainActivity.this)
                                    .setTitle("Airfly " + latest + " is available")
                                    .setMessage("Download the new version of the app? Update Airfly on your computer too.")
                                    .setPositiveButton("Download", new DialogInterface.OnClickListener() {
                                        @Override public void onClick(DialogInterface d, int w) {
                                            try {
                                                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(
                                                        "https://github.com/mdsabithossainsami/Airfly/releases/latest/download/Airfly-android.apk")));
                                            } catch (ActivityNotFoundException ignored) {
                                            }
                                        }
                                    })
                                    .setNegativeButton("Later", null)
                                    .show();
                        }
                    });
                } catch (Exception ignored) {
                } finally {
                    if (c != null) c.disconnect();
                }
            }
        }).start();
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
