FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Dépendances système
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libmagic1 \
    poppler-utils \
    libpoppler-cpp-dev \
    tesseract-ocr \
    && rm -rf /var/lib/apt/lists/*

# Dépendances Python
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
# Note: spaCy (fr_core_news_sm) is OPTIONAL — the NLP normalizer in
# apps.procurement.tasks.nlp_normalizer falls back to simple tokenisation
# when the model is absent (ImportError/OSError caught at runtime).
# To enable NLP-assisted procurement import, run after build:
#   docker compose exec backend python manage.py download_spacy_model

# Code source
COPY . .

COPY entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh

EXPOSE 8000

ENTRYPOINT ["/app/entrypoint.sh"]
CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]
