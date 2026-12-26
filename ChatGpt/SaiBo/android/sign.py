"""Sign the local APK. The first --init-key invocation is for a new project only."""
import argparse
import hashlib
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import zipfile

from build import PACKAGE, ROOT, VERSION, run, tools


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--init-key", action="store_true")
    args, bt, jdk, _ = tools(parser)
    output = ROOT / ".artifacts"
    output.mkdir(exist_ok=True)
    build_dir = ROOT / ".work" / "apk"
    apk = build_dir / "aligned.apk"
    final = output / f"Neon-Apex-{VERSION}.apk"
    private = ROOT / ".signing"
    store = private / "saibo.p12"
    sealed = private / "saibo.dpapi"
    secret = "SAIBO_SIGN_PASSWORD"

    data = subprocess.check_output([str(bt / "aapt"), "dump", "badging", str(apk)]).decode("utf-8")
    if f"name='{PACKAGE}'" not in data or f"versionName='{VERSION}'" not in data:
        raise ValueError("Wrong app or version.")
    if "uses-permission" in data or "application-debuggable" in data:
        raise ValueError("Unexpected permissions or a debug build.")
    env = os.environ.copy()
    if args.init_key:
        import win32crypt
        if store.exists() or sealed.exists():
            raise FileExistsError("Signing identity already created. Never replace it during an update.")
        private.mkdir(exist_ok=True)
        password = secrets.token_hex(32)
        protected = win32crypt.CryptProtectData(password.encode("ascii"), "Neon Apex signing", None, None, None, 1)
        if win32crypt.CryptUnprotectData(protected, None, None, None, 1)[1] != password.encode("ascii"):
            raise RuntimeError("Cannot protect the signing password for this Windows account.")
        env[secret] = password
        with sealed.open("xb") as stream:
            stream.write(protected)
        run(jdk/"keytool", "-genkeypair", "-keystore", store, "-storetype", "PKCS12",
            "-storepass:env", secret, "-keypass:env", secret, "-alias", "saibo",
            "-dname", "CN=Neon Apex, OU=SaiBo, O=SagiHello", "-keyalg", "RSA",
            "-keysize", "3072", "-sigalg", "SHA256withRSA", "-validity", "10950", env=env)
    if not store.exists():
        raise FileNotFoundError("No signing key. Restore the key that signed the previous release.")
    if not env.get(secret):
        import win32crypt
        env[secret] = win32crypt.CryptUnprotectData(sealed.read_bytes(), None, None, None, 1)[1].decode("ascii")

    signer = [jdk / "java", "-jar", bt / "lib" / "apksigner.jar"]
    signed = build_dir / "release.apk"
    run(*signer, "sign", "--ks", store, "--ks-key-alias", "saibo",
        "--ks-pass", "env:" + secret, "--v1-signing-enabled", "true",
        "--v2-signing-enabled", "true", "--v3-signing-enabled", "true",
        "--v4-signing-enabled", "false", "--out", signed, apk, env=env)
    run(*signer, "verify", "--verbose", "--print-certs", signed)
    run(bt / "zipalign", "-c", "4", signed)
    with zipfile.ZipFile(signed) as z:
        if z.testzip() is not None:
            raise ValueError("Archive integrity check failed.")
    shutil.copyfile(signed, final)
    digest = hashlib.sha256(final.read_bytes()).hexdigest()
    final.with_suffix(".apk.sha256").write_bytes(f"{digest}  {final.name}\n".encode("ascii"))
    print("Installable APK", final.name, final.stat().st_size, "bytes")
    print("SHA-256", digest)


if __name__ == "__main__":
    main()
