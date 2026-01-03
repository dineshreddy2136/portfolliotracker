# Job Scraper

Personal job scraping web app with Apify integration.

## Features

- 🔍 Search for jobs by keyword across LinkedIn & Indeed
- 📅 Schedule automated scraping (every 6h, 12h, daily, weekly)
- 🚫 Automatic deduplication - won't fetch same jobs twice
- 📧 Email alerts for new job postings
- 📊 Export to Excel/CSV

## Setup

### 1. Install dependencies

```bash
# Backend
npm install

# Frontend
cd client && npm install
```

### 2. Configure environment

```bash
# Copy and edit the .env file
cp .env.example .env
```

Add your credentials:
- **APIFY_TOKEN**: Get from [Apify Console](https://console.apify.com/account/integrations)
- **SMTP credentials**: For email alerts (Gmail App Password, SendGrid, etc.)

### 3. Run the app

```bash
# Terminal 1: Start backend
npm run dev

# Terminal 2: Start frontend
cd client && npm run dev
```

Visit http://localhost:5173

## Usage

1. Enter a job keyword (e.g., "Software Engineer")
2. Select platforms (LinkedIn, Indeed, or both)
3. Click "Search Now" for immediate results
4. Or set a schedule for automated scraping

## Data Storage

- Jobs are saved to `data/jobs.xlsx`
- Deduplication hashes stored in `data/seen_jobs.json`
- Schedule config in `data/schedule.json`
