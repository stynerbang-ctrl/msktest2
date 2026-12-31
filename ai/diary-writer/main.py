"""멍세권 그림일기 글쓰기 서버. 입력한 단어와 일기는 서버에 저장하지 않습니다."""
import os
import re
import secrets
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel

import diary

API_KEY = os.getenv("API_KEY", "")


@asynccontextmanager
async def lifespan(app):
    diary.start_loading()
    yield


app = FastAPI(title="멍세권 그림일기 서버", lifespan=lifespan)


def check_key(x_api_key: str = Header(default="")):
    if not API_KEY:
        raise HTTPException(500, "서버에 API_KEY가 설정되지 않았습니다.")
    if not secrets.compare_digest(x_api_key.encode(), API_KEY.encode()):
        raise HTTPException(401, "API 키가 맞지 않습니다.")


def wait_model():
    try:
        diary.wait_ready()
    except TimeoutError:
        raise HTTPException(503, "모델을 아직 준비 중입니다. 1분 뒤 다시 시도해 주세요.")
    except RuntimeError as e:
        raise HTTPException(500, str(e))


class DiaryRequest(BaseModel):
    keywords: list[str]


@app.get("/")
def test_page():
    return FileResponse(os.path.join(os.path.dirname(__file__), "static", "test.html"))


@app.get("/ready", dependencies=[Depends(check_key)])
def ready():
    """서버 깨우기: 모델이 준비될 때까지 기다렸다가 응답"""
    wait_model()
    return {"status": "ok"}


@app.post("/diary", dependencies=[Depends(check_key)])
def write_diary(req: DiaryRequest):
    words = [k.strip() for k in req.keywords if k.strip()]
    if not 2 <= len(words) <= 5:
        raise HTTPException(400, "단어는 2~5개 입력해 주세요.")
    if not all(re.fullmatch(r"[가-힣0-9 ]{1,20}", w) for w in words):
        raise HTTPException(400, "단어는 한글과 숫자로 20자까지 쓸 수 있습니다.")
    wait_model()
    result = diary.make_diary(words)
    if result is None:
        raise HTTPException(503, "일기를 만들지 못했습니다. 다시 시도해 주세요.")
    return result
