import { useState, useEffect } from 'react';

function App() {
    // State
    const [platform, setPlatform] = useState('linkedin');
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState(null);
    const [results, setResults] = useState({ linkedin: [], twitter: [] });
    const [stats, setStats] = useState(null);
    const [resultFilter, setResultFilter] = useState('all');

    // LinkedIn form state
    const [linkedinKeyword, setLinkedinKeyword] = useState('');
    const [linkedinLocation, setLinkedinLocation] = useState('United States');
    const [linkedinTimeValue, setLinkedinTimeValue] = useState(24);
    const [linkedinTimeUnit, setLinkedinTimeUnit] = useState('hours');

    // Twitter form state
    const [twitterTerms, setTwitterTerms] = useState([]);
    const [twitterTermInput, setTwitterTermInput] = useState('');
    const [twitterHandles, setTwitterHandles] = useState([]);
    const [twitterHandleInput, setTwitterHandleInput] = useState('');
    const [twitterMaxItems, setTwitterMaxItems] = useState(100);
    const [twitterSort, setTwitterSort] = useState('Latest');
    const [twitterLanguage, setTwitterLanguage] = useState('en');
    const [twitterVerifiedOnly, setTwitterVerifiedOnly] = useState(false);
    const [twitterMinRetweets, setTwitterMinRetweets] = useState(0);
    const [twitterMinLikes, setTwitterMinLikes] = useState(0);

    // Load data on mount
    useEffect(() => {
        fetchData();
        fetchStats();
    }, []);

    const fetchData = async () => {
        try {
            const [linkedinRes, twitterRes] = await Promise.all([
                fetch('/api/data/linkedin'),
                fetch('/api/data/twitter')
            ]);
            const linkedin = await linkedinRes.json();
            const twitter = await twitterRes.json();
            setResults({
                linkedin: linkedin.data || [],
                twitter: twitter.data || []
            });
        } catch (err) {
            console.error('Fetch error:', err);
        }
    };

    const fetchStats = async () => {
        try {
            const res = await fetch('/api/stats');
            const data = await res.json();
            if (data.success) setStats(data.stats);
        } catch (err) {
            console.error('Stats error:', err);
        }
    };

    const showMessage = (text, type = 'info') => {
        setMessage({ text, type });
        setTimeout(() => setMessage(null), 4000);
    };

    // LinkedIn search
    const handleLinkedInSearch = async (e) => {
        e.preventDefault();
        if (!linkedinKeyword.trim()) {
            showMessage('Please enter a keyword', 'error');
            return;
        }

        setLoading(true);
        try {
            const res = await fetch('/api/scrape/linkedin', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    keyword: linkedinKeyword,
                    location: linkedinLocation,
                    postedWithin: { value: parseInt(linkedinTimeValue), unit: linkedinTimeUnit }
                }),
            });
            const data = await res.json();

            if (data.success) {
                showMessage(`Found ${data.newItems} new jobs!`, 'success');
                fetchData();
                fetchStats();
            } else {
                showMessage(data.error || 'Search failed', 'error');
            }
        } catch (err) {
            showMessage('Network error', 'error');
        } finally {
            setLoading(false);
        }
    };

    // Twitter search
    const handleTwitterSearch = async (e) => {
        e.preventDefault();

        // Include any typed input that hasn't been added yet
        const allTerms = [...twitterTerms];
        const allHandles = [...twitterHandles];

        if (twitterTermInput.trim()) {
            allTerms.push(twitterTermInput.trim());
        }
        if (twitterHandleInput.trim()) {
            allHandles.push(twitterHandleInput.trim().replace('@', ''));
        }

        if (allTerms.length === 0 && allHandles.length === 0) {
            showMessage('Add search terms or handles', 'error');
            return;
        }

        // Clear inputs after using them
        setTwitterTermInput('');
        setTwitterHandleInput('');

        setLoading(true);
        try {
            const res = await fetch('/api/scrape/twitter', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    searchTerms: allTerms,
                    handles: allHandles,
                    maxItems: parseInt(twitterMaxItems),
                    sort: twitterSort,
                    language: twitterLanguage,
                    verifiedOnly: twitterVerifiedOnly,
                    minRetweets: parseInt(twitterMinRetweets),
                    minLikes: parseInt(twitterMinLikes),
                }),
            });
            const data = await res.json();

            if (data.success) {
                showMessage(`Found ${data.totalFound} tweets!`, 'success');
                fetchData();
                fetchStats();
            } else {
                showMessage(data.error || 'Search failed', 'error');
            }
        } catch (err) {
            showMessage('Network error', 'error');
        } finally {
            setLoading(false);
        }
    };

    // Tag input handlers
    const addTwitterTerm = (e) => {
        if (e.key === 'Enter' && twitterTermInput.trim()) {
            e.preventDefault();
            setTwitterTerms([...twitterTerms, twitterTermInput.trim()]);
            setTwitterTermInput('');
        }
    };

    const addTwitterHandle = (e) => {
        if (e.key === 'Enter' && twitterHandleInput.trim()) {
            e.preventDefault();
            const handle = twitterHandleInput.trim().replace('@', '');
            setTwitterHandles([...twitterHandles, handle]);
            setTwitterHandleInput('');
        }
    };

    // Get filtered results
    const getFilteredResults = () => {
        let items = [];

        if (resultFilter === 'all' || resultFilter === 'linkedin') {
            items = [...items, ...results.linkedin.map(r => ({ ...r, platform: 'linkedin' }))];
        }
        if (resultFilter === 'all' || resultFilter === 'twitter') {
            items = [...items, ...results.twitter.map(r => ({ ...r, platform: 'twitter' }))];
        }

        return items.slice(0, 100);
    };

    return (
        <div className="app">
            {/* Header */}
            <header className="header">
                <div className="logo">
                    <div className="logo-icon">🔍</div>
                    <div className="logo-text">
                        <h1>Multi-Scraper</h1>
                        <p>LinkedIn & Twitter Data Collection</p>
                    </div>
                </div>

                <div className="platform-tabs">
                    <button
                        className={`platform-tab linkedin ${platform === 'linkedin' ? 'active' : ''}`}
                        onClick={() => setPlatform('linkedin')}
                    >
                        <span className="tab-icon">💼</span>
                        LinkedIn
                    </button>
                    <button
                        className={`platform-tab twitter ${platform === 'twitter' ? 'active' : ''}`}
                        onClick={() => setPlatform('twitter')}
                    >
                        <span className="tab-icon">𝕏</span>
                        Twitter
                    </button>
                </div>
            </header>

            {/* Stats */}
            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-value">{stats?.total || 0}</div>
                    <div className="stat-label">Total Items</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{stats?.linkedin?.count || 0}</div>
                    <div className="stat-label">LinkedIn Jobs</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{stats?.twitter?.count || 0}</div>
                    <div className="stat-label">Twitter Posts</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{stats?.seenJobsCount || 0}</div>
                    <div className="stat-label">Tracked</div>
                </div>
            </div>

            {/* Main Grid */}
            <div className="main-grid">
                {/* Form Card */}
                <div className="card">
                    {platform === 'linkedin' ? (
                        <>
                            <div className="card-header">
                                <div>
                                    <div className="card-title">💼 LinkedIn Jobs</div>
                                    <div className="card-subtitle">Search job postings</div>
                                </div>
                            </div>
                            <form onSubmit={handleLinkedInSearch}>
                                <div className="form-group">
                                    <label className="form-label">Job Keyword</label>
                                    <input
                                        type="text"
                                        className="input"
                                        placeholder="e.g. Software Engineer, Data Analyst"
                                        value={linkedinKeyword}
                                        onChange={(e) => setLinkedinKeyword(e.target.value)}
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Location</label>
                                    <input
                                        type="text"
                                        className="input"
                                        placeholder="e.g. Remote, New York"
                                        value={linkedinLocation}
                                        onChange={(e) => setLinkedinLocation(e.target.value)}
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Posted Within</label>
                                    <div className="input-row">
                                        <div className="form-group" style={{ marginBottom: 0 }}>
                                            <input
                                                type="number"
                                                className="input"
                                                min="1"
                                                value={linkedinTimeValue}
                                                onChange={(e) => setLinkedinTimeValue(e.target.value)}
                                            />
                                        </div>
                                        <div className="form-group" style={{ marginBottom: 0 }}>
                                            <select
                                                className="select"
                                                value={linkedinTimeUnit}
                                                onChange={(e) => setLinkedinTimeUnit(e.target.value)}
                                            >
                                                <option value="hours">Hours</option>
                                                <option value="days">Days</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                                <button type="submit" className="btn btn-primary btn-linkedin" disabled={loading}>
                                    {loading ? <><span className="spinner"></span> Searching...</> : '🚀 Search LinkedIn'}
                                </button>
                            </form>
                        </>
                    ) : (
                        <>
                            <div className="card-header">
                                <div>
                                    <div className="card-title">𝕏 Twitter / X</div>
                                    <div className="card-subtitle">Search tweets & profiles</div>
                                </div>
                            </div>
                            <form onSubmit={handleTwitterSearch}>
                                <div className="form-group">
                                    <label className="form-label">Search Terms (press Enter to add)</label>
                                    <div className="tags-input">
                                        {twitterTerms.map((term, i) => (
                                            <span key={i} className="tag">
                                                {term}
                                                <span className="tag-remove" onClick={() => setTwitterTerms(twitterTerms.filter((_, idx) => idx !== i))}>×</span>
                                            </span>
                                        ))}
                                        <input
                                            type="text"
                                            placeholder="Type and press Enter..."
                                            value={twitterTermInput}
                                            onChange={(e) => setTwitterTermInput(e.target.value)}
                                            onKeyDown={addTwitterTerm}
                                        />
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Handles (press Enter to add)</label>
                                    <div className="tags-input">
                                        {twitterHandles.map((handle, i) => (
                                            <span key={i} className="tag">
                                                @{handle}
                                                <span className="tag-remove" onClick={() => setTwitterHandles(twitterHandles.filter((_, idx) => idx !== i))}>×</span>
                                            </span>
                                        ))}
                                        <input
                                            type="text"
                                            placeholder="@username..."
                                            value={twitterHandleInput}
                                            onChange={(e) => setTwitterHandleInput(e.target.value)}
                                            onKeyDown={addTwitterHandle}
                                        />
                                    </div>
                                </div>
                                <div className="input-row">
                                    <div className="form-group">
                                        <label className="form-label">Max Items</label>
                                        <input
                                            type="number"
                                            className="input"
                                            value={twitterMaxItems}
                                            onChange={(e) => setTwitterMaxItems(e.target.value)}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Sort</label>
                                        <select className="select" value={twitterSort} onChange={(e) => setTwitterSort(e.target.value)}>
                                            <option value="Latest">Latest</option>
                                            <option value="Top">Top</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="input-row">
                                    <div className="form-group">
                                        <label className="form-label">Min Retweets</label>
                                        <input
                                            type="number"
                                            className="input"
                                            value={twitterMinRetweets}
                                            onChange={(e) => setTwitterMinRetweets(e.target.value)}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Min Likes</label>
                                        <input
                                            type="number"
                                            className="input"
                                            value={twitterMinLikes}
                                            onChange={(e) => setTwitterMinLikes(e.target.value)}
                                        />
                                    </div>
                                </div>
                                <div className="form-group">
                                    <div className="checkbox-row">
                                        <label className="checkbox-label">
                                            <input
                                                type="checkbox"
                                                checked={twitterVerifiedOnly}
                                                onChange={(e) => setTwitterVerifiedOnly(e.target.checked)}
                                            />
                                            Verified users only
                                        </label>
                                    </div>
                                </div>
                                <button type="submit" className="btn btn-primary btn-twitter" disabled={loading}>
                                    {loading ? <><span className="spinner"></span> Searching...</> : '🚀 Search Twitter'}
                                </button>
                            </form>
                        </>
                    )}
                </div>

                {/* Results */}
                <div className="card results-section">
                    <div className="results-header">
                        <div className="card-title">Results</div>
                        <div className="results-filters">
                            <button
                                className={`filter-btn ${resultFilter === 'all' ? 'active' : ''}`}
                                onClick={() => setResultFilter('all')}
                            >
                                All
                            </button>
                            <button
                                className={`filter-btn ${resultFilter === 'linkedin' ? 'active' : ''}`}
                                onClick={() => setResultFilter('linkedin')}
                            >
                                💼 LinkedIn
                            </button>
                            <button
                                className={`filter-btn ${resultFilter === 'twitter' ? 'active' : ''}`}
                                onClick={() => setResultFilter('twitter')}
                            >
                                𝕏 Twitter
                            </button>
                        </div>
                    </div>

                    <div className="results-list">
                        {getFilteredResults().length === 0 ? (
                            <div className="empty-state">
                                <div className="empty-icon">📭</div>
                                <div className="empty-title">No results yet</div>
                                <div className="empty-text">Start a search to see results here</div>
                            </div>
                        ) : (
                            getFilteredResults().map((item, idx) => (
                                <div key={idx} className="result-item">
                                    <div className={`result-icon ${item.platform}`}>
                                        {item.platform === 'linkedin' ? '💼' : '𝕏'}
                                    </div>
                                    <div className="result-content">
                                        {item.platform === 'linkedin' ? (
                                            <>
                                                <div className="result-title">{item.jobtitle || item.title || 'Job Title'}</div>
                                                <div className="result-meta">
                                                    <span>{item.company || 'Company'}</span>
                                                    <span>•</span>
                                                    <span>{item.location || 'Location'}</span>
                                                    {item.postedat && <><span>•</span><span>{item.postedat}</span></>}
                                                </div>
                                                {item.url && <a href={item.url} target="_blank" rel="noopener noreferrer" className="result-link">View Job →</a>}
                                            </>
                                        ) : (
                                            <>
                                                <div className="result-title">{item.author || item.authorname || '@user'}</div>
                                                <div className="result-text">{item.tweet || item.text || ''}</div>
                                                <div className="result-stats">
                                                    <span>🔁 {item.retweets || item.retweetcount || 0}</span>
                                                    <span>❤️ {item.likes || item.likecount || 0}</span>
                                                    <span>💬 {item.replies || item.replycount || 0}</span>
                                                </div>
                                                {item.url && <a href={item.url} target="_blank" rel="noopener noreferrer" className="result-link">View Tweet →</a>}
                                            </>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* Toast */}
            {message && (
                <div className={`toast ${message.type}`}>
                    {message.text}
                </div>
            )}
        </div>
    );
}

export default App;
