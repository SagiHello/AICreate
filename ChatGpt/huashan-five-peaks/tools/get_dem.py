"""Rebuild Huashan's WGS84 elevation grids from public GLO-30 & AW3D30 COGs.

Usage: python3 tools/get_dem.py [--cache /path/to/cache]
Dependencies: numpy, Pillow, certifi; curl for downloading the required ranges only.
"""
import argparse
import io
import json
from pathlib import Path
import subprocess
import tempfile
import zlib

import certifi
import numpy as np
from PIL import Image, TiffImagePlugin

DATA = Path(__file__).resolve().parents[1] / "data"
TILE = "Copernicus_DSM_COG_10_N34_00_E110_00_DEM"
URL = f"https://copernicus-dem-30m.s3.amazonaws.com/{TILE}/{TILE}.tif"
ALOS_URL = ("https://opentopography.s3.sdsc.edu/raster/AW3D30/"
            "AW3D30_global/ALPSMLC30_N034E110_DSM.tif")
# The COG stores the sample at (110 E, 35 N) in pixel (0, 0), PixelIsPoint.
# Take all columns from the first block column and rows in [34.26 N, 34.70 N].
ROW_START, ROW_END = 1080, 2664
SIDE = 1024


def fetch(cache, filename, start, size, url=URL):
    path = cache / filename
    if not path.exists() or path.stat().st_size != size:
        subprocess.run(["curl", "-fsSL", "--retry", "2", "--connect-timeout", "15",
                        "--cacert", certifi.where(), "--range", f"{start}-{start + size - 1}",
                        url, "-o", str(path)],
                       check=True)
    if path.stat().st_size != size:
        raise ValueError(f"Incorrect byte count in {path}, expected {size}")
    return path.read_bytes()


def decode(payload):
    # TIFF Predictor=3: undo byte differences across each row, then interleave
    # the four planes from most to least significant byte for each float.
    raw = zlib.decompress(payload)
    rows = np.frombuffer(raw, np.uint8).reshape(SIDE, SIDE * 4)
    planes = np.cumsum(rows, axis=1, dtype=np.uint8).reshape(SIDE, 4, SIDE)
    return planes.transpose(0, 2, 1).copy().view(">f4")[:, :, 0]


def build_overview(cache):
    header = fetch(cache, "header.bin", 0, 16384)
    with Image.open(io.BytesIO(header)) as img:
        tags = img.tag_v2
        if not (img.size == (3600, 3600) and img.mode == "F"
                and tags[322] == tags[323] == SIDE and tags[317] == 3 and tags[259] == 8
                and tags[33922][:5] == (0, 0, 0, 110, 35)
                and tags[33550][:2] == (1/3600, 1/3600)):
            raise ValueError("Unexpected COG layout or pixel coordinates")
        offsets, lengths = tags[324], tags[325]
    blocks = [decode(fetch(cache, f"block{k}.bin", offsets[k], lengths[k]))
              for k in (4, 8)]
    values = np.vstack(blocks)[ROW_START - SIDE:ROW_END + 1 - SIDE]
    if not (np.all(np.isfinite(values)) and 0 < values.min() < 500 and 2100 < values.max() < 4000):
        raise ValueError("Invalid data or unexpected elevation range")
    grid = np.rint(values).astype("<i2")
    meta = dict(west=110, east=110+(SIDE-1)/3600, north=35-ROW_START/3600,
                south=35-ROW_END/3600, width=grid.shape[1], height=grid.shape[0],
                format="int16-le", units="m", source="Copernicus DEM GLO-30", url=URL)
    (DATA / "dem.bin").write_bytes(grid.tobytes())
    (DATA / "dem.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    print(f"{meta['width']} x {meta['height']}, range {grid.min()} to {grid.max()} m")


def build_detail(cache):
    header = fetch(cache, "alos-header.bin", 0, 16384, ALOS_URL)
    with Image.open(io.BytesIO(header)) as img:
        tags = img.tag_v2
        if not (header[:2] == b"II" and img.size == (3600, 3600)
                and tags[322] == tags[323] == 512 and tags[317] == 1 and tags[259] == 5
                and tags[258] == (16,) and tags[339] == (2,)
                and tags[33922][:5] == (0, 0, 0, 110, 35)
                and tags[33550][:2] == (1/3600, 1/3600)
                and tags[34735][8:12] == (1025, 0, 1, 1)):
            raise ValueError("Unexpected AW3D30 layout or pixel coordinates")
        # 8 tiles per row. The first tile on the fourth row contains all peaks.
        payload = fetch(cache, "alos24.bin", tags[324][24], tags[325][24], ALOS_URL)
    # Wrap the single LZW block as one TIFF strip so libtiff can decode it.
    block = TiffImagePlugin.ImageFileDirectory_v2()
    for key, value in {256:512, 257:512, 258:16, 259:5, 262:1, 273:0, 277:1,
                       278:512, 279:len(payload), 339:2}.items():
        block[key] = value
    buf = io.BytesIO()
    block.save(buf)
    buf.write(payload)
    buf.seek(0)
    with Image.open(buf) as im:
        grid = np.array(im, dtype="<i2")
    if not (0 < grid.min() < 500 and 2100 < grid.max() < 4000):
        raise ValueError("Invalid data or unexpected elevation range in AW3D30")
    # PixelIsArea. The first sample is half an arcsecond inside the tile.
    meta = dict(west=110+0.5/3600, east=110+511.5/3600, north=35-1536.5/3600,
                south=35-2047.5/3600, width=512, height=512, format="int16-le", units="m",
                source="AW3D30 (JAXA) via OpenTopography", url=ALOS_URL)
    (DATA / "detail.bin").write_bytes(grid.tobytes())
    (DATA / "detail.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    print(f"512 x 512, range {grid.min()} to {grid.max()} m")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, help="Reuse downloaded COG blocks here")
    parser.add_argument("--layer", choices=["overview", "detail", "both"], default="both")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as temp:
        cache = args.cache or Path(temp)
        cache.mkdir(parents=True, exist_ok=True)
        DATA.mkdir(parents=True, exist_ok=True)
        if args.layer in ("overview", "both"):
            build_overview(cache)
        if args.layer in ("detail", "both"):
            build_detail(cache)
