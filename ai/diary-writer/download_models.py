"""서버 이미지를 만들 때 모델을 내려받고 파일이 온전한지 확인"""
import hashlib
import json
import os
import sys
import urllib.request

REPO = "https://registry.ollama.ai/v2/cookieshake/kanana-1.5-8b-instruct-2505"
MANIFEST_ID = "4aa8ac595cc4"  # ollama.com에 표시된 Q4_K_M 버전 번호
CONFIG = "https://huggingface.co/kakaocorp/kanana-1.5-8b-instruct-2505/resolve/main/tokenizer_config.json"

req = urllib.request.Request(f"{REPO}/manifests/Q4_K_M", headers={
    "Accept": "application/vnd.docker.distribution.manifest.v2+json"})
raw = urllib.request.urlopen(req).read()
if not hashlib.sha256(raw).hexdigest().startswith(MANIFEST_ID):
    raise SystemExit("모델 버전이 확인했던 것과 다릅니다: " + hashlib.sha256(raw).hexdigest()[:12])
layer = next(x for x in json.loads(raw)["layers"] if x["mediaType"].endswith("image.model"))
print("모델 크기:", round(layer["size"] / 1e9, 2), "GB", flush=True)

if "--check" in sys.argv:  # 배포 전에 주소와 버전만 빠르게 확인
    assert json.load(urllib.request.urlopen(CONFIG))["chat_template"]
    raise SystemExit(0)

os.makedirs("models", exist_ok=True)
sha, done = hashlib.sha256(), 0
with urllib.request.urlopen(f"{REPO}/blobs/{layer['digest']}") as r, open("models/kanana.gguf", "wb") as f:
    while chunk := r.read(1 << 22):
        f.write(chunk)
        sha.update(chunk)
        if (done + len(chunk)) >> 29 != done >> 29:
            print(f"{(done + len(chunk)) / 1e9:.1f} GB 받음", flush=True)
        done += len(chunk)
if "sha256:" + sha.hexdigest() != layer["digest"]:
    raise SystemExit("모델 파일이 손상되었습니다. 다시 실행해 주세요.")

urllib.request.urlretrieve(CONFIG, "models/tokenizer_config.json")
assert json.load(open("models/tokenizer_config.json", encoding="utf-8"))["chat_template"]
print("모델 확인 완료")
