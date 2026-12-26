"""Build the offline game with the stock Android SDK tools. Run npm ci first."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
PACKAGE = "io.github.sagihello.saibo"
VERSION = json.loads((ROOT / "package.json").read_text("utf-8"))["version"]
PLATFORM = 34
MIN = 26


def tools(parser):
    parser.add_argument("--sdk", default=os.getenv("ANDROID_SDK_ROOT") or os.getenv("ANDROID_HOME"))
    parser.add_argument("--tools", default="37.0.0")
    parser.add_argument("--jdk", default=os.getenv("JAVA_HOME"))
    args = parser.parse_args()
    if not args.sdk or not args.jdk:
        parser.error("Set JAVA_HOME and ANDROID_SDK_ROOT or supply --jdk and --sdk.")
    sdk = Path(args.sdk).resolve()
    bt = sdk / "build-tools" / args.tools
    jdk = Path(args.jdk).resolve() / "bin"
    return args, bt, jdk, sdk / "platforms" / f"android-{PLATFORM}" / "android.jar"


def run(*cmd, **kw):
    subprocess.run([str(part) for part in cmd], check=True, cwd=ROOT, **kw)


def build():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--revision", type=int, default=1, choices=range(1, 100))
    args, bt, jdk, platform = tools(parser)
    major, minor, patch = [int(n) for n in VERSION.split(".")]
    if max(minor, patch) > 99:
        raise ValueError("Version component out of range")
    code = major * 1000000 + minor * 10000 + patch * 100 + args.revision
    workspace = ROOT / ".work" / "apk"
    workspace.mkdir(exist_ok=True, parents=True)
    unsigned = workspace / "aligned.apk"
    print(f"Building {PACKAGE} {VERSION} ({code}) for Android API {MIN}+")
    with tempfile.TemporaryDirectory(dir=workspace) as directory:
        d = Path(directory)
        assets, gen, classes, dex = (d / folder for folder in ["assets", "gen", "classes", "dex"])
        for folder in (assets, gen, classes, dex):
            folder.mkdir()
        resources = d / "res.zip"
        apk = d / "game.apk"
        run("node", HERE/"bundle.mjs", assets/"site")
        run(bt/"aapt2", "compile", "--dir", HERE/"res", "-o", resources)
        run(bt/"aapt2", "link", "-I", platform, "--manifest", HERE/"AndroidManifest.xml",
            "--java", gen, "--version-code", code, "--version-name", VERSION, "-A", assets,
            "-0", "mp3", "-0", "webp", "-0", "woff2", "-o", apk, resources)
        src = sorted((HERE/"src").rglob("*.java")) + sorted(gen.rglob("*.java"))
        run(jdk/"javac", "-J-Duser.language=en", "-J-Dfile.encoding=UTF-8", "-encoding", "UTF-8", "-source", "8", "-target", "8",
            "-bootclasspath", os.pathsep.join([str(bt/"core-lambda-stubs.jar"), str(platform)]), "-d", classes, *src)
        run(jdk/"jar", "cf", d/"app.jar", "-C", classes, ".")
        run(jdk/"java", "-cp", bt/"lib/d8.jar", "com.android.tools.r8.D8", "--release",
            "--min-api", MIN, "--lib", platform, "--output", dex, d/"app.jar")
        # Rewrite both ZIP headers together when adding classes.dex. Preserve
        # AAPT's storage choice for resources.arsc, fonts and media files.
        merged = d / "merged.apk"
        with zipfile.ZipFile(apk) as src_zip, zipfile.ZipFile(merged, "w") as z:
            def entry(path, data, compression):
                info = zipfile.ZipInfo(path, (2000, 1, 1, 0, 0, 0))
                info.compress_type = compression
                info.external_attr = 0o100644 << 16
                z.writestr(info, data, compresslevel=9)
            for part in src_zip.infolist():
                entry(part.filename, src_zip.read(part), part.compress_type)
            entry("classes.dex", (dex / "classes.dex").read_bytes(), zipfile.ZIP_DEFLATED)
        run(bt/"zipalign", "-f", "4", merged, d/"aligned.apk")
        run(bt/"zipalign", "-c", "4", d/"aligned.apk")
        shutil.copyfile(d/"aligned.apk", unsigned)
    print(f"Aligned unsigned APK at {unsigned}. Use sign.py to generate the installable file.")


if __name__ == "__main__":
    build()
