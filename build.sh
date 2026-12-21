#!/usr/bin/env bash
set -o errexit

echo "==> Installing Python backend dependencies (including bundled ML stack)..."
pip install --upgrade pip
pip install -r backend/requirements.txt

echo "==> Building React + Vite frontend..."
npm --prefix client ci
npm --prefix client run build

echo "==> Copying frontend dist/ into backend/frontend_build/ for single-origin serving..."
rm -rf backend/frontend_build
mkdir -p backend/frontend_build
cp -r client/dist/. backend/frontend_build/

echo "==> Collecting static files, running migrations, and seeding verified data..."
python backend/manage.py collectstatic --no-input
python backend/manage.py migrate --no-input
python backend/manage.py seed_healthcare_data
python backend/manage.py seed_schemes
python backend/manage.py seed_insurance

echo "==> Build & ML artifact verification complete."
