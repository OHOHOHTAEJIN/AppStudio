package com.uikstudio.skyline;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import java.io.IOException;
public class Flight extends Activity {
    private WebView web;
    private static final String BASE="https://appassets.androidplatform.net/";
    public void onCreate(Bundle state){
        super.onCreate(state);
        web=new WebView(this);
        setContentView(web);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient(){
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request){
                String url=request.getUrl().toString();
                if (url.startsWith(BASE)) {
                    String name=url.substring(BASE.length());
                    String mime;
                    switch(name) {
                        case "index.html": mime="text/html"; break;
                        case "game.js": mime="application/javascript"; break;
                        case "art/sky.jpg":
                        case "art/apron.jpg":
                        case "art/alpine.jpg": mime="image/jpeg"; break;
                        case "art/detail.png":
                        case "art/pine.png": mime="image/png"; break;
                        case "art/grove.bin":
                        case "art/ridge.bin": mime="application/octet-stream"; break;
                        default: return new WebResourceResponse("text/plain","UTF-8",null);
                    }
                    try {
                        return new WebResourceResponse(mime, name.startsWith("art/") ? null : "UTF-8",
                                getAssets().open(name));
                    } catch(IOException ignored){}
                }
                return new WebResourceResponse("text/plain","UTF-8",null);
            }
        });
        web.loadUrl(BASE+"index.html");
    }
    public void onWindowFocusChanged(boolean focus){
        super.onWindowFocusChanged(focus);
        if(focus) web.setSystemUiVisibility(5894);
    }
    protected void onPause(){
        web.evaluateJavascript("window.pauseFlight?.()",null);
        web.onPause();
        super.onPause();
    }
    protected void onResume(){super.onResume(); web.onResume();}
}
