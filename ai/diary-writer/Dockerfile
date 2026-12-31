FROM python:3.13-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends build-essential cmake git
COPY requirements.txt .
# 빌드한 컴퓨터와 실행할 컴퓨터가 달라도 돌아가도록 NATIVE를 끕니다
ENV CMAKE_ARGS="-DGGML_NATIVE=OFF -DGGML_AVX2=ON -DGGML_FMA=ON -DGGML_F16C=ON -DLLAVA_BUILD=OFF"
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt

FROM python:3.13-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 libstdc++6 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /install /usr/local
RUN python -c "import llama_cpp"
COPY download_models.py .
RUN python -u download_models.py
COPY diary.py main.py ./
COPY static ./static
ENV PORT=8080
CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port $PORT"]
