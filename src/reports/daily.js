const { getRetention, getTrends } = require("../posthog/client");
const { formatDate, yesterday } = require("../utils/dates");
const { parseCohort } = require("../utils/retention");

/**
 * Build the daily report message.
 * Fetches yesterday's retention + event trends from PostHog
 * and formats them into a readable Slack message.
 */
async function buildDailyReport() {
  const date = yesterday();
  const dateStr = formatDate(date);

  try {
    const [retention, trends] = await Promise.all([
      getRetention(dateStr, dateStr),
      getTrends(dateStr, dateStr),
    ]);

    const retentionRows = formatRetention(retention);
    const trendSummary = formatTrends(trends);

    return {
      text: `Daily Metrics Report — ${dateStr}`,
      blocks: [
        {
          type: "header",
          text: { type: "plain_text", text: `Daily Metrics Report — ${dateStr}` },
        },
        {
          type: "section",
          text: { type: "mrkdwn", text: `*Retention (first-time users):*\n${retentionRows}` },
        },
        {
          type: "section",
          text: { type: "mrkdwn", text: `*Event Trends:*\n${trendSummary}` },
        },
        {
          type: "context",
          elements: [{ type: "mrkdwn", text: "Data from PostHog | Auto-generated report" }],
        },
      ],
    };
  } catch (err) {
    console.error("Failed to build daily report:", err.message);
    return { text: `Daily report failed for ${dateStr}: ${err.message}` };
  }
}

function formatRetention(data) {
  if (!data?.results || data.results.length === 0) {
    return "_No retention data available_";
  }

  return data.results
    .slice(0, 5)
    .map((cohort) => {
      const { date, new_users, day1_retention_pct } = parseCohort(cohort);
      const dateLabel = date || cohort.label;
      return `• ${dateLabel}: ${new_users} users, ${day1_retention_pct}% returned next day`;
    })
    .join("\n");
}

function formatTrends(data) {
  if (!data?.results || data.results.length === 0) {
    return "_No trend data available_";
  }

  return data.results
    .map((series) => {
      const total = series.count || 0;
      return `• *${series.label}*: ${total.toLocaleString()} events`;
    })
    .join("\n");
}

module.exports = { buildDailyReport };
