jest.mock("../src/posthog/client");

const { formatRetention, formatTrends, buildDailyReport } = require("../src/reports/daily");
const { getRetention, getTrends } = require("../src/posthog/client");

describe("formatRetention", () => {
  it("formats retention cohorts into readable strings", () => {
    const data = {
      results: [
        {
          date: "2025-03-15T00:00:00Z",
          values: [{ count: 100 }, { count: 25 }],
        },
        {
          date: "2025-03-16T00:00:00Z",
          values: [{ count: 80 }, { count: 10 }],
        },
      ],
    };

    const result = formatRetention(data);
    expect(result).toContain("2025-03-15");
    expect(result).toContain("100 users");
    expect(result).toContain("25.0%");
    expect(result).toContain("2025-03-16");
    expect(result).toContain("80 users");
    expect(result).toContain("12.5%");
  });

  it("returns placeholder when no results", () => {
    expect(formatRetention({ results: [] })).toBe("_No retention data available_");
    expect(formatRetention(null)).toBe("_No retention data available_");
    expect(formatRetention({})).toBe("_No retention data available_");
  });

  it("handles cohorts with zero users", () => {
    const data = {
      results: [
        {
          date: "2025-03-15T00:00:00Z",
          values: [{ count: 0 }, { count: 0 }],
        },
      ],
    };
    const result = formatRetention(data);
    expect(result).toContain("0 users");
    expect(result).toContain("0.0%");
  });

  it("limits to 5 cohorts", () => {
    const data = {
      results: Array.from({ length: 10 }, (_, i) => ({
        date: `2025-03-${String(i + 10).padStart(2, "0")}T00:00:00Z`,
        values: [{ count: 100 }, { count: 10 }],
      })),
    };
    const result = formatRetention(data);
    const lines = result.split("\n");
    expect(lines).toHaveLength(5);
  });

  it("uses label as fallback when date is missing", () => {
    const data = {
      results: [
        {
          label: "Cohort 1",
          values: [{ count: 50 }, { count: 5 }],
        },
      ],
    };
    const result = formatRetention(data);
    expect(result).toContain("Cohort 1");
  });
});

describe("formatTrends", () => {
  it("formats trend series into readable strings", () => {
    const data = {
      results: [
        { label: "$pageview", count: 1500 },
        { label: "$autocapture", count: 3200 },
      ],
    };

    const result = formatTrends(data);
    expect(result).toContain("$pageview");
    expect(result).toContain("$autocapture");
  });

  it("returns placeholder when no results", () => {
    expect(formatTrends({ results: [] })).toBe("_No trend data available_");
    expect(formatTrends(null)).toBe("_No trend data available_");
    expect(formatTrends({})).toBe("_No trend data available_");
  });

  it("handles zero-count events", () => {
    const data = {
      results: [{ label: "$pageview", count: 0 }],
    };
    const result = formatTrends(data);
    expect(result).toContain("0");
  });
});

describe("buildDailyReport", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("builds a report with retention and trends blocks", async () => {
    getRetention.mockResolvedValue({
      results: [
        {
          date: "2025-03-15T00:00:00Z",
          values: [{ count: 100 }, { count: 25 }],
        },
      ],
    });
    getTrends.mockResolvedValue({
      results: [{ label: "$pageview", count: 500 }],
    });

    const report = await buildDailyReport();
    expect(report.text).toContain("Daily Metrics Report");
    expect(report.blocks).toHaveLength(4);
    expect(report.blocks[0].type).toBe("header");
    expect(report.blocks[1].text.text).toContain("Retention");
    expect(report.blocks[2].text.text).toContain("Event Trends");
  });

  it("returns error message on failure", async () => {
    getRetention.mockRejectedValue(new Error("API timeout"));
    getTrends.mockRejectedValue(new Error("API timeout"));

    const report = await buildDailyReport();
    expect(report.text).toContain("failed");
    expect(report.text).toContain("API timeout");
  });
});
