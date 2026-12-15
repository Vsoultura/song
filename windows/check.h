// Exit codes 10–16 represent runtime startup failures, 20–29 identify the test step.
void checkApp() {
    static int ticks = 0;
    static bool waiting = false;
    if (++ticks > 200) {
        if (!result) result = 28;
        KillTimer(window, 1);
        PostMessageW(window, WM_CLOSE, 0, 0);
        return;
    }
    if (waiting || !web) return;
    waiting = true;
    const auto check = LR"JS((() => {
      const page = document.documentElement.classList;
      const find = key => document.querySelector(key);
      if (!find('#enter.painted') && !window.checkStep) return 20;
      switch (window.checkStep || 0) {
        case 0:
          if (document.title!=='歌单' || find('h1').textContent!=='歌单' ||
              !state.lightEffects || songs.length!==120 || !moonSword.naturalWidth) return 21;
          find('#enter').click();
          window.checkStep=1;
          return 22;
        case 1:
          if (page.contains('opening') || !page.contains('home') ||
              document.querySelectorAll('.live-page .live-name').length!==120) return 22;
          if (find('#frostPortrait').naturalWidth!==1536 ||
              !find('#flightControls').classList.contains('frost')) return 22;
          window.hasScene=!!find('#immortal');
          if (window.hasScene && find('#immortal').dataset.rider!=='frost') return 22;
          find('#frostLens').click();
          window.checkStep=2;
          return 22;
        case 2:
          if (!find('#frostLayer').hidden || (!window.hasScene && !find('.flight-art'))) return 22;
          find('#frostLens').click();
          window.checkStep=3;
          return 23;
        case 3:
          if (find('#frostLayer').hidden || find('#frostPortrait').style.opacity!=='1' ||
              find('#frostWind').width<100) return 23;
          find('#frostKey').click();
          find('#riderKey').click();
          window.checkStep=4;
          return 24;
        case 4:
          if (find('#flightControls').hasAttribute('aria-busy') || !find('#frostLayer').hidden ||
              JSON.parse(localStorage.getItem(storageKey+':flight') || '[]')[0]!==1) return 24;
          if (find('#lakeLight').width < 100 || !find('.live-art').style.transform) return 24;
          if (window.hasScene) {
            if (find('#immortal').dataset.rider!=='roseR') return 24;
            find('#snowKey').click();
          }
          window.checkStep=5;
          return 25;
        case 5:
          if (window.hasScene) {
            if (find('#immortal').dataset.rider!=='snow') return 25;
            find('#orbitKey').click();
            find('#focusKey').click();
            if (find('#focusKey').getAttribute('aria-pressed')!=='true') return 25;
            find('#focusKey').click();
            find('#orbitKey').click();
            find('#snowKey').click();
          }
          find('#frostKey').click();
          find('#castKey').click();
          window.checkStep=6;
          return 26;
        case 6:
          if (!page.contains('casting') || find('#spellTitles').textContent.split('、').length!==12 ||
              !find('#frostLayer').hidden) return 26;
          if (window.hasScene && find('#immortal').dataset.rider!=='frost') return 26;
          find('#castKey').click();
          find('#scroll').click();
          window.checkStep=7;
          return 27;
        case 7:
          if (!page.contains('live') || find('#immortal') || find('#frostWind').width) return 27;
          find('#leaveLive').click();
          window.checkStep=8;
          window.captureAt=performance.now()+2000;
          return 29;
        case 8:
          if (!page.contains('home') || !find('#lakeLight').width ||
              performance.now()<window.captureAt || find('#frostLayer').hidden ||
              find('#frostPortrait').style.opacity!=='1') return 29;
          return 0;
      }
    })())JS";
    const auto hr = web->ExecuteScript(check,
        Callback<ICoreWebView2ExecuteScriptCompletedHandler>(
            [](HRESULT status, LPCWSTR value) -> HRESULT {
                waiting = false;
                if (!window) return S_OK;
                result = FAILED(status) || !value || !*value || *value < L'0' || *value > L'9'
                    ? 28 : _wtoi(value);
                if (result != 0) return S_OK;
                KillTimer(window, 1);
                ComPtr<IStream> stream;
                const auto file = SHCreateStreamOnFileEx(L"preview.png",
                    STGM_CREATE | STGM_WRITE | STGM_SHARE_EXCLUSIVE, FILE_ATTRIBUTE_NORMAL,
                    TRUE, nullptr, &stream);
                if (FAILED(file) || FAILED(web->CapturePreview(COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_PNG,
                    stream.Get(), Callback<ICoreWebView2CapturePreviewCompletedHandler>(
                        [stream](HRESULT captured) -> HRESULT {
                            if (FAILED(captured)) result = 29;
                            if (window) PostMessageW(window, WM_CLOSE, 0, 0);
                            return S_OK;
                        }).Get()))) {
                    result = 29;
                    PostMessageW(window, WM_CLOSE, 0, 0);
                }
                return S_OK;
            }).Get());
    if (FAILED(hr)) {
        result = 28;
        waiting = false;
    }
}
