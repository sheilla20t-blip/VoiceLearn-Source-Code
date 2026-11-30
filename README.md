# VoiceLearn

An educational application for students and teachers.

## Requirements
- Python 3.14
- Node.js and npm

## Backend setup
Run from the project root:

    py -3.14 -m venv .venv
    .\.venv\Scripts\Activate.ps1
    python -m pip install -r requirements.txt
    Copy-Item .env.example .env

Edit .env with your own credentials. Never upload .env.

Start the backend:

    python -m uvicorn backend.app:app --reload --port 8000

## Frontend setup
Open a second terminal:

    cd frontend
    npm install
    npm run dev

Open the local address displayed by Vite.

## Important
The database and recordings are stored locally and are not included in this repository.
Scanning the QR code opens or downloads the source code. It does not automatically run the application.
