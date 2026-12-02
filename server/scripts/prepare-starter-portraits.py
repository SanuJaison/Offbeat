"""Fetch a bounded, reproducible selection of licensed synthetic adult portraits.

The source CSV describes generated people, not attributes inferred from real faces.
No database or Cloudinary operations occur here. Existing files are hash-checked.
"""
import concurrent.futures
import csv
import hashlib
import io
import json
import pathlib
import re
import time
import urllib.parse
import urllib.request
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "artifacts" / "starter" / "portraits"
OUT.mkdir(parents=True, exist_ok=True)
DATASET = "selfishgene/sfhq-t2i-synthetic-faces-from-text-2-image-models"
BASE = "https://www.kaggle.com/api/v1/datasets/"
SOURCE = "https://www.kaggle.com/datasets/" + DATASET
LICENSE_URL = "https://github.com/SelfishGene/SFHQ-T2I-dataset/blob/main/LICENSE.txt"
HEADERS = {"User-Agent": "OffbeatStarterContent/1.0 (https://github.com/SanuJaison/Offbeat)"}


def fetch(url, cap=5_000_000):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=45) as response:
                data = response.read(cap + 1)
                if len(data) > cap:
                    raise ValueError("Source exceeds bounded download cap")
                return data
        except Exception:
            if attempt == 2:
                raise
            time.sleep(attempt + 1)


def metadata():
    target = OUT / "metadata.csv"
    if not target.exists():
        raw = fetch(BASE + "download/" + DATASET + "/SFHQ_T2I_dataset.csv", 30_000_000)
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            info = archive.getinfo("SFHQ_T2I_dataset.csv")
            if info.file_size > 65_000_000:
                raise ValueError("Metadata exceeds bounded extraction cap")
            target.write_bytes(archive.read(info))
    with target.open(encoding="utf8") as handle:
        return {row["image_filename"]: row for row in csv.DictReader(handle)}


def adult(row):
    prompt = row["text_prompt"]
    age = re.search(r"\b(\d{1,2})[ -]year[ -]old\b", prompt, re.I)
    if not age or not 21 <= int(age.group(1)) <= 75:
        return None
    if re.search(r"\b(baby|toddler|child|teenage|teenager|boy|girl)\b", prompt, re.I):
        return None
    gender = "woman" if re.search(r"\b(woman|mother|grandmother|female)\b", prompt, re.I) else "man" if re.search(r"\b(man|father|grandfather|male)\b", prompt, re.I) else "unspecified"
    return {"ageFromPrompt": int(age.group(1)), "genderFromPrompt": gender}


rows = metadata()
listed = []
token = None
for page in range(8):
    params = {"pageSize": 200}
    if token:
        params["pageToken"] = token
    response = json.loads(fetch(BASE + "list/" + DATASET + "?" + urllib.parse.urlencode(params), 2_000_000))
    listed.extend(response.get("datasetFiles", []))
    token = response.get("nextPageToken")
    if not token:
        break
    print(f"Listed {len(listed)} source files", flush=True)

eligible = []
seen = set()
for item in listed:
    name = item["name"]
    filename = pathlib.PurePosixPath(name).name
    row = rows.get(filename)
    if filename in seen or not row or not filename.lower().endswith(".jpg") or item.get("totalBytes", 0) > 5_000_000:
        continue
    if row["model_used"] not in {"FLUX1_dev", "FLUX1_pro"} or re.search(r"\b(anime|cartoon|illustration|painting|watercolor|3d render|pixar)\b", row["text_prompt"], re.I):
        continue
    details = adult(row)
    if not details:
        continue
    seen.add(filename)
    eligible.append({"datasetPath": name, "filename": filename, "model": row["model_used"], "prompt": row["text_prompt"], **details})

# Stable sampling across the supplied generated prompts, balanced across the
# generator's adult man/woman wording. No demographic classification of pixels.
def stable_key(item):
    return hashlib.sha256(("offbeat-starter-v1:" + item["datasetPath"]).encode()).hexdigest()

groups = {gender: sorted([item for item in eligible if item["genderFromPrompt"] == gender], key=stable_key) for gender in ["woman", "man", "unspecified"]}
selected = []
while len(selected) < 150 and any(groups.values()):
    for gender in groups:
        if groups[gender] and len(selected) < 150:
            selected.append(groups[gender].pop(0))
if len(selected) != 150:
    raise ValueError(f"Only {len(selected)} adult candidates found; no unsupported filler was added")

manifest_path = OUT / "manifest.json"
existing = {item["id"]: item for item in json.loads(manifest_path.read_text(encoding="utf8"))} if manifest_path.exists() else {}


def download(pair):
    index, item = pair
    target = OUT / f"portrait-{index + 1:03}.jpg"
    url = BASE + "download/" + DATASET + "/" + urllib.parse.quote(item["datasetPath"], safe="")
    prior = existing.get(f"portrait-{index + 1:03}")
    if prior and prior["datasetPath"] == item["datasetPath"] and target.exists() and hashlib.sha256(target.read_bytes()).hexdigest() == prior["sha256"]:
        return {**prior, "path": str(target)}
    raw = fetch(url)
    if raw.startswith(b"PK"):
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            matches = [entry for entry in archive.infolist() if pathlib.PurePosixPath(entry.filename).name == item["filename"] and not entry.is_dir()]
            if len(matches) != 1 or matches[0].file_size > 5_000_000:
                raise ValueError("Unexpected individual image archive")
            raw = archive.read(matches[0])
    if not raw.startswith(b"\xff\xd8\xff") or len(raw) > 5_000_000:
        raise ValueError("Expected a bounded JPEG source")
    target.write_bytes(raw)
    return {"id": f"portrait-{index + 1:03}", "path": str(target), "sourceUrl": SOURCE, "downloadUrl": url, "license": "MIT", "licenseUrl": LICENSE_URL, "author": "David Beniaguev", "synthetic": True, "bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest(), **item}


manifest = []
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
    for result in pool.map(download, enumerate(selected)):
        manifest.append(result)
        if len(manifest) % 15 == 0:
            print(f"Downloaded {len(manifest)}/150 adult synthetic portraits", flush=True)
manifest.sort(key=lambda item: item["id"])
manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
license_text = fetch("https://raw.githubusercontent.com/SelfishGene/SFHQ-T2I-dataset/main/LICENSE.txt", 10_000).decode("utf8")
(OUT / "MIT-LICENSE.txt").write_text(license_text, encoding="utf8")
print(json.dumps({"portraits": len(manifest), "eligible": len(eligible), "listed": len(listed), "bytes": sum(item["bytes"] for item in manifest), "manifest": str(OUT / "manifest.json")}))
