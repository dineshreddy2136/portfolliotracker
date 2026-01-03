import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
    },
});

/**
 * Send email notification with new job listings
 */
export async function sendJobAlert(jobs, keyword) {
    if (!jobs || jobs.length === 0) {
        console.log('[Email] No new jobs to send');
        return false;
    }

    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
        console.log('[Email] SMTP credentials not configured, skipping email');
        return false;
    }

    const jobListHtml = jobs.map(job => `
    <tr style="border-bottom: 1px solid #eee;">
      <td style="padding: 12px;">
        <a href="${job.url}" style="color: #2563eb; text-decoration: none; font-weight: 600;">
          ${job.title}
        </a>
      </td>
      <td style="padding: 12px;">${job.company}</td>
      <td style="padding: 12px;">${job.location}</td>
      <td style="padding: 12px;">${job.salary}</td>
      <td style="padding: 12px;">
        <span style="background: ${job.source === 'LinkedIn' ? '#0077b5' : '#2557a7'}; 
                     color: white; padding: 4px 8px; border-radius: 4px; font-size: 12px;">
          ${job.source}
        </span>
      </td>
    </tr>
  `).join('');

    const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
                 background: #f5f5f5; padding: 20px;">
      <div style="max-width: 800px; margin: 0 auto; background: white; 
                  border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                    padding: 30px; text-align: center;">
          <h1 style="color: white; margin: 0;">🎯 New Job Alerts</h1>
          <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0;">
            Found <strong>${jobs.length}</strong> new jobs for "<strong>${keyword}</strong>"
          </p>
        </div>
        
        <div style="padding: 20px;">
          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background: #f8f9fa;">
                <th style="padding: 12px; text-align: left;">Job Title</th>
                <th style="padding: 12px; text-align: left;">Company</th>
                <th style="padding: 12px; text-align: left;">Location</th>
                <th style="padding: 12px; text-align: left;">Salary</th>
                <th style="padding: 12px; text-align: left;">Source</th>
              </tr>
            </thead>
            <tbody>
              ${jobListHtml}
            </tbody>
          </table>
        </div>
        
        <div style="background: #f8f9fa; padding: 15px; text-align: center; 
                    border-top: 1px solid #eee; color: #666; font-size: 12px;">
          Job Scraper • Scraped at ${new Date().toLocaleString()}
        </div>
      </div>
    </body>
    </html>
  `;

    try {
        await transporter.sendMail({
            from: `"Job Scraper" <${process.env.SMTP_USER}>`,
            to: process.env.EMAIL_TO || process.env.SMTP_USER,
            subject: `🎯 ${jobs.length} New Jobs Found: ${keyword}`,
            html: html,
        });
        console.log(`[Email] Sent alert with ${jobs.length} jobs`);
        return true;
    } catch (error) {
        console.error('[Email] Error sending:', error.message);
        return false;
    }
}

/**
 * Test email configuration
 */
export async function testEmailConfig() {
    try {
        await transporter.verify();
        console.log('[Email] Configuration verified successfully');
        return true;
    } catch (error) {
        console.error('[Email] Configuration error:', error.message);
        return false;
    }
}
