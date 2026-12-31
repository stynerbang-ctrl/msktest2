"""강아지 찾기(YOLOX) + 강아지 구별(pet-recognition-small) 기능 모음"""
import io
import os

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps

MODEL_DIR = os.getenv("MODEL_DIR", os.path.join(os.path.dirname(__file__), "models"))

T_UNKNOWN = float(os.getenv("T_UNKNOWN", "0.50"))  # 1순위 점수가 이보다 낮으면 "미분류"
T_MARGIN = float(os.getenv("T_MARGIN", "0.05"))    # 1·2순위 차이가 이보다 작으면 "오분류 의심"
T_DETECT = float(os.getenv("T_DETECT", "0.35"))    # 이 점수 이상이면 동물로 인정

# 털이 많은 강아지는 고양이·양·곰으로 잘못 찾기도 해서 함께 후보로 둡니다
ANIMALS = {15: "고양이", 16: "강아지", 18: "양", 21: "곰"}

Image.MAX_IMAGE_PIXELS = 60_000_000  # 비정상적으로 큰 사진 막기


def _session(name):
    opt = ort.SessionOptions()
    opt.intra_op_num_threads = int(os.getenv("THREADS", "2"))
    return ort.InferenceSession(os.path.join(MODEL_DIR, name), opt,
                                providers=["CPUExecutionProvider"])


detector = _session("yolox_s.onnx")
recognizer = _session("pet.onnx")


def open_photo(data):
    """사진 열기 + 휴대폰 사진 회전 보정"""
    img = Image.open(io.BytesIO(data))
    img = ImageOps.exif_transpose(img).convert("RGB")
    img.thumbnail((2000, 2000))
    return img


# ---------- 1. 강아지 찾기 ----------
def _make_grid(size=640):
    grids, strides = [], []
    for s in (8, 16, 32):
        n = size // s
        y, x = np.meshgrid(np.arange(n), np.arange(n), indexing="ij")
        grids.append(np.stack((x, y), 2).reshape(-1, 2))
        strides.append(np.full((n * n, 1), s))
    return np.concatenate(grids), np.concatenate(strides)


GRID, STRIDE = _make_grid()


def _overlap(a, b):
    """두 네모가 겹치는 정도(IoU)"""
    w = min(a[2], b[2]) - max(a[0], b[0])
    h = min(a[3], b[3]) - max(a[1], b[1])
    if w <= 0 or h <= 0:
        return 0.0
    inter = w * h
    area = lambda r: (r[2] - r[0]) * (r[3] - r[1])
    return inter / (area(a) + area(b) - inter)


def find_animals(img):
    ratio = min(640 / img.width, 640 / img.height)
    small = img.resize((max(1, int(img.width * ratio)), max(1, int(img.height * ratio))),
                       Image.BILINEAR)
    canvas = np.full((640, 640, 3), 114, np.float32)
    canvas[:small.height, :small.width] = np.asarray(small)[:, :, ::-1]  # RGB → BGR
    x = canvas.transpose(2, 0, 1)[None]
    out = detector.run(None, {detector.get_inputs()[0].name: x})[0][0]

    center = (out[:, :2] + GRID) * STRIDE
    size = np.exp(out[:, 2:4]) * STRIDE
    boxes = np.concatenate((center - size / 2, center + size / 2), 1) / ratio
    ids = list(ANIMALS)
    scores = out[:, 4:5] * out[:, [5 + i for i in ids]]
    best, kind = scores.max(1), scores.argmax(1)

    found = []
    for i in np.argsort(-best):
        if best[i] < T_DETECT:
            break
        b = boxes[i]
        box = [int(max(0, b[0])), int(max(0, b[1])),
               int(min(img.width, b[2])), int(min(img.height, b[3]))]
        if box[2] - box[0] < 20 or box[3] - box[1] < 20:
            continue
        if all(_overlap(box, f["box"]) < 0.45 for f in found):
            found.append({"box": box, "detect_score": round(float(best[i]), 3),
                          "kind": ANIMALS[ids[int(kind[i])]]})
    return found


# ---------- 2. 강아지 특징값 ----------
MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)


def embed(img):
    x = np.asarray(img.resize((224, 224), Image.BILINEAR), np.float32) / 255.0
    x = ((x - MEAN) / STD).transpose(2, 0, 1)[None].astype(np.float32)
    e = recognizer.run(None, {recognizer.get_inputs()[0].name: x})[0][0]
    return e / np.linalg.norm(e)


def analyze(data):
    """사진 한 장 → 찾은 동물마다 위치와 특징값. 못 찾으면 사진 전체를 씁니다."""
    img = open_photo(data)
    found = find_animals(img)
    detected = bool(found)
    if not detected:
        found = [{"box": [0, 0, img.width, img.height], "detect_score": 0.0, "kind": None}]
    for f in found:
        f["embedding"] = embed(img.crop(f["box"]))
    return {"width": img.width, "height": img.height, "detected": detected, "animals": found}


# ---------- 3. 누구인지 판별 ----------
def make_profiles(gallery):
    """{강아지ID: [특징값, ...]} → {강아지ID: 대표 특징값}"""
    out = {}
    for dog, embs in gallery.items():
        m = np.mean(np.asarray(embs, np.float32), axis=0)
        n = np.linalg.norm(m)
        if n > 0:
            out[dog] = m / n
    return out


def judge(emb, profiles, detected=True):
    ranked = sorted(((d, float(np.dot(emb, p))) for d, p in profiles.items()),
                    key=lambda t: -t[1])
    d1, s1 = ranked[0]
    d2, s2 = ranked[1] if len(ranked) > 1 else (None, None)
    margin = None if s2 is None else s1 - s2
    if s1 < T_UNKNOWN:
        status = "미분류"
    elif not detected or (margin is not None and margin < T_MARGIN):
        status = "오분류 의심"
    else:
        status = "확정"
    r = lambda v: None if v is None else round(v, 3)
    return {"status": status, "first": d1, "first_score": r(s1),
            "second": d2, "second_score": r(s2), "margin": r(margin)}


def classify(data, profiles):
    res = analyze(data)
    for a in res["animals"]:
        a.update(judge(a.pop("embedding"), profiles, res["detected"]))
    # 한 사진에 같은 강아지가 두 번 나올 수는 없으므로 점수가 낮은 쪽은 사람이 확인
    used = set()
    for a in sorted(res["animals"], key=lambda a: -a["first_score"]):
        if a["status"] == "확정":
            if a["first"] in used:
                a["status"] = "오분류 의심"
            used.add(a["first"])
    return res
