import { ApifyClient } from 'apify-client';
import dotenv from 'dotenv';

dotenv.config();

const client = new ApifyClient({
    token: process.env.APIFY_TOKEN || process.env.APIFY_API_TOKEN,
});

/**
 * Scrape tweets from Twitter/X using apidojo/tweet-scraper
 * @param {Object} options - Scraping options
 * @param {string[]} options.searchTerms - Keywords to search
 * @param {string[]} options.handles - Twitter handles to scrape
 * @param {number} options.maxItems - Maximum tweets to fetch
 * @param {string} options.sort - "Top" or "Latest"
 * @param {string} options.language - ISO 639-1 code (e.g., "en")
 * @param {boolean} options.verifiedOnly - Only verified users
 * @param {number} options.minRetweets - Minimum retweet count
 * @param {number} options.minLikes - Minimum like count
 * @param {string} options.startDate - Start date (YYYY-MM-DD)
 * @param {string} options.endDate - End date (YYYY-MM-DD)
 */
export async function scrapeTweets(options = {}) {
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
    } = options;

    console.log(`[Twitter] Starting scrape...`);
    console.log(`[Twitter] Search terms: ${searchTerms.join(', ') || 'none'}`);
    console.log(`[Twitter] Handles: ${handles.join(', ') || 'none'}`);
    console.log(`[Twitter] Max items: ${maxItems}`);

    // Build input for Apify actor
    const input = {
        maxItems: maxItems,
        sort: sort,
        tweetLanguage: language,
    };

    // Add search terms if provided
    if (searchTerms.length > 0) {
        input.searchTerms = searchTerms;
    }

    // Add handles if provided
    if (handles.length > 0) {
        input.twitterHandles = handles.map(h => h.replace('@', '')); // Remove @ if present
    }

    // Add filters
    if (verifiedOnly) {
        input.onlyVerifiedUsers = true;
    }

    if (minRetweets > 0) {
        input.minimumRetweets = minRetweets;
    }

    if (minLikes > 0) {
        input.minimumFavorites = minLikes;
    }

    // Add date range
    if (startDate) {
        input.start = startDate;
    }

    if (endDate) {
        input.end = endDate;
    }

    // Include search terms in output for tracking
    input.includeSearchTerms = true;

    try {
        const run = await client.actor('apidojo/tweet-scraper').call(input);
        const { items } = await client.dataset(run.defaultDatasetId).listItems();

        console.log(`[Twitter] Raw response: ${items.length} tweets`);

        return items.map(tweet => ({
            id: tweet.id || 'N/A',
            text: tweet.fullText || tweet.text || 'N/A',
            author: tweet.author?.userName ? `@${tweet.author.userName}` : 'N/A',
            authorName: tweet.author?.name || 'N/A',
            authorFollowers: tweet.author?.followers || 0,
            verified: tweet.author?.isBlueVerified || tweet.author?.verified || false,
            retweetCount: tweet.retweetCount || 0,
            likeCount: tweet.likeCount || 0,
            replyCount: tweet.replyCount || 0,
            quoteCount: tweet.quoteCount || 0,
            createdAt: tweet.createdAt || 'N/A',
            url: tweet.url || (tweet.author?.userName && tweet.id
                ? `https://twitter.com/${tweet.author.userName}/status/${tweet.id}`
                : '#'),
            hasMedia: !!(tweet.media?.length > 0 || tweet.extendedEntities?.media?.length > 0),
            searchTerm: tweet.searchTerm || searchTerms.join(', ') || handles.join(', '),
            source: 'Twitter',
            scrapedAt: new Date().toISOString(),
        }));
    } catch (error) {
        console.error(`[Twitter] Error:`, error.message);
        throw error;
    }
}

/**
 * Quick search by keyword
 */
export async function searchTwitter(keyword, maxItems = 100) {
    return scrapeTweets({
        searchTerms: [keyword],
        maxItems,
        sort: 'Latest',
    });
}

/**
 * Scrape user timeline
 */
export async function scrapeUserTimeline(handle, maxItems = 100) {
    return scrapeTweets({
        handles: [handle],
        maxItems,
    });
}
