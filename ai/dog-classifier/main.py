"""멍세권 강아지 사진 분류 서버. 사진과 특징값은 서버에 저장하지 않습니다."""
import json
import math
import os
import secrets

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import FileResponse
from PIL import Image, UnidentifiedImageError

import ai

API_KEY = os.getenv("API_KEY", "")
MAX_BYTES = 15 * 1024 * 1024

app = FastAPI(title="멍세권 강아지 분류 서버")


def check_key(x_api_key: str = Header(default="")):
    if not API_KEY:
        raise HTTPException(500, "서버에 API_KEY가 설정되지 않았습니다.")
    if not secrets.compare_digest(x_api_key.encode(), API_KEY.encode()):
        raise HTTPException(401, "API 키가 맞지 않습니다.")


def read_photo(file):
    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "사진은 15MB까지 올릴 수 있습니다.")
    return data


def run(func, *args):
    try:
        return func(*args)
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise HTTPException(400, "사진 파일을 열 수 없습니다. JPG나 PNG로 올려 주세요.")


def read_gallery(text):
    """등록 정보가 올바른 모양인지 검사"""
    try:
        g = json.loads(text)
        ok = isinstance(g, dict) and g and all(
            isinstance(v, list) and v and all(
                isinstance(e, list) and len(e) == 512
                and all(type(n) in (int, float) and math.isfinite(n) for n in e)
                for e in v)
            for v in g.values())
    except ValueError:
        ok = False
    if not ok:
        raise HTTPException(400, "gallery는 {강아지ID: [특징값 512개, ...]} 모양이어야 합니다.")
    return g


@app.get("/")
def test_page():
    return FileResponse(os.path.join(os.path.dirname(__file__), "static", "test.html"))


@app.get("/health")
def health():
    return {"status": "ok", "T_UNKNOWN": ai.T_UNKNOWN, "T_MARGIN": ai.T_MARGIN}


@app.post("/embed", dependencies=[Depends(check_key)])
def embed(file: UploadFile = File(...)):
    """강아지 등록용: 사진 → 특징값. Node 서버가 결과를 MySQL에 저장합니다."""
    res = run(ai.analyze, read_photo(file))
    for a in res["animals"]:
        a["embedding"] = [round(float(v), 6) for v in a["embedding"]]
    return res


@app.post("/classify", dependencies=[Depends(check_key)])
def classify(file: UploadFile = File(...), gallery: str = Form(...)):
    """사진 분류용: 사진 + 그 유치원 강아지들의 특징값 → 누구인지"""
    profiles = ai.make_profiles(read_gallery(gallery))
    if not profiles:
        raise HTTPException(400, "등록된 강아지가 없습니다.")
    return run(ai.classify, read_photo(file), profiles)
