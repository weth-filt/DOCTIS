"""Download the approved public dataset; fail if its checksum changes."""
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen, Request

BASE = Path(__file__).resolve().parent


def fetch():
    config = json.loads((BASE / "dataset_config.json").read_text(encoding="utf-8"))
    destination = BASE / "data" / "pima-indians-diabetes.csv"
    expected = config["source_sha256"]
    if destination.exists() and hashlib.sha256(destination.read_bytes()).hexdigest() == expected:
        print("Đã có dữ liệu Pima đúng SHA-256.")
        return destination
    request = Request(config["source_data_url"], headers={"User-Agent": "DOCTIS-reproducible-dataset-fetch"})
    with urlopen(request, timeout=30) as response:
        content = response.read(200_001)
    if len(content) > 200_000 or hashlib.sha256(content).hexdigest() != expected:
        raise ValueError("Nguồn dữ liệu thay đổi hoặc không đúng bản đã chốt; chưa ghi đè dữ liệu.")
    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary = destination.with_suffix(".csv.part")
    temporary.write_bytes(content)
    temporary.replace(destination)
    print("Đã tải bản Pima đúng SHA-256.")
    return destination


if __name__ == "__main__":
    fetch()
