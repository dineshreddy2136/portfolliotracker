import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '../../data');

// File paths per platform
const PLATFORM_FILES = {
    linkedin: path.join(DATA_DIR, 'linkedin_jobs.xlsx'),
    twitter: path.join(DATA_DIR, 'twitter_tweets.xlsx'),
};

// Column definitions per platform
const PLATFORM_COLUMNS = {
    linkedin: [
        { header: 'Date Found', key: 'dateFound', width: 20 },
        { header: 'Posted At', key: 'postedAt', width: 18 },
        { header: 'Job Title', key: 'title', width: 40 },
        { header: 'Company', key: 'company', width: 25 },
        { header: 'Location', key: 'location', width: 20 },
        { header: 'Salary', key: 'salary', width: 20 },
        { header: 'URL', key: 'url', width: 50 },
        { header: 'Keyword', key: 'keyword', width: 20 },
    ],
    twitter: [
        { header: 'Date Found', key: 'dateFound', width: 20 },
        { header: 'Created At', key: 'createdAt', width: 20 },
        { header: 'Author', key: 'author', width: 18 },
        { header: 'Author Name', key: 'authorName', width: 20 },
        { header: 'Verified', key: 'verified', width: 10 },
        { header: 'Tweet', key: 'text', width: 60 },
        { header: 'Retweets', key: 'retweetCount', width: 12 },
        { header: 'Likes', key: 'likeCount', width: 12 },
        { header: 'Replies', key: 'replyCount', width: 12 },
        { header: 'URL', key: 'url', width: 50 },
        { header: 'Search Term', key: 'searchTerm', width: 20 },
    ],
};

/**
 * Ensure data directory exists
 */
function ensureDataDir() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
}

/**
 * Initialize Excel workbook for a platform
 */
async function initializeWorkbook(platform) {
    ensureDataDir();

    const filePath = PLATFORM_FILES[platform];
    const columns = PLATFORM_COLUMNS[platform];

    if (!filePath || !columns) {
        throw new Error(`Unknown platform: ${platform}`);
    }

    const workbook = new ExcelJS.Workbook();

    if (fs.existsSync(filePath)) {
        await workbook.xlsx.readFile(filePath);
    } else {
        const sheetName = platform === 'linkedin' ? 'Jobs' : 'Tweets';
        const sheet = workbook.addWorksheet(sheetName);

        sheet.columns = columns;

        // Style header row
        sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
        sheet.getRow(1).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: platform === 'linkedin' ? 'FF0077B5' : 'FF1DA1F2' },
        };

        await workbook.xlsx.writeFile(filePath);
    }

    return workbook;
}

/**
 * Save LinkedIn jobs to Excel
 */
export async function saveLinkedInJobs(jobs, keyword) {
    if (!jobs || jobs.length === 0) {
        console.log('[Storage] No LinkedIn jobs to save');
        return 0;
    }

    const workbook = await initializeWorkbook('linkedin');
    const sheet = workbook.getWorksheet('Jobs') || workbook.worksheets[0];

    for (const job of jobs) {
        sheet.addRow({
            dateFound: new Date().toLocaleString(),
            postedAt: job.postedAt || 'N/A',
            title: job.title,
            company: job.company,
            location: job.location,
            salary: job.salary,
            url: job.url,
            keyword: keyword,
        });
    }

    await workbook.xlsx.writeFile(PLATFORM_FILES.linkedin);
    console.log(`[Storage] Saved ${jobs.length} LinkedIn jobs`);
    return jobs.length;
}

/**
 * Save Twitter tweets to Excel
 */
export async function saveTwitterTweets(tweets, searchTerm) {
    if (!tweets || tweets.length === 0) {
        console.log('[Storage] No Twitter tweets to save');
        return 0;
    }

    const workbook = await initializeWorkbook('twitter');
    const sheet = workbook.getWorksheet('Tweets') || workbook.worksheets[0];

    for (const tweet of tweets) {
        sheet.addRow({
            dateFound: new Date().toLocaleString(),
            createdAt: tweet.createdAt,
            author: tweet.author,
            authorName: tweet.authorName,
            verified: tweet.verified ? 'Yes' : 'No',
            text: tweet.text?.substring(0, 280) || '',
            retweetCount: tweet.retweetCount,
            likeCount: tweet.likeCount,
            replyCount: tweet.replyCount,
            url: tweet.url,
            searchTerm: searchTerm || tweet.searchTerm,
        });
    }

    await workbook.xlsx.writeFile(PLATFORM_FILES.twitter);
    console.log(`[Storage] Saved ${tweets.length} Twitter tweets`);
    return tweets.length;
}

/**
 * Get all data from a platform
 */
export async function getPlatformData(platform) {
    ensureDataDir();

    const filePath = PLATFORM_FILES[platform];
    if (!filePath || !fs.existsSync(filePath)) {
        return [];
    }

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filePath);
    const sheet = workbook.worksheets[0];

    const data = [];
    const headers = [];

    sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) {
            row.eachCell((cell) => headers.push(cell.value));
        } else {
            const item = { platform };
            row.eachCell((cell, colNumber) => {
                const key = headers[colNumber - 1];
                if (key) {
                    item[key.toLowerCase().replace(/\s+/g, '')] = cell.value;
                }
            });
            data.push(item);
        }
    });

    return data.reverse();
}

/**
 * Get LinkedIn jobs
 */
export async function getLinkedInJobs() {
    return getPlatformData('linkedin');
}

/**
 * Get Twitter tweets
 */
export async function getTwitterTweets() {
    return getPlatformData('twitter');
}

/**
 * Get all data from all platforms
 */
export async function getAllData() {
    const linkedin = await getLinkedInJobs();
    const twitter = await getTwitterTweets();

    return {
        linkedin,
        twitter,
        total: linkedin.length + twitter.length,
    };
}

/**
 * Get stats for all platforms
 */
export async function getStats() {
    const linkedin = await getLinkedInJobs();
    const twitter = await getTwitterTweets();

    return {
        linkedin: {
            count: linkedin.length,
            byKeyword: groupBy(linkedin, 'keyword'),
        },
        twitter: {
            count: twitter.length,
            bySearchTerm: groupBy(twitter, 'searchterm'),
        },
        total: linkedin.length + twitter.length,
    };
}

/**
 * Helper: Group array by key
 */
function groupBy(arr, key) {
    return arr.reduce((acc, item) => {
        const val = item[key] || 'Unknown';
        acc[val] = (acc[val] || 0) + 1;
        return acc;
    }, {});
}

/**
 * Export platform data to CSV
 */
export async function exportToCSV(platform) {
    const filePath = PLATFORM_FILES[platform];
    if (!filePath || !fs.existsSync(filePath)) {
        throw new Error(`No data for platform: ${platform}`);
    }

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filePath);

    const csvPath = filePath.replace('.xlsx', '.csv');
    await workbook.csv.writeFile(csvPath);

    console.log(`[Storage] Exported ${platform} to CSV: ${csvPath}`);
    return csvPath;
}

// Legacy compatibility - keep old function working
export async function saveJobsToExcel(jobs, keyword) {
    return saveLinkedInJobs(jobs, keyword);
}

export async function getAllJobs() {
    return getLinkedInJobs();
}

export async function getJobStats() {
    const stats = await getStats();
    return {
        totalJobs: stats.linkedin.count,
        bySource: { LinkedIn: stats.linkedin.count },
        byKeyword: stats.linkedin.byKeyword,
    };
}
