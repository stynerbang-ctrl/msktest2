"""키워드 → 강아지 그림일기 2~3문장 (Kanana 1.5 8B, 4비트 압축, GPU 없이 실행)"""
import json
import os
import random
import re
import threading
import time

from llama_cpp import Llama, LlamaGrammar
from llama_cpp.llama_chat_format import Jinja2ChatFormatter

MODEL_DIR = os.getenv("MODEL_DIR", os.path.join(os.path.dirname(__file__), "models"))
THREADS = int(os.getenv("THREADS", str(os.cpu_count() or 4)))
TRIES = int(os.getenv("TRIES", "3"))        # 단어가 빠졌을 때 다시 써 보는 최대 횟수
DDA_RATE = 0.5                              # 지난 일 문장 끝을 '따'로 바꾸는 비율

SYSTEM_PROMPT = """너는 강아지 유치원에 다니는 강아지야. 선생님이 준 단어로 오늘의 그림일기를 써.
- 단어의 뜻을 모두 넣고, 일이 일어난 순서대로 자연스럽게 이어 쓴다.
- 강아지가 실제로 할 수 있는 행동만 쓴다. 단어에 없는 큰 사건은 지어내지 않는다.
- 쉽고 짧은 문장 2~3개. 모든 문장은 '다'로 끝낸다.
- 맞춤법에 맞는 바른 한글만 쓴다. 이모지와 외국어는 쓰지 않는다. 일기 내용만 출력한다."""

# 예시는 바른 맞춤법으로 둡니다. 아이 말투는 아래 childify가 만듭니다.
EXAMPLES = [
    ("공놀이, 간식", "친구들이랑 공놀이를 했다. 놀고 나서 간식을 먹으니 정말 맛있었다!"),
    ("산책, 눈, 친구", "친구랑 눈길을 산책했다! 발은 시렸지만 정말 신났다!"),
    ("목욕, 낮잠", "목욕을 하고 나니 몸이 뽀송뽀송했다. 그대로 낮잠을 쿨쿨 잤다."),
    ("훈련, 앉아, 칭찬", "오늘 앉아 훈련을 했다. 내가 잘해서 칭찬을 받았다. 어깨가 으쓱했다!"),
    ("장난감, 속상했다", "친구가 내 장난감을 가져갔다. 조금 속상했지만 같이 놀았다."),
    ("새 친구, 부끄러움", "오늘 새 친구가 왔다. 부끄러워서 선생님 뒤에 숨었다. 내일은 인사할 거다!"),
]

# 모델이 이 모양(한글 문장 2~3개, '다'로 끝남)으로만 쓰도록 강제
GRAMMAR = r'''
root ::= s " " s (" " s)?
s ::= [가-힣0-9] [가-힣0-9 ,]{1,45} "다" [.!]
'''
PATTERN = re.compile(r"[가-힣0-9][가-힣0-9 ,]*다[.!](?: [가-힣0-9][가-힣0-9 ,]*다[.!]){1,2}")

_llm = _format = _grammar = None
_error = None
_ready = threading.Event()
_lock = threading.Lock()  # 한 번에 한 개씩 처리


def _token_text(v):
    return v["content"] if isinstance(v, dict) else (v or "")


def _load():
    global _llm, _format, _grammar, _error
    try:
        t = time.time()
        with open(os.path.join(MODEL_DIR, "tokenizer_config.json"), encoding="utf-8") as f:
            conf = json.load(f)
        _format = Jinja2ChatFormatter(template=conf["chat_template"],
                                      eos_token=_token_text(conf.get("eos_token")),
                                      bos_token=_token_text(conf.get("bos_token")))
        _grammar = LlamaGrammar.from_string(GRAMMAR, verbose=False)
        _llm = Llama(os.path.join(MODEL_DIR, "kanana.gguf"), n_ctx=2048, n_batch=512,
                     n_threads=THREADS, n_threads_batch=THREADS, use_mmap=False, verbose=False)
        _write(["산책", "간식"])  # 공통 지시문을 미리 읽혀 첫 일기를 빠르게
        print(f"모델 준비 완료: {time.time() - t:.0f}초", flush=True)
    except Exception as e:  # noqa: BLE001
        _error = e
        print("모델 준비 실패:", repr(e), flush=True)
    finally:
        _ready.set()


def start_loading():
    threading.Thread(target=_load, daemon=True).start()


def wait_ready(seconds=270):
    if not _ready.wait(seconds):
        raise TimeoutError
    if _error:
        raise RuntimeError("모델을 불러오지 못했습니다.")


def _write(keywords):
    msgs = [{"role": "system", "content": SYSTEM_PROMPT}]
    for words, text in EXAMPLES:
        msgs += [{"role": "user", "content": "단어: " + words},
                 {"role": "assistant", "content": text}]
    msgs.append({"role": "user", "content": "단어: " + ", ".join(keywords)})
    prompt = _format(messages=msgs).prompt
    tokens = _llm.tokenize(prompt.encode("utf-8"), add_bos=False, special=True)
    out = _llm.create_completion(tokens, max_tokens=120, temperature=0.5, top_p=0.9,
                                 top_k=0, min_p=0.0, repeat_penalty=1.0,
                                 seed=random.randrange(2**31), grammar=_grammar)
    return out["choices"][0]["text"].strip()


def coverage(keywords, text):
    """단어가 일기에 몇 개 들어갔는지"""
    score = 0
    for k in keywords:
        first = k.split()[0]
        stem = re.sub(r"(은|는|을|를|도)$", "", first) or first
        score += stem[:2] in text
    return score


def childify(text):
    """바른 문장 → 아이 말투 (노트북과 같은 규칙)"""
    text = text.replace("좋", "조").replace("싶", "십")
    # 받침 ㅆ을 ㅅ으로
    text = "".join(chr(ord(c) - 1) if "가" <= c <= "힣" and (ord(c) - 0xAC00) % 28 == 20 else c
                   for c in text)

    def end(m):
        past = (ord(m[1]) - 0xAC00) % 28 == 19
        return m[1] + ("따" if past and random.random() < DDA_RATE else "다")
    return re.sub(r"([가-힣])다(?=[.!])", end, text)


def make_diary(keywords):
    t = time.time()
    best = None
    with _lock:
        for n in range(1, TRIES + 1):
            text = _write(keywords)
            if PATTERN.fullmatch(text):
                c = coverage(keywords, text)
                if best is None or c > best[0]:
                    best = (c, text)
                if c == len(keywords):
                    break
    if best is None:
        return None
    return {"text": childify(best[1]), "original": best[1], "used_words": best[0],
            "tries": n, "seconds": round(time.time() - t, 1)}
