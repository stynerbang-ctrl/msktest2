#!/bin/bash
# Google Cloud Shell에서 실행: bash deploy.sh
set -euo pipefail
cd "$(dirname "$0")"
PROJECT=$(gcloud config get-value project 2>/dev/null)
if [ -z "$PROJECT" ] || [ "$PROJECT" = "(unset)" ]; then
  echo "프로젝트를 먼저 선택하세요: gcloud config set project 프로젝트ID"; exit 1
fi
echo "프로젝트: $PROJECT"
# 분류 서버와 같은 API 키를 사용
if [ ! -s .api_key ]; then
  if [ -s ../dog-classifier/.api_key ]; then
    (umask 077; cp ../dog-classifier/.api_key .api_key); echo "분류 서버와 같은 API 키를 씁니다."
  else
    (umask 077; openssl rand -hex 24 > .api_key); echo "새 API 키를 만들었습니다."
  fi
fi
echo "모델 주소 확인 중..."
python3 download_models.py --check
gcloud run deploy diary-writer --source . --region asia-northeast3 \
  --cpu 8 --memory 16Gi --concurrency 4 --min-instances 0 --max-instances 1 \
  --timeout 600 --allow-unauthenticated --quiet \
  --set-env-vars "API_KEY=$(cat .api_key)"
echo "완료! 키를 보려면: cat $(pwd)/.api_key"
