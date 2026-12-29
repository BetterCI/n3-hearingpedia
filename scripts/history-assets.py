"""Optional smoke test for an exported museum. Requires Python 3, numpy and OpenCV."""
from argparse import ArgumentParser
import base64
import hashlib
from pathlib import Path
import re
import xml.etree.ElementTree as ET

import cv2
import numpy as np


def check_export(root: Path, prefix: str, site: str) -> None:
    url = site.rstrip("/") + "/" + prefix.strip("/")
    locations = [node.text for node in ET.parse(root / "sitemap.xml").findall(".//{*}loc")]
    assert len(set(locations)) == len(locations), "Duplicate sitemap URL"
    pages = list((root / "history").rglob("index.html"))
    assert len(pages) == 80 + 2 * (36 + 58), len(pages)
    detector = cv2.QRCodeDetector()
    count = 0
    for page in pages:
        path = page.parent.relative_to(root).as_posix()
        expected = url.rstrip("/") + "/" + path + "/"
        assert expected in locations, expected
        if "/exhibit/" not in path and "/lab/" not in path and "/instrument/" not in path:
            continue
        data = re.search(r'src="data:image/png;base64,([^"]+)"', page.read_text(encoding="utf8"))
        assert data, path
        buf = np.frombuffer(base64.b64decode(data[1]), dtype=np.uint8)
        image = cv2.imdecode(buf, cv2.IMREAD_GRAYSCALE)
        actual = detector.detectAndDecode(image)[0]
        if not actual and "/lab/" in path:
            # Also decode at the CSS display width of the laboratory share card.
            rendered = cv2.resize(image, (152, 152), interpolation=cv2.INTER_NEAREST)
            actual = detector.detectAndDecode(rendered)[0]
        if not actual and "/instrument/" not in path:
            enlarged = cv2.resize(image, None, fx=2, fy=2, interpolation=cv2.INTER_NEAREST)
            actual = detector.detectAndDecode(enlarged)[0]
        assert actual == expected, (actual, expected)
        count += 1
    assert count == 40 + 2 * (36 + 58), count
    catalog = Path("docs/research/hearing-history/media.md").read_text(encoding="utf8")
    records = re.findall(r"\| ([\w.]+) \| (\d+) \| `([0-9a-f]{64})`", catalog)
    assert len(records) == 10, "Check the media inventory"
    for filename, size, sha256 in records:
        for folder in (Path("public/history"), root / "history"):
            data = (folder / filename).read_bytes()
            assert len(data) == int(size) and hashlib.sha256(data).hexdigest() == sha256, folder / filename
    print(f"{url} · {len(pages)} sitemap entries, {count} QR codes, {len(records)} media hashes OK")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("prefix")
    parser.add_argument("--site", default="https://betterci.github.io")
    args = parser.parse_args()
    check_export(args.root, args.prefix, args.site)
