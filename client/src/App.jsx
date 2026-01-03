import { useState, useEffect } from 'react';

function App() {
    // State
    const [keyword, setKeyword] = useState('');
    const [location, setLocation] = useState('United States');
    const [platforms, setPlatforms] = useState({ linkedin: true, indeed: false });
    const [frequency, setFrequency] = useState('daily');
    const [schedule, setSchedule] = useState(null);
    const [jobs, setJobs] = useState([]);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState(null);
    const [activeTab, setActiveTab] = useState('search');
    const [postedWithinValue, setPostedWithinValue] = useState(24);
    const [postedWithinUnit, setPostedWithinUnit] = useState('hours');

    // Load initial data
    useEffect(() => {
        fetchJobs();
        fetchStats();
        fetchSchedule();
    }, []);

    // Fetch jobs
    const fetchJobs = async () => {
        try {
            const res = await fetch('/api/jobs');
            const data = await res.json();
            if (data.success) setJobs(data.jobs);
        } catch (err) {
            console.error('Error fetching jobs:', err);
        }
    };

    // Fetch stats
    const fetchStats = async () => {
        try {
            const res = await fetch('/api/stats');
            const data = await res.json();
            if (data.success) setStats(data.stats);
        } catch (err) {
            console.error('Error fetching stats:', err);
        }
    };

    // Fetch schedule
    const fetchSchedule = async () => {
        try {
            const res = await fetch('/api/schedule');
            const data = await res.json();
            if (data.success) setSchedule(data.schedule);
        } catch (err) {
            console.error('Error fetching schedule:', err);
        }
    };

    // Show message
    const showMessage = (text, type = 'info') => {
        setMessage({ text, type });
        setTimeout(() => setMessage(null), 5000);
    };

    // Handle search
    const handleSearch = async (e) => {
        e.preventDefault();
        if (!keyword.trim()) {
            showMessage('Please enter a job keyword', 'error');
            return;
        }

        const selectedPlatforms = Object.entries(platforms)
            .filter(([_, v]) => v)
            .map(([k]) => k);

        if (selectedPlatforms.length === 0) {
            showMessage('Please select at least one platform', 'error');
            return;
        }

        setLoading(true);
        try {
            const res = await fetch('/api/search', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    keyword,
                    platforms: selectedPlatforms,
                    location,
                    postedWithin: { value: parseInt(postedWithinValue), unit: postedWithinUnit }
                }),
            });
            const data = await res.json();

            if (data.success) {
                showMessage(`Found ${data.newJobs} new jobs! (${data.duplicatesFiltered} duplicates filtered)`, 'success');
                fetchJobs();
                fetchStats();
            } else {
                showMessage(data.error || 'Search failed', 'error');
            }
        } catch (err) {
            showMessage('Network error. Is the server running?', 'error');
        } finally {
            setLoading(false);
        }
    };

    // Handle schedule
    const handleSetSchedule = async () => {
        if (!keyword.trim()) {
            showMessage('Please enter a job keyword first', 'error');
            return;
        }

        const selectedPlatforms = Object.entries(platforms)
            .filter(([_, v]) => v)
            .map(([k]) => k);

        try {
            const res = await fetch('/api/schedule', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    keyword,
                    platforms: selectedPlatforms,
                    location,
                    frequency
                }),
            });
            const data = await res.json();

            if (data.success) {
                showMessage('Schedule set successfully!', 'success');
                setSchedule(data.schedule);
            } else {
                showMessage(data.error || 'Failed to set schedule', 'error');
            }
        } catch (err) {
            showMessage('Network error', 'error');
        }
    };

    // Stop schedule
    const handleStopSchedule = async () => {
        try {
            await fetch('/api/schedule/stop', { method: 'POST' });
            showMessage('Schedule stopped', 'info');
            fetchSchedule();
        } catch (err) {
            showMessage('Error stopping schedule', 'error');
        }
    };

    // Reset tracking
    const handleResetTracking = async () => {
        if (!confirm('This will reset job tracking. Next search will treat all jobs as new. Continue?')) return;

        try {
            const res = await fetch('/api/jobs/reset-tracking', { method: 'POST' });
            const data = await res.json();
            showMessage(data.message, 'success');
            fetchStats();
        } catch (err) {
            showMessage('Error resetting tracking', 'error');
        }
    };

    return (
        <div className="app">
            {/* Header */}
            <header className="header">
                <h1>🎯 Job Scraper</h1>
                <p>Find your next opportunity with automated job hunting</p>
            </header>

            {/* Message */}
            {message && (
                <div className={`message ${message.type}`}>
                    {message.type === 'success' && '✅'}
                    {message.type === 'error' && '❌'}
                    {message.type === 'info' && 'ℹ️'}
                    {message.text}
                </div>
            )}

            {/* Stats */}
            {stats && (
                <div className="stats-grid">
                    <div className="stat-card">
                        <div className="stat-value">{stats.totalJobs}</div>
                        <div className="stat-label">Total Jobs</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-value">{stats.seenJobsCount || 0}</div>
                        <div className="stat-label">Tracked (Dedup)</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-value">{stats.bySource?.LinkedIn || 0}</div>
                        <div className="stat-label">From LinkedIn</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-value">{stats.bySource?.Indeed || 0}</div>
                        <div className="stat-label">From Indeed</div>
                    </div>
                </div>
            )}

            {/* Tabs */}
            <div className="btn-group" style={{ marginBottom: '24px' }}>
                <button
                    className={`btn ${activeTab === 'search' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setActiveTab('search')}
                >
                    🔍 Search & Schedule
                </button>
                <button
                    className={`btn ${activeTab === 'jobs' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setActiveTab('jobs')}
                >
                    📋 All Jobs ({jobs.length})
                </button>
            </div>

            {/* Search Tab */}
            {activeTab === 'search' && (
                <div className="grid-2">
                    {/* Search Card */}
                    <div className="card">
                        <h2 className="card-title">🔍 Job Search</h2>

                        <form onSubmit={handleSearch}>
                            <div className="form-group">
                                <label>Job Role / Keyword</label>
                                <input
                                    type="text"
                                    className="input"
                                    placeholder="e.g. Software Engineer, Product Manager..."
                                    value={keyword}
                                    onChange={(e) => setKeyword(e.target.value)}
                                />
                            </div>

                            <div className="form-group">
                                <label>Location</label>
                                <input
                                    type="text"
                                    className="input"
                                    placeholder="e.g. United States, Remote..."
                                    value={location}
                                    onChange={(e) => setLocation(e.target.value)}
                                />
                            </div>

                            <div className="form-group">
                                <label>Platforms</label>
                                <div className="checkbox-group">
                                    <label className="checkbox-label">
                                        <input
                                            type="checkbox"
                                            checked={platforms.linkedin}
                                            onChange={(e) => setPlatforms({ ...platforms, linkedin: e.target.checked })}
                                        />
                                        <span className="checkbox-custom"></span>
                                        <span style={{ color: '#0077b5' }}>LinkedIn</span>
                                    </label>
                                    <label className="checkbox-label">
                                        <input
                                            type="checkbox"
                                            checked={platforms.indeed}
                                            onChange={(e) => setPlatforms({ ...platforms, indeed: e.target.checked })}
                                        />
                                        <span className="checkbox-custom"></span>
                                        <span style={{ color: '#2557a7' }}>Indeed</span>
                                    </label>
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Posted Within</label>
                                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                                    <input
                                        type="number"
                                        className="input"
                                        style={{ width: '100px' }}
                                        min="1"
                                        value={postedWithinValue}
                                        onChange={(e) => setPostedWithinValue(e.target.value)}
                                    />
                                    <select
                                        className="select"
                                        style={{ width: '120px' }}
                                        value={postedWithinUnit}
                                        onChange={(e) => setPostedWithinUnit(e.target.value)}
                                    >
                                        <option value="hours">Hours</option>
                                        <option value="days">Days</option>
                                    </select>
                                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>ago</span>
                                </div>
                            </div>

                            <button type="submit" className="btn btn-primary" disabled={loading}>
                                {loading ? (
                                    <>
                                        <span className="spinner"></span>
                                        Searching...
                                    </>
                                ) : (
                                    '🚀 Search Now'
                                )}
                            </button>
                        </form>
                    </div>

                    {/* Schedule Card */}
                    <div className="card">
                        <h2 className="card-title">📅 Schedule Automation</h2>

                        {schedule?.isActive ? (
                            <div style={{ marginBottom: '20px' }}>
                                <div className="status active">
                                    <span className="status-dot"></span>
                                    Schedule Active
                                </div>
                                <p style={{ marginTop: '12px', color: 'var(--text-secondary)' }}>
                                    Searching for "<strong>{schedule.keyword}</strong>" {schedule.frequency}
                                </p>
                                {schedule.lastRun && (
                                    <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '8px' }}>
                                        Last run: {new Date(schedule.lastRun).toLocaleString()} ({schedule.lastJobCount} new jobs)
                                    </p>
                                )}
                            </div>
                        ) : (
                            <div style={{ marginBottom: '20px' }}>
                                <div className="status inactive">
                                    No Active Schedule
                                </div>
                            </div>
                        )}

                        <div className="form-group">
                            <label>Frequency</label>
                            <select
                                className="select"
                                value={frequency}
                                onChange={(e) => setFrequency(e.target.value)}
                            >
                                <option value="every-6h">Every 6 hours</option>
                                <option value="every-12h">Every 12 hours</option>
                                <option value="daily">Daily (9 AM)</option>
                                <option value="weekly">Weekly (Monday 9 AM)</option>
                            </select>
                        </div>

                        <div className="btn-group">
                            <button className="btn btn-primary" onClick={handleSetSchedule}>
                                ⏰ Set Schedule
                            </button>
                            {schedule?.isActive && (
                                <button className="btn btn-danger" onClick={handleStopSchedule}>
                                    ⏹️ Stop
                                </button>
                            )}
                        </div>

                        <hr style={{ margin: '24px 0', border: 'none', borderTop: '1px solid var(--border-color)' }} />

                        <h3 style={{ fontSize: '1rem', marginBottom: '12px', color: 'var(--text-secondary)' }}>
                            🔧 Maintenance
                        </h3>
                        <button className="btn btn-secondary" onClick={handleResetTracking}>
                            🔄 Reset Job Tracking
                        </button>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '8px' }}>
                            Clears deduplication cache. All jobs will be treated as new.
                        </p>
                    </div>
                </div>
            )}

            {/* Jobs Tab */}
            {activeTab === 'jobs' && (
                <div className="card">
                    <h2 className="card-title">📋 All Scraped Jobs</h2>

                    {jobs.length === 0 ? (
                        <div className="empty-state">
                            <div className="empty-state-icon">📭</div>
                            <p>No jobs scraped yet. Start a search to find jobs!</p>
                        </div>
                    ) : (
                        <div className="jobs-table-container">
                            <table className="jobs-table">
                                <thead>
                                    <tr>
                                        <th>Date</th>
                                        <th>Title</th>
                                        <th>Company</th>
                                        <th>Location</th>
                                        <th>Salary</th>
                                        <th>Source</th>
                                        <th>Keyword</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {jobs.map((job, index) => (
                                        <tr key={index}>
                                            <td style={{ whiteSpace: 'nowrap', fontSize: '0.85rem' }}>
                                                {job.dateFound}
                                            </td>
                                            <td>
                                                <a
                                                    href={job.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="job-title-link"
                                                >
                                                    {job.title}
                                                </a>
                                            </td>
                                            <td>{job.company}</td>
                                            <td>{job.location}</td>
                                            <td>{job.salary}</td>
                                            <td>
                                                <span className={`source-badge ${job.source?.toLowerCase()}`}>
                                                    {job.source}
                                                </span>
                                            </td>
                                            <td style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                                {job.keyword}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* Footer */}
            <footer style={{
                textAlign: 'center',
                marginTop: '48px',
                padding: '24px',
                color: 'var(--text-secondary)',
                fontSize: '0.85rem'
            }}>
                <p>Job Scraper • Powered by Apify • Data saved to <code>data/jobs.xlsx</code></p>
            </footer>
        </div>
    );
}

export default App;
