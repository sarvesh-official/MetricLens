/**
 * Shared retention calculation utilities.
 *
 * These functions extract and compute Day-1 retention metrics
 * from PostHog's RetentionQuery response format.
 */

/**
 * Calculate the average Day-1 retention percentage from a PostHog retention response.
 *
 * @param {object} data - PostHog RetentionQuery response (has .results array of cohorts)
 * @returns {number} Average Day-1 retention percentage, rounded to 1 decimal
 */
function avgRetention(data) {
  const rates = cohortRetentionRates(data);
  if (rates.length === 0) return 0;
  return +(rates.reduce((a, b) => a + b, 0) / rates.length).toFixed(1);
}

/**
 * Extract Day-1 retention rates from each cohort in a PostHog retention response.
 * Filters out cohorts with zero users.
 *
 * @param {object} data - PostHog RetentionQuery response
 * @returns {number[]} Array of retention percentages (0-100)
 */
function cohortRetentionRates(data) {
  return (data?.results || [])
    .map((cohort) => {
      const total = cohort.values?.[0]?.count || 0;
      const retained = cohort.values?.[1]?.count || 0;
      return total > 0 ? (retained / total) * 100 : null;
    })
    .filter((r) => r !== null);
}

/**
 * Parse a single cohort into a structured retention object.
 *
 * @param {object} cohort - A single cohort from data.results
 * @returns {{ date: string, new_users: number, returned_next_day: number, day1_retention_pct: number }}
 */
function parseCohort(cohort) {
  const total = cohort.values?.[0]?.count || 0;
  const retained = cohort.values?.[1]?.count || 0;
  return {
    date: (cohort.date || "").split("T")[0],
    new_users: total,
    returned_next_day: retained,
    day1_retention_pct: total > 0 ? +((retained / total) * 100).toFixed(1) : 0,
  };
}

module.exports = { avgRetention, cohortRetentionRates, parseCohort };
