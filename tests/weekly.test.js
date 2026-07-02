jest.mock("../src/posthog/client");

const { buildComparison, buildRetentionComparison, avgRetention, buildWeeklyReport } = require("../src/reports/weekly");
const { getTrends, getRetention } = require("../src/posthog/client");

describe("avgRetention", () => {
  it("calculates average retention across cohorts", () => {
    const data = {
      results: [
        { values: [{ count: 100 }, { count: 30 }] }, // 30%
        { values: [{ count: 200 }, { count: 40 }] }, // 20%
      ],
    };
    expect(avgRetention(data)).toBe(25); // (30 + 20) / 2
  });

  it("returns 0 for empty results", () => {
    expect(avgRetention({ results: [] })).toBe(0);
  });

  it("returns 0 for null data", () => {
    expect(avgRetention(null)).toBe(0);
    expect(avgRetention(undefined)).toBe(0);
  });

  it("filters out cohorts with zero total", () => {
    const data = {
      results: [
        { values: [{ count: 0 }, { count: 0 }] },
        { values: [{ count: 100 }, { count: 50 }] }, // 50%
      ],
    };
    expect(avgRetention(data)).toBe(50);
  });
});

describe("buildComparison", () => {
  it("compares this week vs last week trends", () => {
    const thisWeek = {
      results: [{ label: "$pageview", count: 1000 }],
    };
    const lastWeek = {
      results: [{ label: "$pageview", count: 800 }],
    };

    const result = buildComparison(thisWeek, lastWeek);
    expect(result).toContain("$pageview");
    expect(result).toContain("up");
    expect(result).toContain("25.0%");
  });

  it("shows 'down' for decreased trends", () => {
    const thisWeek = {
      results: [{ label: "$pageview", count: 500 }],
    };
    const lastWeek = {
      results: [{ label: "$pageview", count: 1000 }],
    };

    const result = buildComparison(thisWeek, lastWeek);
    expect(result).toContain("down");
  });

  it("shows 'flat' for unchanged trends", () => {
    const thisWeek = {
      results: [{ label: "$pageview", count: 100 }],
    };
    const lastWeek = {
      results: [{ label: "$pageview", count: 100 }],
    };

    const result = buildComparison(thisWeek, lastWeek);
    expect(result).toContain("flat");
  });

  it("returns '_No data_' for empty results", () => {
    expect(buildComparison({ results: [] }, {})).toBe("_No data_");
    expect(buildComparison(null, {})).toBe("_No data_");
  });

  it("handles missing last week series gracefully", () => {
    const thisWeek = {
      results: [{ label: "new_event", count: 50 }],
    };
    const lastWeek = { results: [] };

    const result = buildComparison(thisWeek, lastWeek);
    expect(result).toContain("new_event");
    expect(result).toContain("N/A");
  });
});

describe("buildRetentionComparison", () => {
  it("compares retention between two weeks", () => {
    const thisWeek = {
      results: [{ values: [{ count: 100 }, { count: 30 }] }], // 30%
    };
    const lastWeek = {
      results: [{ values: [{ count: 100 }, { count: 20 }] }], // 20%
    };

    const result = buildRetentionComparison(thisWeek, lastWeek);
    expect(result).toContain("30.0%");
    expect(result).toContain("up");
    expect(result).toContain("10.0pp");
  });

  it("shows 'down' when retention decreased", () => {
    const thisWeek = {
      results: [{ values: [{ count: 100 }, { count: 10 }] }], // 10%
    };
    const lastWeek = {
      results: [{ values: [{ count: 100 }, { count: 30 }] }], // 30%
    };

    const result = buildRetentionComparison(thisWeek, lastWeek);
    expect(result).toContain("down");
  });

  it("returns placeholder for empty data", () => {
    expect(buildRetentionComparison({ results: [] }, {})).toBe("_No retention data_");
  });
});

describe("buildWeeklyReport", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("builds a weekly report with comparison blocks", async () => {
    getTrends.mockResolvedValue({
      results: [{ label: "$pageview", count: 500 }],
    });
    getRetention.mockResolvedValue({
      results: [{ values: [{ count: 100 }, { count: 20 }] }],
    });

    const report = await buildWeeklyReport();
    expect(report.text).toContain("Weekly Report");
    expect(report.blocks).toHaveLength(5);
    expect(report.blocks[0].type).toBe("header");
  });

  it("returns error message on failure", async () => {
    getTrends.mockRejectedValue(new Error("Network error"));
    getRetention.mockRejectedValue(new Error("Network error"));

    const report = await buildWeeklyReport();
    expect(report.text).toContain("failed");
    expect(report.text).toContain("Network error");
  });
});
