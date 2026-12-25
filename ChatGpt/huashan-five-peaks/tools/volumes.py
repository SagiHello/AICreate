"""Split and restore the two large Huashan release assets, using only Python 3.

    python3 tools/volumes.py stage /private/tmp/release --mib 8
    python3 tools/volumes.py stage /private/tmp/model-only --files 华山五峰.glb
    python3 tools/volumes.py
    python3 tools/volumes.py restore --files 华山五峰.glb

Each directory in volumes/ contains a manifest and a single zlib stream split
into numbered parts. Only the two paths below can be created during restore.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import tempfile
import zlib


ROOT = Path(__file__).resolve().parents[1]
FILES = {"华山五峰.glb": "model", "previews/华山五峰·场景短片.mp4": "film"}
MIB = 1024 * 1024
FORMAT = "huashan-zlib-v1"


def directory(path, create=False):
    """Check each component before descending, including broken symlinks."""
    if ".." in path.parts:
        raise ValueError(f"路径含有上级目录: {path}")
    for item in (*reversed(path.parents), path):
        if item.is_symlink():
            raise ValueError(f"拒绝符号链接: {item}")
        if create and not item.exists():
            item.mkdir(exist_ok=True)
        if not item.is_dir():
            raise ValueError(f"目录不存在: {item}")
    return path


def regular(path):
    if not stat.S_ISREG(path.lstat().st_mode):
        raise ValueError(f"需要普通文件，拒绝链接或特殊文件: {path}")
    return path


def record(name, size, digest):
    return {"file": name, "bytes": size, "sha256": digest.hexdigest()}


def check_record(entry, name):
    # Never use a filename supplied by a manifest to access the filesystem.
    if (not isinstance(entry, dict) or entry.get("file") != name
            or type(entry.get("bytes")) is not int or entry["bytes"] <= 0
            or not isinstance(entry.get("sha256"), str)
            or not re.fullmatch("[a-f0-9]{64}", entry["sha256"])):
        raise ValueError(f"清单条目无效: {name}")


def verify(entry, size, digest):
    if size != entry["bytes"] or digest.hexdigest() != entry["sha256"]:
        raise ValueError(f"字节数或 SHA-256 不匹配: {entry['file']}")


def part_name(index):
    return f"{index:05d}.part"


def stage(name, dest, limit):
    source = ROOT / name
    directory(source.parent)
    regular(source)
    folder = dest / FILES[name]
    if folder.exists() or folder.is_symlink():
        raise FileExistsError(f"分卷目录已存在，请使用新的目标目录: {folder}")

    with tempfile.TemporaryDirectory(dir=dest) as work:
        draft = Path(work) / FILES[name]
        draft.mkdir()
        parts = []

        def save(data):
            filename = part_name(len(parts) + 1)
            (draft / filename).write_bytes(data)
            parts.append(record(filename, len(data), hashlib.sha256(data)))

        compressor = zlib.compressobj(level=6)
        digest = hashlib.sha256()
        size = 0
        pending = bytearray()
        with source.open("rb") as raw:
            while True:
                block = raw.read(MIB)
                digest.update(block)
                size += len(block)
                pending.extend(compressor.compress(block) if block else compressor.flush())
                while len(pending) >= limit:
                    save(pending[:limit])
                    del pending[:limit]
                if not block:
                    break
        if pending:
            save(pending)
        if not size or size != source.stat().st_size:
            raise ValueError(f"输入为空或长度已发生变化: {source}")
        manifest = dict(record(name, size, digest), format=FORMAT, parts=parts)
        (draft / "manifest.json").write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        draft.rename(folder)
    print(f"{name} → {folder}  共 {len(parts)} 卷  SHA-256 {digest.hexdigest()}")


def read_parts(folder, parts):
    for i, part in enumerate(parts, 1):
        filename = part_name(i)
        check_record(part, filename)
        path = regular(folder / filename)
        if path.stat().st_size != part["bytes"]:
            raise ValueError(f"分卷长度不匹配: {path}")
        digest = hashlib.sha256()
        size = 0
        with path.open("rb") as stream:
            for block in iter(lambda: stream.read(MIB), b""):
                digest.update(block)
                size += len(block)
                yield block
        verify(part, size, digest)


def unpack(folder, manifest, output):
    decoder = zlib.decompressobj()
    digest = hashlib.sha256()
    size = 0
    for block in read_parts(folder, manifest["parts"]):
        while block:
            # Bound memory and stop as soon as the declared length is exceeded.
            chunk = decoder.decompress(block, min(MIB, manifest["bytes"] - size + 1))
            if decoder.unused_data or size + len(chunk) > manifest["bytes"]:
                raise ValueError(f"压缩流含有多余数据: {folder}")
            block = decoder.unconsumed_tail
            size += len(chunk)
            digest.update(chunk)
            output.write(chunk)
    if not decoder.eof:
        raise ValueError(f"压缩流不完整: {folder}")
    verify(manifest, size, digest)


def restore(name):
    folder = directory(ROOT / "volumes" / FILES[name])
    manifest = json.loads(regular(folder / "manifest.json").read_text(encoding="utf-8"))
    check_record(manifest, name)
    if (manifest.get("format") != FORMAT
            or not isinstance(manifest.get("parts"), list) or not manifest["parts"]):
        raise ValueError(f"清单格式错误: {folder}")

    target = ROOT / name
    directory(target.parent, create=True)
    if target.exists() or target.is_symlink():
        digest = hashlib.sha256()
        with regular(target).open("rb") as current:
            for block in iter(lambda: current.read(MIB), b""):
                digest.update(block)
            if current.tell() != manifest["bytes"] or digest.hexdigest() != manifest["sha256"]:
                raise FileExistsError(f"已有文件内容不同，未覆盖: {target}")
        print(f"已存在，校验通过: {name}")
        return

    with tempfile.TemporaryDirectory(dir=target.parent) as work:
        draft = Path(work) / "asset"
        with draft.open("xb") as output:
            unpack(folder, manifest, output)
        # Atomically publish on the same filesystem. Even if a new target
        # appeared while unpacking, link() will fail instead of replacing it.
        os.link(draft, target)
    print(f"还原成功: {target}  SHA-256 {manifest['sha256']}")


def mib(value):
    size = float(value)
    if not 1 / MIB <= size < 100:
        raise argparse.ArgumentTypeError("每卷须至少 1 字节且小于 100 MiB")
    return int(size * MIB)


def main():
    parser = argparse.ArgumentParser(description="默认从工程内的 volumes/ 还原华山模型和影片。")
    sub = parser.add_subparsers(dest="action")
    split = sub.add_parser("stage", help="生成发布分卷")
    split.add_argument("dest", type=Path)
    split.add_argument("--mib", type=mib, default="8", help="单卷大小上限，单位 MiB，可用小数")
    for command in (split, sub.add_parser("restore", help="还原指定文件")):
        command.add_argument("--files", nargs="+", choices=FILES)
    args = parser.parse_args()
    try:
        files = dict.fromkeys(getattr(args, "files", None) or FILES)
        if args.action == "stage":
            dest = directory(args.dest.absolute() / "volumes", create=True)
            for name in files:
                stage(name, dest, args.mib)
        else:
            for name in files:
                restore(name)
    except (OSError, ValueError, zlib.error) as exc:
        parser.exit(1, f"处理失败: {exc}\n")


if __name__ == "__main__":
    main()
