import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import { scrapeJobs } from './src/services/apifyService.js';
import { scrapeTweets } from './src/services/twitterService.js';
import { deduplicateJobs, getSeenJobsCount, clearSeenJobs } from './src/services/deduplicationService.js';
import { sendJobAlert, testEmailConfig } from './src/services/emailService.js';
import {
    saveLinkedInJobs,
    saveTwitterTweets,
    getLinkedInJobs,
    getTwitterTweets,
    getAllData,
    getStats,
    exportToCSV
} from './src/services/storageService.js';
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

// ============ LINKEDIN ROUTES ============

// Scrape LinkedIn jobs
app.post('/api/scrape/linkedin', async (req, res) => {
    try {
        const {
            keyword,
            location = 'United States',
            postedWithin = null
        } = req.body;

        if (!keyword) {
            return res.status(400).json({ error: 'Keyword is required' });
        }

        console.log(`[API] LinkedIn search: "${keyword}" in "${location}"`);

        const jobs = await scrapeJobs(keyword, ['linkedin'], location, 150, postedWithin);
        const newJobs = deduplicateJobs(jobs);

        if (newJobs.length > 0) {
            await saveLinkedInJobs(newJobs, keyword);
            await sendJobAlert(newJobs, keyword);
        }

        res.json({
            success: true,
            platform: 'linkedin',
            totalFound: jobs.length,
            newItems: newJobs.length,
            duplicatesFiltered: jobs.length - newJobs.length,
            data: newJobs,
        });
    } catch (error) {
        console.error('[API] LinkedIn error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Get LinkedIn jobs
app.get('/api/data/linkedin', async (req, res) => {
    try {
        const jobs = await getLinkedInJobs();
        res.json({ success: true, platform: 'linkedin', data: jobs, count: jobs.length });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============ TWITTER ROUTES ============

// Scrape Twitter/X
app.post('/api/scrape/twitter', async (req, res) => {
    try {
        const {
            searchTerms = [],
            handles = [],
            maxItems = 100,
            sort = 'Latest',
            language = 'en',
            verifiedOnly = false,
            minRetweets = 0,
            minLikes = 0,
            startDate = null,
            endDate = null,
        } = req.body;

        if (searchTerms.length === 0 && handles.length === 0) {
            return res.status(400).json({ error: 'Search terms or handles required' });
        }

        console.log(`[API] Twitter search: terms=${searchTerms.join(',')} handles=${handles.join(',')}`);

        const tweets = await scrapeTweets({
            searchTerms,
            handles,
            maxItems,
            sort,
            language,
            verifiedOnly,
            minRetweets,
            minLikes,
            startDate,
            endDate,
        });

        const searchTerm = searchTerms.join(', ') || handles.join(', ');

        if (tweets.length > 0) {
            await saveTwitterTweets(tweets, searchTerm);
        }

        res.json({
            success: true,
            platform: 'twitter',
            totalFound: tweets.length,
            newItems: tweets.length,
            data: tweets,
        });
    } catch (error) {
        console.error('[API] Twitter error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Get Twitter tweets
app.get('/api/data/twitter', async (req, res) => {
    try {
        const tweets = await getTwitterTweets();
        res.json({ success: true, platform: 'twitter', data: tweets, count: tweets.length });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============ UNIFIED ROUTES ============

// Get all data from all platforms
app.get('/api/data', async (req, res) => {
    try {
        const data = await getAllData();
        res.json({ success: true, ...data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get unified stats
app.get('/api/stats', async (req, res) => {
    try {
        const stats = await getStats();
        stats.seenJobsCount = getSeenJobsCount();
        res.json({ success: true, stats });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Export platform to CSV
app.get('/api/export/:platform', async (req, res) => {
    try {
        const { platform } = req.params;
        const csvPath = await exportToCSV(platform);
        res.json({ success: true, platform, path: csvPath });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Clear tracking
app.post('/api/reset-tracking', (req, res) => {
    clearSeenJobs();
    res.json({ success: true, message: 'Tracking reset' });
});

// ============ LEGACY ROUTES (backwards compatibility) ============

app.post('/api/search', async (req, res) => {
    const { keyword, platforms = ['linkedin'], location = 'United States', postedWithin = null } = req.body;

    if (!keyword) {
        return res.status(400).json({ error: 'Keyword is required' });
    }

    try {
        const jobs = await scrapeJobs(keyword, platforms, location, 150, postedWithin);
        const newJobs = deduplicateJobs(jobs);

        if (newJobs.length > 0) {
            await saveLinkedInJobs(newJobs, keyword);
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
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/jobs', async (req, res) => {
    try {
        const jobs = await getLinkedInJobs();
        res.json({ success: true, jobs, count: jobs.length });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============ SCHEDULE ROUTES ============

app.get('/api/schedule', (req, res) => {
    const schedule = loadSchedule();
    const presets = getSchedulePresets();
    res.json({ success: true, schedule, presets });
});

app.post('/api/schedule', (req, res) => {
    try {
        const { keyword, platforms, location, frequency } = req.body;
        if (!keyword || !frequency) {
            return res.status(400).json({ error: 'Keyword and frequency required' });
        }
        const schedule = setSchedule({ keyword, platforms, location, frequency });
        res.json({ success: true, schedule });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/schedule/stop', (req, res) => {
    stopSchedule();
    res.json({ success: true, message: 'Schedule stopped' });
});

app.post('/api/schedule/resume', (req, res) => {
    const schedule = resumeSchedule();
    if (schedule) {
        res.json({ success: true, schedule });
    } else {
        res.status(404).json({ error: 'No saved schedule' });
    }
});

// ============ EMAIL ROUTES ============

app.post('/api/email/test', async (req, res) => {
    const isValid = await testEmailConfig();
    res.json({ success: isValid, message: isValid ? 'Email OK' : 'Email failed' });
});

// ============ CATCH-ALL ============

app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'client/dist/index.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`\n🚀 Multi-Platform Scraper running on http://localhost:${PORT}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    const savedSchedule = loadSchedule();
    if (savedSchedule?.isActive) {
        console.log('📅 Resuming saved schedule...');
        resumeSchedule();
    }

    console.log('\nPlatforms:');
    console.log('  💼 LinkedIn Jobs  - POST /api/scrape/linkedin');
    console.log('  𝕏  Twitter/X     - POST /api/scrape/twitter');
    console.log('\nData:');
    console.log('  GET /api/data           - All platforms');
    console.log('  GET /api/data/linkedin  - LinkedIn only');
    console.log('  GET /api/data/twitter   - Twitter only');
    console.log('  GET /api/stats          - Statistics');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
});
