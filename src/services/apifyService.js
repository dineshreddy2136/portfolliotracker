import { ApifyClient } from 'apify-client';
import dotenv from 'dotenv';

dotenv.config();

const client = new ApifyClient({
  token: process.env.APIFY_TOKEN || process.env.APIFY_API_TOKEN,
});

/**
 * Convert time filter to LinkedIn's format (r + seconds)
 * @param {number} value - The numeric value
 * @param {string} unit - 'hours' or 'days'
 * @returns {string} - Format: r{seconds}
 */
function convertTimeFilter(value, unit) {
  if (!value || value <= 0) {
    return 'r86400'; // Default: 24 hours
  }

  let seconds;
  switch (unit) {
    case 'hours':
      seconds = value * 3600;
      break;
    case 'days':
      seconds = value * 86400;
      break;
    default:
      seconds = 86400; // Default 24 hours
  }

  return `r${seconds}`;
}

/**
 * Scrape jobs from LinkedIn using cheap_scraper/linkedin-job-scraper
 * Pay-per-result actor with up to 1000 jobs per search
 */
export async function scrapeLinkedIn(keyword, location = 'United States', maxItems = 150, postedWithin = null) {
  console.log(`[Apify] Starting LinkedIn scrape for: "${keyword}" in "${location}"`);

  // Minimum 150 items required by pay-per-result billing
  const itemCount = Math.max(maxItems, 150);

  // Convert time filter
  let publishedAt = 'r86400'; // Default 24 hours
  if (postedWithin && postedWithin.value && postedWithin.unit) {
    publishedAt = convertTimeFilter(postedWithin.value, postedWithin.unit);
    console.log(`[Apify] Time filter: Last ${postedWithin.value} ${postedWithin.unit} (${publishedAt})`);
  }

  const run = await client.actor('cheap_scraper/linkedin-job-scraper').call({
    keyword: [keyword],
    location: location,
    publishedAt: publishedAt,
    maxItems: itemCount,
    saveOnlyUniqueItems: true,
  });

  const { items } = await client.dataset(run.defaultDatasetId).listItems();

  console.log(`[Apify] Raw response: ${items.length} items`);

  return items.map(job => ({
    title: job.jobTitle || 'N/A',
    company: job.companyName || 'N/A',
    location: job.location || 'N/A',
    salary: job.salaryInfo?.join(' - ') || job.salary || 'Not specified',
    url: job.jobUrl || job.applyUrl || '#',
    description: (job.jobDescription || '').substring(0, 500),
    postedAt: job.postedTime || job.publishedAt || 'N/A',
    contractType: job.contractType || '',
    experienceLevel: job.experienceLevel || '',
    source: 'LinkedIn',
    scrapedAt: new Date().toISOString(),
  }));
}

/**
 * Scrape jobs from Indeed (placeholder - update when you find an Indeed actor)
 */
export async function scrapeIndeed(keyword, location = 'United States', maxItems = 25, postedWithin = null) {
  console.log(`[Apify] Indeed scraper not configured - using LinkedIn only`);
  return [];
}

/**
 * Scrape jobs from specified platforms
 */
export async function scrapeJobs(keyword, platforms = ['linkedin'], location = 'United States', maxItems = 150, postedWithin = null) {
  const allJobs = [];

  for (const platform of platforms) {
    try {
      let jobs = [];
      if (platform.toLowerCase() === 'linkedin') {
        jobs = await scrapeLinkedIn(keyword, location, maxItems, postedWithin);
      } else if (platform.toLowerCase() === 'indeed') {
        jobs = await scrapeIndeed(keyword, location, maxItems, postedWithin);
      }
      console.log(`[Apify] Found ${jobs.length} jobs from ${platform}`);
      allJobs.push(...jobs);
    } catch (error) {
      console.error(`[Apify] Error scraping ${platform}:`, error.message);
    }
  }

  return allJobs;
}
