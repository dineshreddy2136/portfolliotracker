import cron from 'node-cron';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { scrapeJobs } from './apifyService.js';
import { deduplicateJobs } from './deduplicationService.js';
import { sendJobAlert } from './emailService.js';
import { saveJobsToExcel } from './storageService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEDULE_FILE = path.join(__dirname, '../../data/schedule.json');

let activeJob = null;

// Schedule presets
const SCHEDULE_PRESETS = {
    'every-6h': '0 */6 * * *',
    'every-12h': '0 */12 * * *',
    'daily': '0 9 * * *',
    'weekly': '0 9 * * 1',
};

/**
 * Ensure data directory exists
 */
function ensureDataDir() {
    const dir = path.dirname(SCHEDULE_FILE);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
}

/**
 * Load schedule configuration
 */
export function loadSchedule() {
    ensureDataDir();
    try {
        if (fs.existsSync(SCHEDULE_FILE)) {
            return JSON.parse(fs.readFileSync(SCHEDULE_FILE, 'utf-8'));
        }
    } catch (error) {
        console.error('[Scheduler] Error loading schedule:', error.message);
    }
    return null;
}

/**
 * Save schedule configuration
 */
function saveSchedule(config) {
    ensureDataDir();
    fs.writeFileSync(SCHEDULE_FILE, JSON.stringify(config, null, 2));
}

/**
 * Execute the scraping job
 */
async function executeJob(config) {
    console.log(`\n[Scheduler] ========== Running scheduled job ==========`);
    console.log(`[Scheduler] Keyword: ${config.keyword}`);
    console.log(`[Scheduler] Platforms: ${config.platforms.join(', ')}`);
    console.log(`[Scheduler] Time: ${new Date().toLocaleString()}`);

    try {
        // Scrape jobs
        const jobs = await scrapeJobs(config.keyword, config.platforms, config.location);

        // Deduplicate
        const newJobs = deduplicateJobs(jobs);

        if (newJobs.length > 0) {
            // Save to Excel
            await saveJobsToExcel(newJobs, config.keyword);

            // Send email alert
            await sendJobAlert(newJobs, config.keyword);
        }

        // Update last run time
        config.lastRun = new Date().toISOString();
        config.lastJobCount = newJobs.length;
        saveSchedule(config);

        console.log(`[Scheduler] Job completed. Found ${newJobs.length} new jobs.`);
        console.log(`[Scheduler] ===========================================\n`);

        return { success: true, newJobsCount: newJobs.length };
    } catch (error) {
        console.error('[Scheduler] Job failed:', error.message);
        return { success: false, error: error.message };
    }
}

/**
 * Set up a new schedule
 */
export function setSchedule(config) {
    // Stop existing job if any
    if (activeJob) {
        activeJob.stop();
        activeJob = null;
    }

    const cronExpression = SCHEDULE_PRESETS[config.frequency] || config.frequency;

    if (!cron.validate(cronExpression)) {
        throw new Error(`Invalid schedule frequency: ${config.frequency}`);
    }

    const scheduleConfig = {
        keyword: config.keyword,
        platforms: config.platforms || ['linkedin', 'indeed'],
        location: config.location || 'United States',
        frequency: config.frequency,
        cronExpression: cronExpression,
        createdAt: new Date().toISOString(),
        isActive: true,
    };

    // Create cron job
    activeJob = cron.schedule(cronExpression, () => executeJob(scheduleConfig));

    // Save configuration
    saveSchedule(scheduleConfig);

    console.log(`[Scheduler] Schedule set: ${config.frequency} (${cronExpression})`);
    console.log(`[Scheduler] Keyword: ${config.keyword}`);

    return scheduleConfig;
}

/**
 * Stop the current schedule
 */
export function stopSchedule() {
    if (activeJob) {
        activeJob.stop();
        activeJob = null;
    }

    const config = loadSchedule();
    if (config) {
        config.isActive = false;
        saveSchedule(config);
    }

    console.log('[Scheduler] Schedule stopped');
    return true;
}

/**
 * Resume a saved schedule
 */
export function resumeSchedule() {
    const config = loadSchedule();
    if (!config) {
        console.log('[Scheduler] No saved schedule to resume');
        return null;
    }

    return setSchedule(config);
}

/**
 * Run job immediately (manual trigger)
 */
export async function runNow(keyword, platforms, location) {
    const config = {
        keyword,
        platforms: platforms || ['linkedin', 'indeed'],
        location: location || 'United States',
    };

    return executeJob(config);
}

/**
 * Get available schedule presets
 */
export function getSchedulePresets() {
    return Object.keys(SCHEDULE_PRESETS);
}
