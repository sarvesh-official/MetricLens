jest.mock("dotenv", () => ({ config: jest.fn() }));

jest.mock("../src/posthog/client", () => ({
  getRetention: jest.fn(),
  getTrends: jest.fn(),
  hogql: jest.fn(),
  replayUrl: jest.fn((id) => `https://posthog.example.com/replay/${id}`),
}));

jest.mock("axios", () => ({
  get: jest.fn(),
}));

process.env.POSTHOG_HOST = "https://posthog.example.com";
process.env.POSTHOG_API_KEY = "phx_test";
process.env.POSTHOG_PROJECT_ID = "12345";

const { getRetention, getTrends, hogql, replayUrl } = require("../src/posthog/client");
const axios = require("axios");
const {
  cmdRetention, cmdTrends, cmdCompareWeeks, cmdActiveUsers,
  cmdFeatures, cmdOnboarding, cmdChurned, cmdChurnedDetails,
  cmdFullReport, cmdTopPages, cmdUsersByCountry, cmdUsersByDevice,
  cmdChatEngagement, cmdErrorSessions,
  avgRetention, friendlyName, output,
} = require("../src/tools/query");

describe("cmdRetention", () => {
  let consoleSpy;
  beforeEach(() => {
    jest.clearAllMocks();
    consoleSpy = jest.spyOn(console, "log").mockImplementation();
  });
  afterEach(() => consoleSpy.mockRestore());

  it("fetches retention data and outputs cohorts with avg retention", async () => {
    getRetention.mockResolvedValue({
      results: [
        { date: "2025-03-10T00:00:00Z", values: [{ count: 100 }, { count: 20 }] },
        { date: "2025-03-11T00:00:00Z", values: [{ count: 50 }, { count: 10 }] },
      ],
    });

    await cmdRetention();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.command).toBe("retention");
    expect(printed.cohorts).toHaveLength(2);
    expect(printed.cohorts[0].date).toBe("2025-03-10");
    expect(printed.cohorts[0].new_users).toBe(100);
    expect(printed.cohorts[0].returned_next_day).toBe(20);
    expect(printed.cohorts[0].day1_retention_pct).toBe(20);
    expect(printed.average_day1_retention_pct).toBe(20);
  });

  it("handles empty results", async () => {
    getRetention.mockResolvedValue({ results: [] });
    await cmdRetention();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.cohorts).toEqual([]);
    expect(printed.average_day1_retention_pct).toBe(0);
  });
});

describe("cmdTrends", () => {
  let consoleSpy;
  beforeEach(() => {
    jest.clearAllMocks();
    consoleSpy = jest.spyOn(console, "log").mockImplementation();
  });
  afterEach(() => consoleSpy.mockRestore());

  it("fetches trends data and outputs events", async () => {
    getTrends.mockResolvedValue({
      results: [
        {
          label: "$pageview",
          count: 1500,
          days: ["2025-03-10", "2025-03-11"],
          data: [800, 700],
        },
      ],
    });

    await cmdTrends();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.command).toBe("trends");
    expect(printed.events).toHaveLength(1);
    expect(printed.events[0].event).toBe("$pageview");
    expect(printed.events[0].total_count).toBe(1500);
    expect(printed.events[0].daily_data).toHaveLength(2);
  });
});

describe("cmdCompareWeeks", () => {
  let consoleSpy;
  beforeEach(() => {
    jest.clearAllMocks();
    consoleSpy = jest.spyOn(console, "log").mockImplementation();
  });
  afterEach(() => consoleSpy.mockRestore());

  it("compares two weeks of retention and trends", async () => {
    getRetention.mockResolvedValue({
      results: [{ values: [{ count: 100 }, { count: 30 }] }],
    });
    getTrends.mockResolvedValue({
      results: [{ label: "$pageview", count: 500 }],
    });

    await cmdCompareWeeks();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.command).toBe("compare-weeks");
    expect(printed.this_week).toBeDefined();
    expect(printed.last_week).toBeDefined();
    expect(typeof printed.retention_change_pp).toBe("number");
  });
});

describe("cmdActiveUsers", () => {
  let consoleSpy;
  beforeEach(() => {
    jest.clearAllMocks();
    consoleSpy = jest.spyOn(console, "log").mockImplementation();
  });
  afterEach(() => consoleSpy.mockRestore());

  it("fetches DAU/WAU/MAU and computes stickiness", async () => {
    hogql.mockResolvedValue({ results: [[50, 200, 500]] });

    await cmdActiveUsers();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.command).toBe("active-users");
    expect(printed.daily_active_users).toBe(50);
    expect(printed.weekly_active_users).toBe(200);
    expect(printed.monthly_active_users).toBe(500);
    expect(printed.stickiness_dau_mau).toBe(10);
  });

  it("handles zero MAU", async () => {
    hogql.mockResolvedValue({ results: [[0, 0, 0]] });
    await cmdActiveUsers();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.stickiness_dau_mau).toBe(0);
  });
});

describe("cmdFeatures", () => {
  let consoleSpy;
  beforeEach(() => {
    jest.clearAllMocks();
    consoleSpy = jest.spyOn(console, "log").mockImplementation();
  });
  afterEach(() => consoleSpy.mockRestore());

  it("fetches feature usage and maps friendly names", async () => {
    hogql.mockResolvedValue({
      results: [
        ["chat_message_sent", 500, 100],
        ["feature_canvas_opened", 200, 50],
      ],
    });

    await cmdFeatures();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.command).toBe("features");
    expect(printed.features).toHaveLength(2);
    expect(printed.features[0].feature).toBe("Chat Messages");
    expect(printed.features[0].event_name).toBe("chat_message_sent");
    expect(printed.features[1].feature).toBe("Canvas Opened");
  });
});

describe("cmdOnboarding", () => {
  let consoleSpy;
  beforeEach(() => {
    jest.clearAllMocks();
    consoleSpy = jest.spyOn(console, "log").mockImplementation();
  });
  afterEach(() => consoleSpy.mockRestore());

  it("computes onboarding completion and drop-off rates", async () => {
    hogql.mockResolvedValue({ results: [[100, 40, 80, 30]] });

    await cmdOnboarding();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.command).toBe("onboarding");
    expect(printed.unique_users_started).toBe(80);
    expect(printed.unique_users_completed).toBe(30);
    expect(printed.completion_rate_pct).toBe(37.5);
    expect(printed.drop_off_pct).toBe(62.5);
  });

  it("handles zero started users", async () => {
    hogql.mockResolvedValue({ results: [[0, 0, 0, 0]] });
    await cmdOnboarding();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.completion_rate_pct).toBe(0);
    expect(printed.drop_off_pct).toBe(100);
  });
});

describe("cmdChurned", () => {
  let consoleSpy;
  beforeEach(() => {
    jest.clearAllMocks();
    consoleSpy = jest.spyOn(console, "log").mockImplementation();
  });
  afterEach(() => consoleSpy.mockRestore());

  it("computes churn rate from PostHog data", async () => {
    hogql.mockResolvedValue({ results: [[100, 80, 20]] });

    await cmdChurned();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.command).toBe("churned");
    expect(printed.active_last_week).toBe(100);
    expect(printed.active_this_week).toBe(80);
    expect(printed.churned_users).toBe(20);
    expect(printed.churn_rate_pct).toBe(20);
  });

  it("estimates churn when NOT IN subquery returns 0", async () => {
    hogql.mockResolvedValue({ results: [[100, 80, 0]] });
    await cmdChurned();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.churned_users).toBe(20);
  });

  it("handles zero active users", async () => {
    hogql.mockResolvedValue({ results: [[0, 0, 0]] });
    await cmdChurned();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.churn_rate_pct).toBe(0);
  });
});

describe("cmdChurnedDetails", () => {
  let consoleSpy;
  beforeEach(() => {
    jest.clearAllMocks();
    consoleSpy = jest.spyOn(console, "log").mockImplementation();
  });
  afterEach(() => consoleSpy.mockRestore());

  it("outputs churned user details with replay links", async () => {
    hogql.mockResolvedValue({
      results: [
        ["alice@test.com", "Alice", "2025-03-10", 50, "US", "session-abc"],
        ["bob@test.com", null, "2025-03-09", 30, null, null],
      ],
    });

    await cmdChurnedDetails();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.command).toBe("churned-details");
    expect(printed.users).toHaveLength(2);
    expect(printed.users[0].email).toBe("alice@test.com");
    expect(printed.users[0].name).toBe("Alice");
    expect(printed.users[0].last_session_replay).toContain("session-abc");
    expect(printed.users[1].name).toBe("(no name)");
    expect(printed.users[1].last_session_replay).toBeNull();
  });
});

describe("cmdTopPages", () => {
  let consoleSpy;
  beforeEach(() => {
    jest.clearAllMocks();
    consoleSpy = jest.spyOn(console, "log").mockImplementation();
  });
  afterEach(() => consoleSpy.mockRestore());

  it("outputs top pages by views", async () => {
    hogql.mockResolvedValue({
      results: [
        ["https://example.com/home", 500, 200],
        ["https://example.com/about", 300, 150],
      ],
    });

    await cmdTopPages();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.command).toBe("top-pages");
    expect(printed.pages).toHaveLength(2);
    expect(printed.pages[0].url).toBe("https://example.com/home");
    expect(printed.pages[0].views).toBe(500);
  });
});

describe("cmdUsersByCountry", () => {
  let consoleSpy;
  beforeEach(() => {
    jest.clearAllMocks();
    consoleSpy = jest.spyOn(console, "log").mockImplementation();
  });
  afterEach(() => consoleSpy.mockRestore());

  it("outputs users by country", async () => {
    hogql.mockResolvedValue({
      results: [
        ["United States", 300, 5000],
        ["India", 200, 3000],
      ],
    });

    await cmdUsersByCountry();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.command).toBe("users-by-country");
    expect(printed.countries).toHaveLength(2);
    expect(printed.countries[0].country).toBe("United States");
  });
});

describe("cmdUsersByDevice", () => {
  let consoleSpy;
  beforeEach(() => {
    jest.clearAllMocks();
    consoleSpy = jest.spyOn(console, "log").mockImplementation();
  });
  afterEach(() => consoleSpy.mockRestore());

  it("outputs users by device and browser", async () => {
    hogql.mockResolvedValue({
      results: [
        ["Desktop", "Chrome", 400],
        ["Mobile", "Safari", 200],
      ],
    });

    await cmdUsersByDevice();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.command).toBe("users-by-device");
    expect(printed.devices).toHaveLength(2);
    expect(printed.devices[0].device).toBe("Desktop");
    expect(printed.devices[0].browser).toBe("Chrome");
  });
});

describe("cmdChatEngagement", () => {
  let consoleSpy;
  beforeEach(() => {
    jest.clearAllMocks();
    consoleSpy = jest.spyOn(console, "log").mockImplementation();
  });
  afterEach(() => consoleSpy.mockRestore());

  it("outputs daily chat engagement metrics", async () => {
    hogql.mockResolvedValue({
      results: [
        ["2025-03-10", 10, 50, 20],
        ["2025-03-11", 15, 70, 25],
      ],
    });

    await cmdChatEngagement();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.command).toBe("chat-engagement");
    expect(printed.total_messages).toBe(120);
    expect(printed.total_sessions).toBe(25);
    expect(printed.daily_breakdown).toHaveLength(2);
  });
});

describe("cmdErrorSessions", () => {
  let consoleSpy;
  beforeEach(() => {
    jest.clearAllMocks();
    consoleSpy = jest.spyOn(console, "log").mockImplementation();
  });
  afterEach(() => consoleSpy.mockRestore());

  it("fetches sessions with errors, sorted by error count", async () => {
    axios.get.mockResolvedValue({
      data: {
        results: [
          { id: "s1", console_error_count: 0, recording_duration: 60, start_time: "2025-03-15T10:00:00Z", person: { properties: { email: "a@test.com" } } },
          { id: "s2", console_error_count: 5, recording_duration: 120, start_time: "2025-03-15T11:00:00Z", person: { properties: { email: "b@test.com" } } },
          { id: "s3", console_error_count: 10, recording_duration: 90, start_time: "2025-03-15T12:00:00Z", person: { properties: { email: "c@test.com" } } },
        ],
      },
    });

    await cmdErrorSessions();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.command).toBe("error-sessions");
    expect(printed.total_with_errors).toBe(2);
    expect(printed.sessions[0].console_errors).toBe(10);
    expect(printed.sessions[0].user).toBe("c@test.com");
  });

  it("handles anonymous users", async () => {
    axios.get.mockResolvedValue({
      data: {
        results: [
          { id: "s1", console_error_count: 3, recording_duration: 60, start_time: "2025-03-15T10:00:00Z", person: { properties: {} } },
        ],
      },
    });

    await cmdErrorSessions();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.sessions[0].user).toBe("anonymous");
  });
});

describe("cmdFullReport", () => {
  let consoleSpy;
  beforeEach(() => {
    jest.clearAllMocks();
    consoleSpy = jest.spyOn(console, "log").mockImplementation();
  });
  afterEach(() => consoleSpy.mockRestore());

  it("runs all queries in parallel and outputs comprehensive report", async () => {
    hogql.mockImplementation((sql) => {
      if (sql.includes("dau")) return Promise.resolve({ results: [[10, 50, 200]] });
      if (sql.includes("event, count()")) return Promise.resolve({ results: [["chat_message_sent", 100, 30]] });
      if (sql.includes("onboarding_started")) return Promise.resolve({ results: [[50, 20, 40, 15]] });
      if (sql.includes("last_week")) return Promise.resolve({ results: [[100, 80]] });
      if (sql.includes("chat_message_sent") && sql.includes("chatters")) return Promise.resolve({ results: [[200, 50, 30]] });
      return Promise.resolve({ results: [] });
    });
    getRetention.mockResolvedValue({
      results: [{ values: [{ count: 100 }, { count: 25 }] }],
    });

    await cmdFullReport();
    const printed = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(printed.command).toBe("full-report");
    expect(printed.active_users).toBeDefined();
    expect(printed.retention).toBeDefined();
    expect(printed.features).toBeDefined();
    expect(printed.onboarding).toBeDefined();
    expect(printed.churn).toBeDefined();
    expect(printed.chat).toBeDefined();
  });
});
