FROM python:3.12-slim-trixie
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
RUN apt-get update \
    && apt-get install -y --no-install-recommends clamav clamav-freshclam poppler-utils tesseract-ocr tesseract-ocr-eng fonts-dejavu-core ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY document_smoke.py document_review_fixture.py review-fixtures.json main.py ./
# The workflow platform supplies runtime sockets; the scanner itself needs no root access.
RUN groupadd --gid 10001 worker && useradd --uid 10001 --gid 10001 --create-home worker
USER worker
CMD ["python", "main.py"]
