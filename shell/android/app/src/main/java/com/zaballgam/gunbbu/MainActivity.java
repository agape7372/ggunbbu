package com.zaballgam.gunbbu;

import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import java.util.Collections;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        steadyFrames();
        keepThumbs();
    }

    /**
     * 점프 · 공격 키는 화면 양 끝에서 10dp쯤이다. 연타하던 엄지가 안쪽으로 조금만 밀려도 「뒤로 쓸기」로 읽혀 판이 멈춘다.
     * 키가 있는 맨 아래 200dp(안드로이드가 한 변에 주는 한도)에서는 쓸기를 받지 않는다. 그 위에서는 그대로 된다.
     */
    private void keepThumbs() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || getBridge() == null) return;
        View web = getBridge().getWebView();
        int tall = Math.round(200 * getResources().getDisplayMetrics().density);
        web.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) ->
            v.setSystemGestureExclusionRects(Collections.singletonList(new Rect(0, Math.max(0, b - t - tall), r - l, b - t))));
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
