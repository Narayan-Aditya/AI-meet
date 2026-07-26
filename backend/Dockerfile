# docker-compose.yml has always referenced this file, but it did not exist, so
# `docker compose build` failed immediately.
FROM python:3.11-slim

# ffmpeg is required by faster-whisper for audio decoding; libgomp1 by the
# CTranslate2 runtime underneath it.
RUN apt-get update && apt-get install -y --no-install-recommends \
        ffmpeg \
        libgomp1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copied first so the dependency layer is cached across source changes.
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY ai/ ./ai/
COPY audio/ ./audio/
COPY backend/ ./backend/
COPY database/ ./database/
COPY exports/ ./exports/
COPY shared/ ./shared/
COPY storage/ ./storage/
COPY websocket/ ./websocket/

# Imports are rooted at the repo (from database.database import ...), so the
# working directory has to be on the path.
ENV PYTHONPATH=/app
ENV PYTHONUNBUFFERED=1

EXPOSE 8000

CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
