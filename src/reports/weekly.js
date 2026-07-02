const { getTrends, getRetention } = require("../posthog/client");
const { getWeekRanges } = require("../utils/dates");
const { avgRetention } = require("../utils/retention");

/**
 * Build weekly comparison report.
 * Compares this week vs last week for retention and event trends.
 */
async function buildWeeklyReport() {
  const { thisWeekStart, thisWeekEnd, lastWeekStart, lastWeekEnd } = getWeekRanges();

  try {
    const [thisWeekTrends, lastWeekTrends, thisWeekRetention, lastWeekRetention] =
      await Promise.all([
        getTrends(thisWeekStart, thisWeekEnd),
        getTrends(lastWeekStart, lastWeekEnd),
        getRetention(thisWeekStart, thisWeekEnd),
        getRetention(lastWeekStart, lastWeekEnd),
      ]);

    const comparison = buildComparison(thisWeekTrends, lastWeekTrends);
    const retentionComparison = buildRetentionComparison(thisWeekRetention, lastWeekRetention);

    return {
      text: `Weekly Report: ${thisWeekStart} to ${thisWeekEnd}`,
      blocks: [
        {
          type: "header",
          text: { type: "plain_text", text: "Weekly Comparison Report" },
        },
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `*Period:* ${thisWeekStart} to ${thisWeekEnd} vs ${lastWeekStart} to ${lastWeekEnd}`,
          },
        },
        {
          type: "section",
          text: { type: "mrkdwn", text: `*Event Trends:*\n${comparison}` },
        },
        {
          type: "section",
          text: { type: "mrkdwn", text: `*Retention:*\n${retentionComparison}` },
        },
        {
          type: "context",
          elements: [{ type: "mrkdwn", text: "Data from PostHog | Auto-generated weekly report" }],
        },
      ],
    };
  } catch (err) {
    console.error("Failed to build weekly report:", err.message);
    return { text: `Weekly report failed: ${err.message}` };
  }
}

function buildComparison(thisWeek, lastWeek) {
  if (!thisWeek?.results?.length) return "_No data_";

  return thisWeek.results
    .map((series) => {
      const thisCount = series.count || 0;
      const lastSeries = lastWeek?.results?.find((s) => s.label === series.label);
      const lastCount = lastSeries?.count || 0;

      const diff = thisCount - lastCount;
      const pct = lastCount > 0 ? ((diff / lastCount) * 100).toFixed(1) : "N/A";
      const arrow = diff > 0 ? "up" : diff < 0 ? "down" : "flat";

      return `• *${series.label}*: ${thisCount.toLocaleString()} (${arrow} ${pct}% vs last week)`;
    })
    .join("\n");
}

function buildRetentionComparison(thisWeek, lastWeek) {
  if (!thisWeek?.results?.length) return "_No retention data_";

  const thisAvg = avgRetention(thisWeek);
  const lastAvg = avgRetention(lastWeek);
  const diff = (thisAvg - lastAvg).toFixed(1);
  const arrow = diff > 0 ? "up" : diff < 0 ? "down" : "flat";

  return `• Avg Day-1 retention: *${thisAvg.toFixed(1)}%* (${arrow} ${diff}pp vs last week's ${lastAvg.toFixed(1)}%)`;
}

module.exports = { buildWeeklyReport };
