#include <windows.h>
#include <shellapi.h>
#include <shlobj.h>
#include <shlwapi.h>
#include <wrl.h>
#include <WebView2.h>

#include <algorithm>
#include <filesystem>
#include <fstream>
#include <string>
#include <vector>

using Microsoft::WRL::Callback;
using Microsoft::WRL::ComPtr;
namespace fs = std::filesystem;

namespace {
constexpr auto title = L"歌单";
constexpr auto windowClass = L"MoonLake.Song.Stage";
constexpr auto host = L"songstage.example";
constexpr auto home = L"https://songstage.example/index.html?obs=1";
constexpr UINT fallbackMessage = WM_APP + 1;
struct File { WORD id; const wchar_t* relative; };
constexpr File siteFiles[] = {
#include "build/site.inc"
};

HWND window = nullptr;
ComPtr<ICoreWebView2Controller> controller;
ComPtr<ICoreWebView2> web;
fs::path site, profile;
WINDOWPLACEMENT placement{sizeof(WINDOWPLACEMENT)};
bool fullscreen = false, checking = false;
int result = 0;

// 仅同步内嵌的网页和许可。运行时数据单独保存，用户更新 EXE 后仍保留选择。
void prepareSite() {
    PWSTR data = nullptr;
    if (FAILED(SHGetKnownFolderPath(FOLDERID_LocalAppData, KF_FLAG_CREATE, nullptr, &data)))
        throw std::runtime_error("LocalAppData unavailable");
    const auto root = fs::path(data) / (checking ? L"MoonLakeSongCheck" : L"MoonLakeSong");
    CoTaskMemFree(data);
    site = root / L"site";
    profile = root / L"browser";
    fs::create_directories(profile);
    std::vector<char> bytes;
    for (const auto& file : siteFiles) {
        const auto id = FindResourceW(nullptr, MAKEINTRESOURCEW(file.id), RT_RCDATA);
        const DWORD count = id ? SizeofResource(nullptr, id) : 0;
        const auto resource = id ? LoadResource(nullptr, id) : nullptr;
        const auto src = resource ? static_cast<const char*>(LockResource(resource)) : nullptr;
        if (!count || !src) throw std::runtime_error("Missing resource");
        const fs::path dest = site / file.relative;
        {
            std::ifstream existing(dest, std::ios::binary | std::ios::ate);
            if (existing && existing.tellg() == std::streampos(count)) {
                bytes.resize(count);
                if (existing.seekg(0).read(bytes.data(), count) && !memcmp(bytes.data(), src, count))
                    continue;
            }
        }
        fs::create_directories(dest.parent_path());
        std::ofstream output(dest, std::ios::binary | std::ios::trunc);
        output.write(src, count);
        output.close();
        if (!output) throw std::runtime_error("Could not save asset");
    }
}

void fit() {
    if (!controller) return;
    RECT bounds{};
    GetClientRect(window, &bounds);
    if (bounds.right && bounds.bottom) controller->put_Bounds(bounds);
}

void setFullscreen(bool on) {
    if (on == fullscreen) return;
    fullscreen = on;
    constexpr UINT flags = SWP_FRAMECHANGED | SWP_NOOWNERZORDER | SWP_NOZORDER;
    if (on) {
        GetWindowPlacement(window, &placement);
        MONITORINFO info{sizeof(MONITORINFO)};
        GetMonitorInfoW(MonitorFromWindow(window, MONITOR_DEFAULTTONEAREST), &info);
        const auto r = info.rcMonitor;
        SetWindowLongPtrW(window, GWL_STYLE, WS_POPUP | WS_VISIBLE | WS_CLIPCHILDREN);
        SetWindowPos(window, nullptr, r.left, r.top, r.right-r.left, r.bottom-r.top, flags);
    } else {
        SetWindowLongPtrW(window, GWL_STYLE, WS_OVERLAPPEDWINDOW | WS_VISIBLE | WS_CLIPCHILDREN);
        SetWindowPlacement(window, &placement);
        SetWindowPos(window, nullptr, 0, 0, 0, 0, flags | SWP_NOMOVE | SWP_NOSIZE);
    }
    fit();
}

// 构建机运行 --check 时，通过与用户相同的窗口检查内嵌资源、换人、剑阵和纯净模式。
#include "check.h"

HRESULT fallback(int error) {
    PostMessageW(window, fallbackMessage, error, 0);
    return S_OK;
}

HRESULT attach(HRESULT hr, ICoreWebView2Controller* view) {
    if (!window) return S_OK;
    if (FAILED(hr) || !view) return fallback(12);
    controller = view;
    if (FAILED(controller->get_CoreWebView2(&web)) || !web) return fallback(13);
    ComPtr<ICoreWebView2_3> local;
    if (FAILED(web.As(&local)) ||
        FAILED(local->SetVirtualHostNameToFolderMapping(host, site.c_str(),
            COREWEBVIEW2_HOST_RESOURCE_ACCESS_KIND_DENY))) return fallback(14);

    ComPtr<ICoreWebView2Settings> settings;
    if (SUCCEEDED(web->get_Settings(&settings))) {
        settings->put_IsStatusBarEnabled(FALSE);
        settings->put_AreDefaultContextMenusEnabled(FALSE);
        settings->put_IsZoomControlEnabled(FALSE);
    }
    EventRegistrationToken token{};
    web->add_ContainsFullScreenElementChanged(
        Callback<ICoreWebView2ContainsFullScreenElementChangedEventHandler>(
            [](ICoreWebView2* sender, IUnknown*) -> HRESULT {
                BOOL now = FALSE;
                if (window && SUCCEEDED(sender->get_ContainsFullScreenElement(&now)))
                    setFullscreen(now != FALSE);
                return S_OK;
            }).Get(), &token);
    web->add_NavigationCompleted(Callback<ICoreWebView2NavigationCompletedEventHandler>(
        [](ICoreWebView2*, ICoreWebView2NavigationCompletedEventArgs* e) -> HRESULT {
            BOOL ok = FALSE;
            if (SUCCEEDED(e->get_IsSuccess(&ok)) && !ok) return fallback(15);
            return S_OK;
        }).Get(), &token);
    fit();
    controller->put_IsVisible(TRUE);
    controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
    if (FAILED(web->Navigate(home))) return fallback(16);
    if (checking) SetTimer(window, 1, 300, nullptr);
    return S_OK;
}

void begin() {
    const auto hr = CreateCoreWebView2EnvironmentWithOptions(nullptr, profile.c_str(), nullptr,
        Callback<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>(
            [](HRESULT status, ICoreWebView2Environment* env) -> HRESULT {
                if (!window) return S_OK;
                if (FAILED(status) || !env) return fallback(11);
                const auto created = env->CreateCoreWebView2Controller(window,
                    Callback<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>(&attach).Get());
                return FAILED(created) ? fallback(12) : S_OK;
            }).Get());
    if (FAILED(hr)) fallback(10);
}

LRESULT CALLBACK events(HWND hwnd, UINT msg, WPARAM wp, LPARAM lp) {
    switch (msg) {
        case WM_SIZE:
            if (controller) {
                controller->put_IsVisible(wp != SIZE_MINIMIZED);
                if (wp != SIZE_MINIMIZED) fit();
            }
            return 0;
        case WM_MOVE:
            if (controller) controller->NotifyParentWindowPositionChanged();
            break;
        case WM_SETFOCUS:
            if (controller) controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
            return 0;
        case WM_DPICHANGED: {
            const auto r = reinterpret_cast<RECT*>(lp);
            SetWindowPos(hwnd, nullptr, r->left, r->top, r->right-r->left, r->bottom-r->top,
                         SWP_NOZORDER | SWP_NOACTIVATE);
            return 0;
        }
        case WM_TIMER:
            if (checking && wp == 1) checkApp();
            return 0;
        case fallbackMessage:
            result = static_cast<int>(wp);
            if (!checking) {
                const auto entry = site / L"index.html";
                auto opened = ShellExecuteW(hwnd, L"open", entry.c_str(), nullptr, site.c_str(), SW_SHOWNORMAL);
                if (reinterpret_cast<INT_PTR>(opened) <= 32)
                    MessageBoxW(hwnd, L"无法打开歌单，请检查浏览器或 Microsoft Edge WebView2 运行时。", title, MB_ICONERROR);
                else result = 0;
            }
            DestroyWindow(hwnd);
            return 0;
        case WM_DESTROY:
            KillTimer(hwnd, 1);
            window = nullptr;
            if (controller) controller->Close();
            web.Reset();
            controller.Reset();
            PostQuitMessage(result);
            return 0;
    }
    return DefWindowProcW(hwnd, msg, wp, lp);
}

int run(HINSTANCE instance) {
    if (!checking) {
        if (auto existing = FindWindowW(windowClass, nullptr)) {
            if (IsIconic(existing)) ShowWindow(existing, SW_RESTORE);
            SetForegroundWindow(existing);
            return 0;
        }
    }
    WNDCLASSEXW wc{sizeof(WNDCLASSEXW)};
    wc.hInstance = instance;
    wc.lpszClassName = checking ? L"MoonLake.Song.Check" : windowClass;
    wc.lpfnWndProc = events;
    wc.hIcon = LoadIconW(instance, MAKEINTRESOURCEW(1));
    wc.hCursor = LoadCursorW(nullptr, IDC_ARROW);
    wc.hbrBackground = CreateSolidBrush(RGB(6, 17, 42));
    if (!RegisterClassExW(&wc)) return 2;

    // 初始客户区为 16:9，预留任务栏，OBS 可直接采集整个客户区。
    const DWORD style = WS_OVERLAPPEDWINDOW | WS_CLIPCHILDREN;
    const auto dpi = GetDpiForSystem();
    RECT desk{}, border{};
    SystemParametersInfoW(SPI_GETWORKAREA, 0, &desk, 0);
    AdjustWindowRectExForDpi(&border, style, FALSE, 0, dpi);
    const int bw = border.right-border.left, bh = border.bottom-border.top;
    const int width = desk.right-desk.left, height = desk.bottom-desk.top;
    const int unit = std::max(1, std::min({120, MulDiv(80,dpi,96), (width-bw-24)/16, (height-bh-24)/9}));
    const int w = unit*16+bw, h = unit*9+bh;
    window = CreateWindowExW(0, wc.lpszClassName, title, style,
        desk.left+(width-w)/2, desk.top+(height-h)/2, w, h, nullptr, nullptr, instance, nullptr);
    if (!window) return 3;
    ShowWindow(window, SW_SHOWNORMAL);
    UpdateWindow(window);
    prepareSite();
    begin();
    MSG msg{};
    BOOL next;
    while ((next = GetMessageW(&msg, nullptr, 0, 0)) > 0) {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }
    return next < 0 ? 4 : static_cast<int>(msg.wParam);
}
} // namespace

int WINAPI wWinMain(HINSTANCE instance, HINSTANCE, PWSTR args, int) {
    checking = wcscmp(args, L"--check") == 0;
    if (FAILED(CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED))) return 1;
    int code = 5;
    try {
        code = run(instance);
    } catch (const std::exception&) {
        if (!checking) MessageBoxW(nullptr, L"歌单资源写入失败，请检查本机可用空间和用户目录权限。", title, MB_ICONERROR);
        if (window) DestroyWindow(window);
    }
    CoUninitialize();
    return code;
}
