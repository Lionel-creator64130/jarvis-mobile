package fr.pratico.jarvis;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Locale;
import java.text.Normalizer;
import java.util.Map;

public class MainActivity extends Activity {
    private String normalizeLabel(String value) {
        return Normalizer.normalize(value, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT).trim();
    }
    private static final int REQUEST_MIC = 41;
    private static final int REQUEST_SPEECH = 42;
    private WebView web;
    private String pendingCommand;
    private boolean pageLoaded=false;
    private final Map<String,String> apps = new HashMap<>();

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(0xff05030a);
        getWindow().setNavigationBarColor(0xff05030a);
        apps.put("whatsapp", "com.whatsapp"); apps.put("messages", "com.google.android.apps.messaging"); apps.put("sms", "com.google.android.apps.messaging"); apps.put("youtube", "com.google.android.youtube");
        apps.put("maps", "com.google.android.apps.maps"); apps.put("google maps", "com.google.android.apps.maps");
        apps.put("gmail", "com.google.android.gm"); apps.put("chrome", "com.android.chrome");
        apps.put("spotify", "com.spotify.music"); apps.put("instagram", "com.instagram.android");
        apps.put("facebook", "com.facebook.katana"); apps.put("photos", "com.google.android.apps.photos");
        apps.put("galerie", "com.google.android.apps.photos"); apps.put("parametres", "com.android.settings");
        apps.put("telephone", "com.google.android.dialer"); apps.put("contacts", "com.google.android.contacts");
        apps.put("appareil photo", "com.android.camera2"); apps.put("camera", "com.android.camera2");
        apps.put("calendrier", "com.google.android.calendar"); apps.put("horloge", "com.google.android.deskclock");
        apps.put("fichiers", "com.google.android.documentsui"); apps.put("drive", "com.google.android.apps.docs");
        apps.put("play store", "com.android.vending"); apps.put("tiktok", "com.zhiliaoapp.musically");
        apps.put("telegram", "org.telegram.messenger"); apps.put("discord", "com.discord");
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setMediaPlaybackRequiresUserGesture(false);
        web.setBackgroundColor(0xff05030a);
        web.addJavascriptInterface(new JarvisBridge(), "JarvisAndroid");
        pendingCommand = getIntent().getStringExtra("jarvis_command");
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                pageLoaded=true;
                deliverPendingCommand();
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, android.webkit.WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equals(uri.getScheme()) && "lionel-creator64130.github.io".equals(uri.getHost())) return false;
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        setContentView(web);
        web.loadUrl("https://lionel-creator64130.github.io/jarvis-mobile/jarvis.html");
        ensureWakePermissions();
    }

    private void ensureWakePermissions() {
        java.util.ArrayList<String> missing = new java.util.ArrayList<>();
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED)
            missing.add(Manifest.permission.RECORD_AUDIO);
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            missing.add(Manifest.permission.POST_NOTIFICATIONS);
        if (!missing.isEmpty()) ActivityCompat.requestPermissions(this, missing.toArray(new String[0]), REQUEST_MIC);
        else startWakeService();
    }

    private void startWakeService() {
        Intent service = new Intent(this, JarvisWakeService.class);
        if (Build.VERSION.SDK_INT >= 26) androidx.core.content.ContextCompat.startForegroundService(this, service);
        else startService(service);
    }

    private class JarvisBridge {
        @JavascriptInterface public boolean openApp(String raw) {
            String key = raw == null ? "" : normalizeLabel(raw);
            String pkg = apps.get(key);
            try {
                if (pkg == null) {
                    Intent query = new Intent(Intent.ACTION_MAIN);
                    query.addCategory(Intent.CATEGORY_LAUNCHER);
                    for (android.content.pm.ResolveInfo info : getPackageManager().queryIntentActivities(query, 0)) {
                        CharSequence label = info.loadLabel(getPackageManager());
                        if (label != null && normalizeLabel(label.toString()).equals(key)) {
                            pkg = info.activityInfo.packageName;
                            break;
                        }
                    }
                }
                if (pkg == null) return false;
                Intent launch = getPackageManager().getLaunchIntentForPackage(pkg);
                if (launch == null) return false;
                launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(launch);
                return true;
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public String listApps() {
            org.json.JSONArray result = new org.json.JSONArray();
            Intent query = new Intent(Intent.ACTION_MAIN);
            query.addCategory(Intent.CATEGORY_LAUNCHER);
            for (android.content.pm.ResolveInfo info : getPackageManager().queryIntentActivities(query, 0)) {
                CharSequence label = info.loadLabel(getPackageManager());
                if (label != null) result.put(label.toString());
            }
            return result.toString();
        }
        @JavascriptInterface public void dial(String number) {
            runOnUiThread(() -> startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(number)))));
        }
        @JavascriptInterface public void openMaps(String query) {
            runOnUiThread(() -> {
                Uri uri = Uri.parse("https://www.google.com/maps/search/?api=1&query=" + Uri.encode(query));
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
            });
        }
        @JavascriptInterface public void openSettings() {
            runOnUiThread(() -> startActivity(new Intent(android.provider.Settings.ACTION_SETTINGS)));
        }
        @JavascriptInterface public void openBluetoothSettings() {
            runOnUiThread(() -> startActivity(new Intent(android.provider.Settings.ACTION_BLUETOOTH_SETTINGS)));
        }
        @JavascriptInterface public void openCamera() {
            runOnUiThread(() -> startActivity(new Intent("android.media.action.IMAGE_CAPTURE")));
        }
        @JavascriptInterface public void openContacts() {
            runOnUiThread(() -> startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("content://contacts/people/"))));
        }
        @JavascriptInterface public void openCalendar() {
            runOnUiThread(() -> startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_CALENDAR)));
        }
        @JavascriptInterface public void composeSms(String number, String message) {
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + Uri.encode(number)));
                intent.putExtra("sms_body", message);
                startActivity(intent);
            });
        }
        @JavascriptInterface public void searchWeb(String query) {
            runOnUiThread(() -> {
                Uri uri = Uri.parse("https://www.google.com/search?q=" + Uri.encode(query));
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
            });
        }
        @JavascriptInterface public void startWakeService() {
            runOnUiThread(() -> {
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    ensureWakePermissions(); return;
                }
                MainActivity.this.startWakeService();
            });
        }
        @JavascriptInterface public void stopWakeService() {
            stopService(new Intent(MainActivity.this, JarvisWakeService.class));
        }
        @JavascriptInterface public void setApiKey(String key) {
            getSharedPreferences("jarvis_native", MODE_PRIVATE).edit().putString("gemini_key", key == null ? "" : key.trim()).apply();
        }
        @JavascriptInterface public void speak(String text) {
            Intent i = new Intent(MainActivity.this, JarvisWakeService.class);
            i.putExtra("speak", text);
            if (Build.VERSION.SDK_INT >= 26) androidx.core.content.ContextCompat.startForegroundService(MainActivity.this, i);
            else startService(i);
        }
        @JavascriptInterface public void startVoiceRecognition() {
            runOnUiThread(() -> {
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.RECORD_AUDIO}, REQUEST_MIC);
                    return;
                }
                launchSpeech();
            });
        }
    }

    private void launchSpeech() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) { sendVoiceResult(""); return; }
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fr-FR");
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Parlez à JARVIS");
        try { startActivityForResult(intent, REQUEST_SPEECH); }
        catch (Exception e) { sendVoiceResult(""); }
    }
    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == REQUEST_MIC) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                startWakeService();
            } else sendVoiceResult("");
        }
    }
    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_SPEECH) {
            String heard = "";
            if (resultCode == RESULT_OK && data != null) {
                ArrayList<String> matches = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                if (matches != null && !matches.isEmpty()) heard = matches.get(0);
            }
            sendVoiceResult(heard);
        }
    }
    private void sendVoiceResult(String heard) {
        if (web != null) {
            String safe = org.json.JSONObject.quote(heard);
            runOnUiThread(() -> web.evaluateJavascript("window.jarvisNativeVoiceResult && window.jarvisNativeVoiceResult(" + safe + ")", null));
        }
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        pendingCommand = intent.getStringExtra("jarvis_command");
        deliverPendingCommand();
    }
    private void deliverPendingCommand() {
        if (pendingCommand == null || web == null || !pageLoaded) return;
        String command = pendingCommand;
        pendingCommand = null;
        String safe = org.json.JSONObject.quote(command);
        web.post(() -> web.evaluateJavascript("window.jarvisHandleBackgroundCommand && window.jarvisHandleBackgroundCommand(" + safe + ")", null));
    }
    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
}
