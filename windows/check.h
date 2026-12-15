// Exit codes 10–16 represent runtime startup failures, 20–89 identify the test step.
void checkApp() {
    static int ticks = 0;
    static bool waiting = false;
    if (++ticks > 360) {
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
      const busy=()=>find('#flightControls').hasAttribute('aria-busy');
      const asset=()=>find('#broadcast').dataset.rider;
      const full=()=>{
        const gpu=find('#immortal'), art=find('.flight-art + .flight-art');
        return find('#portraitLayer').hidden && !busy() &&
          (gpu ? gpu.dataset.rider===asset() && gpu.style.opacity==='1' &&
                 gpu.height>=Math.floor(gpu.clientHeight*devicePixelRatio)-2 :
                 art && art.width===1024 && art.height===1536 && art.style.opacity==='1');
      };
      const next=n=>window.checkStep=n;
      const heroes=['frost','moon','rose','jade','iris','peach'];
      switch (window.checkStep || 0) {
        case 0:
          if (document.title!=='歌单' || find('h1').textContent!=='歌单' ||
              !state.lightEffects || songs.length!==120 || !find('#moonSword').naturalWidth) return 21;
          find('#enter').click();
          next(1);
          return 22;
        case 1:
          if (page.contains('opening') || !page.contains('home')) return 22;
          if (document.querySelectorAll('.live-page .live-name').length!==120) return 23;
          if (!find('#lakeLight').width || !find('.live-art').style.transform) return 24;
          if (!full()) return 25;
          find('#orbitKey').click();
          if (find('#orbitKey').getAttribute('aria-pressed')!=='true') return 26;
          window.index=0;
          next(2);
          return 27;
        case 2:
          if (!full() || asset()!==heroes[window.index]+'R') return 30+window.index;
          if (!window.index && Number(find('#broadcast').dataset.approach)<1) return 37;
          next(3);
          return 100+window.index;
        case 3:
          find('#riderKey').click();
          if (++window.index===heroes.length) next(4);
          else next(2);
          return 38;
        case 4:
          if (!full() || asset()!=='frostR') return 40;
          find('#stanceKey').click();
          next(5);
          return 41;
        case 5:
          if (!full() || asset()!=='frostL') return 42;
          find('#stanceKey').click();
          next(6);
          return 43;
        case 6:
          if (!full() || asset()!=='frostS') return 44;
          find('#focusKey').click();
          next(7);
          return 45;
        case 7: {
          const image=find('#portraitSlot img');
          if (find('#portraitLayer').hidden || !image || image.naturalWidth!==1536 ||
              image.style.opacity!=='1' || find('#portraitWind').width<100) return 46;
          next(8);
          return 106;
        }
        case 8:
          find('#castKey').click();
          next(9);
          return 47;
        case 9:
          if (!page.contains('casting') || find('#spellTitles').textContent.split('、').length!==12 ||
              !full()) return 48;
          find('#castKey').click();
          next(10);
          return 49;
        case 10:
          if (page.contains('casting') || find('#portraitSlot img')?.style.opacity!=='1') return 50;
          find('#focusKey').click();
          find('#scroll').click();
          next(11);
          return 51;
        case 11:
          if (!page.contains('live') || find('#immortal') || find('.flight-art') || find('#portraitWind').width) return 52;
          find('#leaveLive').click();
          next(12);
          return 53;
        case 12:
          if (!page.contains('home') || !find('#lakeLight').width || !full() || asset()!=='frostS') return 54;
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
                if (result > 0 && result < 100) return S_OK;
                const bool finalFrame = result == 0;
                const auto path = finalFrame ? std::wstring(L"preview.png")
                    : std::wstring(L"preview-") + std::to_wstring(result - 100) + L".png";
                KillTimer(window, 1);
                ComPtr<IStream> stream;
                const auto file = SHCreateStreamOnFileEx(path.c_str(),
                    STGM_CREATE | STGM_WRITE | STGM_SHARE_EXCLUSIVE, FILE_ATTRIBUTE_NORMAL,
                    TRUE, nullptr, &stream);
                if (FAILED(file) || FAILED(web->CapturePreview(COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_PNG,
                    stream.Get(), Callback<ICoreWebView2CapturePreviewCompletedHandler>(
                        [stream, finalFrame](HRESULT captured) -> HRESULT {
                            if (FAILED(captured)) result = 29;
                            if (window) {
                                if (finalFrame || FAILED(captured)) PostMessageW(window, WM_CLOSE, 0, 0);
                                else SetTimer(window, 1, 300, nullptr);
                            }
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
