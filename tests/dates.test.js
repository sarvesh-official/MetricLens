const { formatDate, yesterday, startOfWeek, endOfWeek, weeksAgo } = require("../src/utils/dates");

describe("formatDate", () => {
  it("formats a date as YYYY-MM-DD", () => {
    const d = new Date("2025-03-15T12:00:00Z");
    expect(formatDate(d)).toBe("2025-03-15");
  });

  it("zero-pads single-digit months and days", () => {
    const d = new Date("2025-01-05T00:00:00Z");
    expect(formatDate(d)).toBe("2025-01-05");
  });
});

describe("yesterday", () => {
  it("returns a date one day before today", () => {
    const now = new Date();
    const y = yesterday();
    const diff = now.getDate() - y.getDate();
    // The day difference should be 1 (or handle month boundary via ms diff)
    const msDiff = now.getTime() - y.getTime();
    expect(msDiff).toBeGreaterThan(0);
    expect(msDiff).toBeLessThan(2 * 24 * 60 * 60 * 1000);
  });

  it("returns a Date object", () => {
    expect(yesterday()).toBeInstanceOf(Date);
  });
});

describe("startOfWeek", () => {
  it("returns Monday for a Wednesday", () => {
    // 2025-03-19 is a Wednesday
    const wed = new Date("2025-03-19T12:00:00Z");
    const monday = startOfWeek(wed);
    expect(monday.getDay()).toBe(1); // Monday
    expect(formatDate(monday)).toBe("2025-03-17");
  });

  it("returns Monday for a Monday (unchanged)", () => {
    const mon = new Date("2025-03-17T12:00:00Z");
    const result = startOfWeek(mon);
    expect(formatDate(result)).toBe("2025-03-17");
  });

  it("returns previous Monday for a Sunday", () => {
    // 2025-03-16 is a Sunday
    const sun = new Date("2025-03-16T12:00:00Z");
    const monday = startOfWeek(sun);
    expect(monday.getDay()).toBe(1);
    expect(formatDate(monday)).toBe("2025-03-10");
  });

  it("returns Monday for a Saturday", () => {
    // 2025-03-22 is a Saturday
    const sat = new Date("2025-03-22T12:00:00Z");
    const monday = startOfWeek(sat);
    expect(formatDate(monday)).toBe("2025-03-17");
  });

  it("does not mutate the input date", () => {
    const original = new Date("2025-03-19T12:00:00Z");
    const originalTime = original.getTime();
    startOfWeek(original);
    expect(original.getTime()).toBe(originalTime);
  });
});

describe("endOfWeek", () => {
  it("returns Sunday for a Wednesday", () => {
    const wed = new Date("2025-03-19T12:00:00Z");
    const sunday = endOfWeek(wed);
    expect(sunday.getDay()).toBe(0); // Sunday
    expect(formatDate(sunday)).toBe("2025-03-23");
  });

  it("returns Sunday for a Monday", () => {
    const mon = new Date("2025-03-17T12:00:00Z");
    const sunday = endOfWeek(mon);
    expect(formatDate(sunday)).toBe("2025-03-23");
  });

  it("returns the same Sunday for a Sunday input", () => {
    // 2025-03-16 is a Sunday → its week started 2025-03-10 (Mon), ends 2025-03-16 (Sun)
    const sun = new Date("2025-03-16T12:00:00Z");
    const result = endOfWeek(sun);
    expect(formatDate(result)).toBe("2025-03-16");
  });
});

describe("weeksAgo", () => {
  it("returns a date N weeks in the past", () => {
    const now = new Date();
    const twoWeeksAgo = weeksAgo(2);
    const diffDays = Math.round((now - twoWeeksAgo) / (1000 * 60 * 60 * 24));
    expect(diffDays).toBe(14);
  });

  it("applies a transform function when provided", () => {
    const result = weeksAgo(1, startOfWeek);
    expect(result.getDay()).toBe(1); // Monday
  });

  it("returns a plain date when no transform is provided", () => {
    const result = weeksAgo(0);
    expect(result).toBeInstanceOf(Date);
  });

  it("handles n=0 (current date)", () => {
    const now = new Date();
    const result = weeksAgo(0);
    const diffMs = Math.abs(now.getTime() - result.getTime());
    expect(diffMs).toBeLessThan(1000); // within 1 second
  });
});
