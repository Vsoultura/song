"""Build the offline Windows app in a VS x64 developer prompt, or generate its resource list."""
from pathlib import Path
import hashlib
import re
import subprocess
import sys
import urllib.request
import zipfile

WIN = Path(__file__).resolve().parent
ROOT = WIN.parent
OUT = WIN / "build"
DIST = ROOT / "dist"
SDK_VERSION = "1.0.3912.50"
SDK_SHA256 = "8dd696301d8e5ad8389f26b636329bbf35754b793974e82168b1f6dda234eb07"


def fetch_sdk():
    package = OUT / "WebView2.nupkg"
    if not package.exists():
        urllib.request.urlretrieve(
            f"https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/{SDK_VERSION}/"
            f"microsoft.web.webview2.{SDK_VERSION}.nupkg", package)
    if hashlib.sha256(package.read_bytes()).hexdigest() != SDK_SHA256:
        raise ValueError("WebView2 SDK checksum mismatch")
    with zipfile.ZipFile(package) as z:
        for name in z.namelist():
            if (name.startswith("build/native/include/") or name in
                    ("build/native/x64/WebView2LoaderStatic.lib", "NOTICE.txt", "LICENSE.txt")):
                z.extract(name, OUT / "sdk")


def resources():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    includes = re.findall(r'(?:src|href)="([a-zA-Z0-9_.-]+\.(?:css|js))(?:\?[^"]*)?"', html)
    files = {f: ROOT / f for f in set(includes + ["index.html"])}
    for asset in (ROOT / "assets").rglob("*"):
        if asset.is_file() and asset.suffix in {".js", ".txt", ".png", ".webp", ".svg", ".woff2"}:
            files[asset.relative_to(ROOT).as_posix()] = asset
    for name in ("NOTICE.txt", "LICENSE.txt"):
        files["licenses/WebView2-" + name] = OUT / "sdk" / name
    required = {"app.js", "wardrobe.js", "assets/vendor/three.min.js", "cadence.js",
                "portrait.js", "motion.js", "sky-stage.js", "flight.js", "riders.js"}
    for hero in ("moon", "rose", "jade", "iris", "peach", "frost"):
        required.add(f"assets/portraits/{hero}.png")
        required.update(f"assets/flight/{hero}{view}.png" for view in "RLS")
    if required - files.keys():
        raise ValueError(f"Site is incomplete {sorted(required - files.keys())}")
    rc, manifest = [], []
    for rid, (name, source) in enumerate(sorted(files.items()), 101):
        if not source.is_file() or not re.fullmatch(r'[A-Za-z0-9_./-]+', name) or '..' in name:
            raise ValueError(name)
        path = source.relative_to(WIN).as_posix() if source.is_relative_to(WIN) else "../" + name
        rc.append(f'{rid} RCDATA "{path}"')
        manifest.append(f'    {{{rid}, L"{name}"}},')
    (OUT / "site.rc").write_text("\n".join(rc)+"\n", encoding="ascii")
    (OUT / "site.inc").write_text("\n".join(manifest)+"\n", encoding="ascii")
    print(f"Embedded site: {len(files)} files")


def build():
    OUT.mkdir(exist_ok=True)
    fetch_sdk()
    resources()
    if "--resources-only" in sys.argv:
        return
    DIST.mkdir(exist_ok=True)
    sdk = OUT / "sdk/build/native"
    subprocess.run(["rc", "/nologo", "/fo", "build/app.res", "app.rc"], cwd=WIN, check=True)
    subprocess.run([
        "cl", "/nologo", "/O2", "/EHsc", "/W4", "/MT", "/utf-8", "/std:c++17",
        "/DUNICODE", "/D_UNICODE", "/DWIN32_LEAN_AND_MEAN", "/DNOMINMAX",
        "/I"+str(sdk / "include"), "/Fobuild/main.obj", "main.cpp", "build/app.res",
        str(sdk / "x64/WebView2LoaderStatic.lib"), "user32.lib", "gdi32.lib", "shell32.lib",
        "advapi32.lib", "ole32.lib", "oleaut32.lib", "shlwapi.lib", "version.lib", "uuid.lib",
        "/link", "/SUBSYSTEM:WINDOWS", "/MANIFEST:NO", "/INCREMENTAL:NO", "/OPT:REF",
        "/OUT:"+str(DIST / "Song.exe")], cwd=WIN, check=True)


if __name__ == "__main__":
    build()
