import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import { scrapeJobs } from './src/services/apifyService.js';
import { deduplicateJobs, getSeenJobsCount, clearSeenJobs } from './src/services/deduplicationService.js';
import { sendJobAlert, testEmailConfig } from './src/services/emailService.js';
import { saveJobsToExcel, getAllJobs, getJobStats, exportToCSV } from './src/services/storageService.js';
import {
    setSchedule,
    stopSchedule,
    loadSchedule,
    resumeSchedule,
    runNow,
    getSchedulePresets
} from './src/services/schedulerService.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'client/dist')));

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ============ SEARCH ROUTES ============

// Trigger a manual job search
app.post('/api/search', async (req, res) => {
    try {
        const {
            keyword,
            platforms = ['linkedin'],
            location = 'United States',
            postedWithin = null  // { value: number, unit: 'hours' | 'days' }
        } = req.body;

        if (!keyword) {
            return res.status(400).json({ error: 'Keyword is required' });
        }

        console.log(`[API] Manual search: "${keyword}" on ${platforms.join(', ')}`);
        if (postedWithin) {
            console.log(`[API] Time filter: Last ${postedWithin.value} ${postedWithin.unit}`);
        }

        // Scrape jobs
        const jobs = await scrapeJobs(keyword, platforms, location, 150, postedWithin);

        // Deduplicate
        const newJobs = deduplicateJobs(jobs);

        if (newJobs.length > 0) {
            // Save to Excel
            await saveJobsToExcel(newJobs, keyword);

            // Send email alert
            await sendJobAlert(newJobs, keyword);
        }

        res.json({
            success: true,
            totalFound: jobs.length,
            newJobs: newJobs.length,
            duplicatesFiltered: jobs.length - newJobs.length,
            jobs: newJobs,
        });
    } catch (error) {
        console.error('[API] Search error:', error);
        res.status(500).json({ error: error.message });
    }
});

// ============ JOBS ROUTES ============

// Get all saved jobs
app.get('/api/jobs', async (req, res) => {
    try {
        const jobs = await getAllJobs();
        res.json({ success: true, jobs, count: jobs.length });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get job statistics
app.get('/api/stats', async (req, res) => {
    try {
        const stats = await getJobStats();
        stats.seenJobsCount = getSeenJobsCount();
        res.json({ success: true, stats });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Clear deduplication cache
app.post('/api/jobs/reset-tracking', (req, res) => {
    clearSeenJobs();
    res.json({ success: true, message: 'Job tracking reset. Next search will fetch all jobs as new.' });
});

// Export to CSV
app.get('/api/jobs/export', async (req, res) => {
    try {
        const csvPath = await exportToCSV();
        res.json({ success: true, path: csvPath });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============ SCHEDULE ROUTES ============

// Get current schedule
app.get('/api/schedule', (req, res) => {
    const schedule = loadSchedule();
    const presets = getSchedulePresets();
    res.json({ success: true, schedule, presets });
});

// Set new schedule
app.post('/api/schedule', (req, res) => {
    try {
        const { keyword, platforms, location, frequency } = req.body;

        if (!keyword || !frequency) {
            return res.status(400).json({ error: 'Keyword and frequency are required' });
        }

        const schedule = setSchedule({ keyword, platforms, location, frequency });
        res.json({ success: true, schedule });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Stop schedule
app.post('/api/schedule/stop', (req, res) => {
    stopSchedule();
    res.json({ success: true, message: 'Schedule stopped' });
});

// Resume schedule
app.post('/api/schedule/resume', (req, res) => {
    const schedule = resumeSchedule();
    if (schedule) {
        res.json({ success: true, schedule });
    } else {
        res.status(404).json({ error: 'No saved schedule to resume' });
    }
});

// ============ EMAIL ROUTES ============

// Test email configuration
app.post('/api/email/test', async (req, res) => {
    const isValid = await testEmailConfig();
    res.json({ success: isValid, message: isValid ? 'Email configured correctly' : 'Email configuration failed' });
});

// ============ CATCH-ALL ============

// Serve frontend for any other routes
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'client/dist/index.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`\n🚀 Job Scraper Server running on http://localhost:${PORT}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    // Resume schedule if one was saved
    const savedSchedule = loadSchedule();
    if (savedSchedule?.isActive) {
        console.log('📅 Resuming saved schedule...');
        resumeSchedule();
    }

    console.log('\nEndpoints:');
    console.log('  POST /api/search      - Search for jobs');
    console.log('  GET  /api/jobs        - Get all saved jobs');
    console.log('  GET  /api/stats       - Get statistics');
    console.log('  POST /api/schedule    - Set scrape schedule');
    console.log('  GET  /api/schedule    - Get current schedule');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
});
