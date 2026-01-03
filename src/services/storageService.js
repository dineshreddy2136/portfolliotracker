import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const JOBS_FILE_PATH = path.join(__dirname, '../../data/jobs.xlsx');

/**
 * Ensure data directory exists
 */
function ensureDataDir() {
    const dir = path.dirname(JOBS_FILE_PATH);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
}

/**
 * Initialize Excel file with headers if it doesn't exist
 */
async function initializeWorkbook() {
    ensureDataDir();

    const workbook = new ExcelJS.Workbook();

    if (fs.existsSync(JOBS_FILE_PATH)) {
        await workbook.xlsx.readFile(JOBS_FILE_PATH);
    } else {
        const sheet = workbook.addWorksheet('Jobs');

        // Set up headers with styling
        sheet.columns = [
            { header: 'Date Found', key: 'dateFound', width: 20 },
            { header: 'Posted At', key: 'postedAt', width: 18 },
            { header: 'Job Title', key: 'title', width: 40 },
            { header: 'Company', key: 'company', width: 25 },
            { header: 'Location', key: 'location', width: 20 },
            { header: 'Salary', key: 'salary', width: 20 },
            { header: 'Source', key: 'source', width: 12 },
            { header: 'URL', key: 'url', width: 50 },
            { header: 'Keyword', key: 'keyword', width: 20 },
        ];

        // Style header row
        sheet.getRow(1).font = { bold: true };
        sheet.getRow(1).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF667eea' },
        };
        sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };

        await workbook.xlsx.writeFile(JOBS_FILE_PATH);
    }

    return workbook;
}

/**
 * Append new jobs to the Excel file
 */
export async function saveJobsToExcel(jobs, keyword) {
    if (!jobs || jobs.length === 0) {
        console.log('[Storage] No jobs to save');
        return 0;
    }

    const workbook = await initializeWorkbook();
    const sheet = workbook.getWorksheet('Jobs') || workbook.worksheets[0];

    for (const job of jobs) {
        sheet.addRow({
            dateFound: new Date().toLocaleString(),
            postedAt: job.postedAt || 'N/A',
            title: job.title,
            company: job.company,
            location: job.location,
            salary: job.salary,
            source: job.source,
            url: job.url,
            keyword: keyword,
        });
    }

    await workbook.xlsx.writeFile(JOBS_FILE_PATH);
    console.log(`[Storage] Saved ${jobs.length} jobs to Excel`);
    return jobs.length;
}

/**
 * Get all jobs from Excel file
 */
export async function getAllJobs() {
    ensureDataDir();

    if (!fs.existsSync(JOBS_FILE_PATH)) {
        return [];
    }

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(JOBS_FILE_PATH);
    const sheet = workbook.getWorksheet('Jobs') || workbook.worksheets[0];

    const jobs = [];
    sheet.eachRow((row, rowNumber) => {
        if (rowNumber > 1) { // Skip header
            jobs.push({
                dateFound: row.getCell(1).value,
                postedAt: row.getCell(2).value,
                title: row.getCell(3).value,
                company: row.getCell(4).value,
                location: row.getCell(5).value,
                salary: row.getCell(6).value,
                source: row.getCell(7).value,
                url: row.getCell(8).value,
                keyword: row.getCell(9).value,
            });
        }
    });

    return jobs.reverse(); // Most recent first
}

/**
 * Get job statistics
 */
export async function getJobStats() {
    const jobs = await getAllJobs();

    const sourceCount = {};
    const keywordCount = {};

    for (const job of jobs) {
        sourceCount[job.source] = (sourceCount[job.source] || 0) + 1;
        keywordCount[job.keyword] = (keywordCount[job.keyword] || 0) + 1;
    }

    return {
        totalJobs: jobs.length,
        bySource: sourceCount,
        byKeyword: keywordCount,
    };
}

/**
 * Export jobs to CSV
 */
export async function exportToCSV() {
    const workbook = await initializeWorkbook();
    const csvPath = JOBS_FILE_PATH.replace('.xlsx', '.csv');

    await workbook.csv.writeFile(csvPath);
    console.log(`[Storage] Exported to CSV: ${csvPath}`);
    return csvPath;
}
