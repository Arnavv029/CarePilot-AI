# Stage 1: Build Vite React frontend
FROM node:22-alpine AS frontend-builder
WORKDIR /app/client
COPY client/package.json client/package-lock.json* ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Stage 2: Production Django + ML Models runtime
FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DEBUG=False \
    PORT=8000

WORKDIR /app/backend

# Install system dependencies needed by psycopg2 / scientific Python packages
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt ./
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Copy Django project including bundled ML models in backend/navigator/ml_artifacts/
COPY backend/ ./
# Copy built frontend SPA into backend/frontend_build/
COPY --from=frontend-builder /app/client/dist ./frontend_build

RUN python manage.py collectstatic --no-input

EXPOSE 8000

CMD ["sh", "-c", "python manage.py migrate --no-input && python manage.py seed_healthcare_data && python manage.py seed_schemes && python manage.py seed_insurance && gunicorn config.wsgi:application --bind 0.0.0.0:${PORT} --workers 2 --timeout 120"]
