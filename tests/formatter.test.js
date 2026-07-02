const { buildFallbackSummary } = require("../src/codex/formatter");

describe("buildFallbackSummary", () => {
  describe("retention data", () => {
    it("formats retention cohorts", () => {
      const rawData = JSON.stringify({
        from: "2025-03-10",
        to: "2025-03-16",
        cohorts: [
          { date: "2025-03-10", new_users: 100, day1_retention_pct: 25 },
          { date: "2025-03-11", new_users: 80, day1_retention_pct: 15 },
        ],
        average_day1_retention_pct: 20,
      });

      const result = buildFallbackSummary(rawData, "Daily Report");
      expect(result).toContain("*Daily Report*");
      expect(result).toContain("2025-03-10");
      expect(result).toContain("100 new users");
      expect(result).toContain("25%");
      expect(result).toContain("Average Day-1 retention: *20%*");
    });
  });

  describe("compare-weeks data", () => {
    it("formats week comparison", () => {
      const rawData = JSON.stringify({
        this_week: {
          from: "2025-03-10",
          to: "2025-03-16",
          avg_day1_retention_pct: 30,
        },
        last_week: {
          from: "2025-03-03",
          to: "2025-03-09",
          avg_day1_retention_pct: 25,
        },
        retention_change_pp: 5,
      });

      const result = buildFallbackSummary(rawData, "Weekly Comparison");
      expect(result).toContain("*Weekly Comparison*");
      expect(result).toContain("This week");
      expect(result).toContain("Last week");
      expect(result).toContain("*30%*");
      expect(result).toContain("*25%*");
      expect(result).toContain("*5pp*");
    });
  });

  describe("trends data", () => {
    it("formats event trends", () => {
      const rawData = JSON.stringify({
        events: [
          { event: "$pageview", total_count: 1500 },
          { event: "$autocapture", total_count: 3200 },
        ],
      });

      const result = buildFallbackSummary(rawData, "Trends Report");
      expect(result).toContain("*Trends Report*");
      expect(result).toContain("$pageview");
      expect(result).toContain("$autocapture");
    });
  });

  describe("unknown data format", () => {
    it("falls back to raw data substring", () => {
      const rawData = JSON.stringify({ command: "unknown", value: 42 });
      const result = buildFallbackSummary(rawData, "Unknown Report");
      expect(result).toContain("*Unknown Report*");
      expect(result).toContain("unknown");
    });
  });

  describe("invalid JSON", () => {
    it("returns a generic fallback message", () => {
      const result = buildFallbackSummary("not valid json {{{", "Broken Report");
      expect(result).toContain("*Broken Report*");
      expect(result).toContain("formatting unavailable");
    });
  });
});
