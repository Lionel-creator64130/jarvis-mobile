package fr.pratico.jarvis;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.IBinder;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.net.Uri;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public class JarvisWakeService extends Service {
    private static final String CHANNEL="jarvis_wake";
    private static final int NOTIFICATION_ID=6413;
    private SpeechRecognizer recognizer;
    private TextToSpeech tts;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private boolean listening=false;
    private boolean destroyed=false;
    private final ExecutorService aiExecutor=Executors.newSingleThreadExecutor();
    private boolean waitingForCommand=false;
    private long waitingUntil=0;
    private final Map<String,String> apps=new HashMap<>();

    @Override public void onCreate(){
        super.onCreate();
        apps.put("whatsapp","com.whatsapp"); apps.put("youtube","com.google.android.youtube");
        apps.put("spotify","com.spotify.music"); apps.put("instagram","com.instagram.android");
        apps.put("facebook","com.facebook.katana"); apps.put("tiktok","com.zhiliaoapp.musically");
        apps.put("telegram","org.telegram.messenger"); apps.put("discord","com.discord");
        apps.put("gmail","com.google.android.gm"); apps.put("chrome","com.android.chrome");
        apps.put("maps","com.google.android.apps.maps"); apps.put("google maps","com.google.android.apps.maps");
        apps.put("photos","com.google.android.apps.photos"); apps.put("parametres","com.android.settings");
        apps.put("reglages","com.android.settings"); apps.put("telephone","com.google.android.dialer");
        apps.put("contacts","com.google.android.contacts"); apps.put("calendrier","com.google.android.calendar");
        apps.put("horloge","com.google.android.deskclock"); apps.put("drive","com.google.android.apps.docs");
        apps.put("play store","com.android.vending");
        createChannel();
        tts=new TextToSpeech(this,status->{ if(status==TextToSpeech.SUCCESS) tts.setLanguage(Locale.FRANCE); });
    }

    private void createChannel(){
        if(Build.VERSION.SDK_INT>=26){
            NotificationChannel c=new NotificationChannel(CHANNEL,"JARVIS – écoute vocale",NotificationManager.IMPORTANCE_LOW);
            c.setDescription("Indique que l'écoute vocale de JARVIS est active.");
            getSystemService(NotificationManager.class).createNotificationChannel(c);
        }
    }
    private Notification notification(String message){
        Intent open=new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi=PendingIntent.getActivity(this,1,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);
        return b.setSmallIcon(android.R.drawable.ic_btn_speak_now).setContentTitle("JARVIS actif").setContentText(message)
            .setContentIntent(pi).setOngoing(true).setCategory(Notification.CATEGORY_SERVICE).build();
    }
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        if(intent!=null && "STOP".equals(intent.getAction())){ stopSelf(); return START_NOT_STICKY; }
        startForeground(NOTIFICATION_ID,notification("Écoute du mot « Hey JARVIS » en cours"));
        String speech = intent == null ? null : intent.getStringExtra("speak");
        if (speech != null && !speech.trim().isEmpty()) say(speech);
        String question = intent == null ? null : intent.getStringExtra("ask");
        if (question != null && !question.trim().isEmpty()) askGemini(question);
        startListening();
        return START_STICKY;
    }
    private void startListening(){
        if(!SpeechRecognizer.isRecognitionAvailable(this)){ updateNotification("Reconnaissance vocale indisponible sur cet appareil"); return; }
        if(recognizer==null){
            recognizer=SpeechRecognizer.createSpeechRecognizer(this);
            recognizer.setRecognitionListener(new RecognitionListener(){
                @Override public void onReadyForSpeech(android.os.Bundle p){ updateNotification("En veille – dis « Hey JARVIS »"); }
                @Override public void onBeginningOfSpeech(){}
                @Override public void onRmsChanged(float rms){}
                @Override public void onBufferReceived(byte[] b){}
                @Override public void onEndOfSpeech(){}
                @Override public void onError(int error){ scheduleRestart(900); }
                @Override public void onResults(android.os.Bundle b){ handleResults(b); scheduleRestart(450); }
                @Override public void onPartialResults(android.os.Bundle b){ handlePartial(b); }
                @Override public void onEvent(int type,android.os.Bundle p){}
            });
        }
        if(listening)return;
        listening=true;
        try{
            Intent i=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE,"fr-FR");
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE,"fr-FR");
            i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS,true);
            i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true);
            i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,3);
            recognizer.startListening(i);
        }catch(Exception e){ listening=false; scheduleRestart(1800); }
    }
    private void handlePartial(android.os.Bundle b){
        ArrayList<String> m=b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if(m!=null&&!m.isEmpty()) handleText(m.get(0),false);
    }
    private void handleResults(android.os.Bundle b){
        listening=false;
        ArrayList<String> m=b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if(m!=null&&!m.isEmpty()) handleText(m.get(0),true);
    }
    private String norm(String s){ return Normalizer.normalize(s,Normalizer.Form.NFD).replaceAll("\\p{M}","").toLowerCase(Locale.ROOT).trim(); }
    private void handleText(String raw,boolean finalResult){
        if(raw==null||raw.trim().isEmpty())return;
        String s=norm(raw);
        boolean wake=s.contains("hey jarvis")||s.contains("ok jarvis")||s.startsWith("jarvis");
        if(wake){
            String command=s.replaceFirst(".*?(hey jarvis|ok jarvis|jarvis)[ ,:]*","").trim();
            waitingForCommand=true; waitingUntil=System.currentTimeMillis()+9000;
            updateNotification(command.isEmpty()?"JARVIS t'écoute – donne une commande":"Commande reçue : "+command);
            if(!command.isEmpty()&&finalResult){ execute(command); waitingForCommand=false; }
            else if(finalResult)say("Oui, je t'écoute.");
            return;
        }
        if(waitingForCommand && System.currentTimeMillis()<waitingUntil && finalResult){
            waitingForCommand=false; execute(s); return;
        }
        if(finalResult && waitingForCommand && System.currentTimeMillis()>=waitingUntil) waitingForCommand=false;
    }
    private void execute(String command){
        String s=norm(command).replaceAll("[.!?]+$","").trim();
        if(s.startsWith("ouvre ")||s.startsWith("lance ")||s.startsWith("ouvre l'application ")){
            String app=s.replaceFirst("^(ouvre l'application |ouvre |lance )","");
            String pkg=apps.get(app);
            if(pkg==null){ say("Je ne connais pas encore l'application "+app); updateNotification("Commande non reconnue – touche pour ouvrir JARVIS"); return; }
            try{
                Intent launch=getPackageManager().getLaunchIntentForPackage(pkg);
                if(launch==null)throw new Exception("not installed");
                launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); startActivity(launch); say("J'ouvre "+app);
                updateNotification("Application ouverte : "+app);
            }catch(Exception e){ say("Je ne trouve pas "+app+" sur ce téléphone"); }
            return;
        }
        if(s.startsWith("itineraire vers ")||s.startsWith("navigue vers ")){
            String dest=s.replaceFirst("^(itineraire vers |navigue vers )","");
            Intent map=new Intent(Intent.ACTION_VIEW,Uri.parse("https://www.google.com/maps/dir/?api=1&destination="+Uri.encode(dest)));
            map.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); startActivity(map); say("Voici l'itinéraire vers "+dest); return;
        }
        if(s.equals("ouvre les reglages")||s.equals("ouvre les parametres")){
            Intent settings=new Intent(android.provider.Settings.ACTION_SETTINGS); settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); startActivity(settings); say("J'ouvre les réglages"); return;
        }
        askGemini(command);
    }
    private void askGemini(String question){
        SharedPreferences prefs=getSharedPreferences("jarvis_native",MODE_PRIVATE);
        String key=prefs.getString("gemini_key","");
        if(key.isEmpty()){say("Je n'ai pas encore ma clé Gemini. Ouvre JARVIS et enregistre ta clé API.");updateNotification("Clé Gemini manquante – ouvre JARVIS");return;}
        updateNotification("Je réfléchis à ta demande…");
        aiExecutor.execute(()->{
            HttpURLConnection conn=null;
            try{
                URL url=new URL("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent");
                conn=(HttpURLConnection)url.openConnection();
                conn.setRequestMethod("POST");conn.setConnectTimeout(15000);conn.setReadTimeout(30000);
                conn.setRequestProperty("Content-Type","application/json");conn.setRequestProperty("x-goog-api-key",key);conn.setDoOutput(true);
                JSONObject body=new JSONObject();
                body.put("systemInstruction",new JSONObject().put("parts",new JSONArray().put(new JSONObject().put("text","Tu es JARVIS, un assistant personnel. Réponds en français, naturellement et brièvement. Pour une action sur le téléphone, explique si elle nécessite que l'application soit ouverte."))));
                body.put("contents",new JSONArray().put(new JSONObject().put("role","user").put("parts",new JSONArray().put(new JSONObject().put("text",question)))));
                byte[] data=body.toString().getBytes("UTF-8");
                try(OutputStream os=conn.getOutputStream()){os.write(data);}
                int code=conn.getResponseCode();
                java.io.InputStream stream=code>=200&&code<300?conn.getInputStream():conn.getErrorStream();
                StringBuilder out=new StringBuilder();
                try(BufferedReader br=new BufferedReader(new InputStreamReader(stream,"UTF-8"))){String line;while((line=br.readLine())!=null)out.append(line);}
                if(code<200||code>=300)throw new Exception("Erreur Gemini "+code);
                JSONObject result=new JSONObject(out.toString());
                JSONArray parts=result.getJSONArray("candidates").getJSONObject(0).getJSONObject("content").getJSONArray("parts");
                StringBuilder answer=new StringBuilder();
                for(int i=0;i<parts.length();i++)if(!parts.getJSONObject(i).optBoolean("thought",false))answer.append(parts.getJSONObject(i).optString("text",""));
                String response=answer.toString().trim();
                if(response.isEmpty())throw new Exception("Réponse vide");
                handler.post(()->{updateNotification("JARVIS a répondu");say(response);});
            }catch(Exception e){
                String msg=e.getMessage()==null?"Erreur réseau":e.getMessage();
                handler.post(()->{updateNotification("Impossible de joindre l'IA – ouvre JARVIS");say("Je n'arrive pas à obtenir une réponse pour le moment. "+msg);});
            }finally{if(conn!=null)conn.disconnect();}
        });
    }
    private void showCommandNotification(String command){
        Intent open=new Intent(this,MainActivity.class).putExtra("jarvis_command",command).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi=PendingIntent.getActivity(this,2,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);
        Notification n=b.setSmallIcon(android.R.drawable.ic_btn_speak_now).setContentTitle("JARVIS a entendu ta demande")
            .setContentText(command).setContentIntent(pi).setAutoCancel(true).build();
        getSystemService(NotificationManager.class).notify(NOTIFICATION_ID+1,n);
    }
    private void say(String text){ if(tts!=null) tts.speak(text,TextToSpeech.QUEUE_FLUSH,null,"jarvis-"+System.currentTimeMillis()); }
    private void updateNotification(String text){ getSystemService(NotificationManager.class).notify(NOTIFICATION_ID,notification(text)); }
    private void scheduleRestart(long delay){ handler.postDelayed(()->{ listening=false; if(!destroyed)startListening(); },delay); }
    @Override public void onDestroy(){
        destroyed=true;
        handler.removeCallbacksAndMessages(null);
        aiExecutor.shutdownNow();
        if(recognizer!=null){ try{recognizer.destroy();}catch(Exception ignored){} recognizer=null; }
        if(tts!=null){tts.stop();tts.shutdown();tts=null;}
        stopForeground(true); super.onDestroy();
    }
    @Override public IBinder onBind(Intent intent){return null;}
}