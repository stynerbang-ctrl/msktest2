"""서버 이미지를 만들 때 AI 모델 2개를 내려받고 정상인지 확인"""
import hashlib
import os
import urllib.request

MODELS = {
    "yolox_s.onnx": ("https://github.com/Megvii-BaseDetection/YOLOX/releases/download/0.1.1rc0/yolox_s.onnx",
                     "c5c2d13e59ae883e6af3b45daea64af4833a4951c92d116ec270d9ddbe998063"),
    "pet.onnx": ("https://huggingface.co/open-noodle/pet-recognition-small/resolve/main/recognition/model.onnx",
                 None),
}
os.makedirs("models", exist_ok=True)
for name, (url, sha) in MODELS.items():
    path = os.path.join("models", name)
    urllib.request.urlretrieve(url, path)
    if sha and hashlib.sha256(open(path, "rb").read()).hexdigest() != sha:
        raise SystemExit(f"{name} 파일이 올바르지 않습니다.")
    print(name, os.path.getsize(path), "bytes")

import ai  # noqa: E402  (모델을 받은 뒤 불러와야 함)
from PIL import Image  # noqa: E402

assert ai.embed(Image.new("RGB", (300, 300), "white")).shape == (512,)
print("모델 확인 완료")
