import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEEN_JOBS_PATH = path.join(__dirname, '../../data/seen_jobs.json');

/**
 * Load seen job hashes from file
 */
function loadSeenJobs() {
    try {
        if (fs.existsSync(SEEN_JOBS_PATH)) {
            const data = fs.readFileSync(SEEN_JOBS_PATH, 'utf-8');
            return new Set(JSON.parse(data));
        }
    } catch (error) {
        console.error('[Dedup] Error loading seen jobs:', error.message);
    }
    return new Set();
}

/**
 * Save seen job hashes to file
 */
function saveSeenJobs(seenJobs) {
    try {
        const dir = path.dirname(SEEN_JOBS_PATH);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(SEEN_JOBS_PATH, JSON.stringify([...seenJobs], null, 2));
    } catch (error) {
        console.error('[Dedup] Error saving seen jobs:', error.message);
    }
}

/**
 * Generate a unique hash for a job posting
 */
function generateJobHash(job) {
    const uniqueString = `${job.title}-${job.company}-${job.url}`.toLowerCase();
    return crypto.createHash('md5').update(uniqueString).digest('hex');
}

/**
 * Filter out duplicate jobs based on hash
 */
export function deduplicateJobs(jobs) {
    const seenJobs = loadSeenJobs();
    const newJobs = [];

    for (const job of jobs) {
        const hash = generateJobHash(job);
        if (!seenJobs.has(hash)) {
            seenJobs.add(hash);
            job.hash = hash;
            newJobs.push(job);
        }
    }

    saveSeenJobs(seenJobs);

    console.log(`[Dedup] ${jobs.length} total jobs, ${newJobs.length} new jobs after deduplication`);
    return newJobs;
}

/**
 * Get count of seen jobs
 */
export function getSeenJobsCount() {
    const seenJobs = loadSeenJobs();
    return seenJobs.size;
}

/**
 * Clear all seen jobs (reset deduplication)
 */
export function clearSeenJobs() {
    saveSeenJobs(new Set());
    console.log('[Dedup] Cleared all seen jobs');
}
