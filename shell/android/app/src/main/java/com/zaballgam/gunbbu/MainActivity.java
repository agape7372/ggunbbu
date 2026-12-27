package com.zaballgam.gunbbu;

import android.os.Bundle;
import android.view.Display;
import android.view.WindowManager;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        steadyFrames();
    }

    /**
     * 판은 1초에 60틱이고 틱이 돈 장에만 그린다. 90 · 144Hz 화면에서는 틱이 한 장 · 두 장으로 섞여 떨어지는 건물이 떨린다.
     * 화면의 가장 빠른 모드가 60의 배수가 아닌 폰에서만 60Hz를 부탁한다(60 · 120Hz는 고르게 나뉘니 그대로 둔다).
     */
    private void steadyFrames() {
        float top = 0;
        for (Display.Mode mode : getWindowManager().getDefaultDisplay().getSupportedModes()) {
            top = Math.max(top, mode.getRefreshRate());
        }
        if (Math.round(top) % 60 == 0) return;
        WindowManager.LayoutParams p = getWindow().getAttributes();
        p.preferredRefreshRate = 60f;
        getWindow().setAttributes(p);
    }

    @Override
    public void onStart() {
        super.onStart();
        // 시스템 「글자 크기」를 키워 둔 폰에서도 화면 배치가 안 깨지게 웹뷰 글자 배율을 100%로 고정한다.
        // 게임 화면은 360×780 고정 무대라 글자만 커지면 HUD·버튼 줄이 무너진다.
        if (getBridge() != null) {
            WebView webView = getBridge().getWebView();
            if (webView != null) {
                webView.getSettings().setTextZoom(100);
            }
        }
    }
}
