#!/bin/bash
# Google Cloud Shell에서 실행: bash deploy.sh
set -euo pipefail
cd "$(dirname "$0")"
PROJECT=$(gcloud config get-value project 2>/dev/null)
if [ -z "$PROJECT" ] || [ "$PROJECT" = "(unset)" ]; then
  echo "프로젝트를 먼저 선택하세요: gcloud config set project 프로젝트ID"; exit 1
fi
echo "프로젝트: $PROJECT"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
# 키는 처음 한 번만 만들고 다시 배포할 때 재사용
[ -s .api_key ] || (umask 077; openssl rand -hex 24 > .api_key)
gcloud run deploy dog-classifier --source . --region asia-northeast3 \
  --cpu 2 --memory 2Gi --concurrency 4 --min-instances 0 --max-instances 2 \
  --timeout 60 --allow-unauthenticated --quiet \
  --set-env-vars "API_KEY=$(cat .api_key)"
echo "완료! 키를 보려면: cat $(pwd)/.api_key"
