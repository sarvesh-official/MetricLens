// Mock dotenv before requiring query module
jest.mock("dotenv", () => ({ config: jest.fn() }));

// Mock posthog client and axios to prevent real API calls
jest.mock("../src/posthog/client", () => ({
  getRetention: jest.fn(),
  getTrends: jest.fn(),
  hogql: jest.fn(),
  replayUrl: jest.fn((id) => `https://posthog.example.com/replay/${id}`),
}));
jest.mock("axios");

const { getArg, avgRetention, friendlyName, output, printHelp } = require("../src/tools/query");

describe("getArg", () => {
  // getArg reads from process.argv.slice(2) via the module-level `args` variable.
  // Since `args` is captured at module load, we test the function signature directly.
  // The function takes (name, fallback) and searches the module-level args array.
  // We'll test it indirectly by verifying the fallback behavior.

  it("returns fallback when arg is not found", () => {
    // args is captured at require time (process.argv.slice(2))
    // In test context, there's no --from flag, so fallback should be used
    expect(getArg("--nonexistent", "default_value")).toBe("default_value");
  });

  it("returns fallback for undefined arg name", () => {
    expect(getArg("--missing-flag", "fallback")).toBe("fallback");
  });
});

describe("avgRetention", () => {
  it("calculates average retention from cohort data", () => {
    const data = {
      results: [
        { values: [{ count: 100 }, { count: 20 }] },
        { values: [{ count: 50 }, { count: 10 }] },
      ],
    };
    // First cohort: 20/100 = 20%, Second cohort: 10/50 = 20%
    expect(avgRetention(data)).toBe(20);
  });

  it("returns 0 for empty results", () => {
    expect(avgRetention({ results: [] })).toBe(0);
  });

  it("returns 0 for missing results", () => {
    expect(avgRetention({})).toBe(0);
  });

  it("skips cohorts with zero total users", () => {
    const data = {
      results: [
        { values: [{ count: 0 }, { count: 0 }] },
        { values: [{ count: 100 }, { count: 50 }] },
      ],
    };
    expect(avgRetention(data)).toBe(50);
  });

  it("handles cohorts with missing values", () => {
    const data = {
      results: [{ values: [{ count: 200 }, { count: 30 }] }],
    };
    expect(avgRetention(data)).toBe(15);
  });

  it("handles all-zero cohorts", () => {
    const data = {
      results: [
        { values: [{ count: 0 }, { count: 0 }] },
        { values: [{ count: 0 }, { count: 0 }] },
      ],
    };
    expect(avgRetention(data)).toBe(0);
  });
});

describe("friendlyName", () => {
  it("maps known event names to friendly names", () => {
    expect(friendlyName("chat_message_sent")).toBe("Chat Messages");
    expect(friendlyName("chat_session_started")).toBe("Chat Sessions Started");
    expect(friendlyName("chat_session_ended")).toBe("Chat Sessions Ended");
    expect(friendlyName("feature_canvas_opened")).toBe("Canvas Opened");
    expect(friendlyName("feature_image_uploaded")).toBe("Image Uploads");
    expect(friendlyName("feature_pdf_uploaded")).toBe("PDF Uploads");
    expect(friendlyName("feature_voice_used")).toBe("Voice Feature");
    expect(friendlyName("lesson_accessed")).toBe("Lessons Viewed");
    expect(friendlyName("lesson_unlocked")).toBe("Lessons Unlocked");
    expect(friendlyName("live_consult_ondemand_started")).toBe("Live Consultations");
    expect(friendlyName("credits_deducted")).toBe("Credits Used");
  });

  it("returns the original event name for unknown events", () => {
    expect(friendlyName("unknown_event")).toBe("unknown_event");
    expect(friendlyName("$pageview")).toBe("$pageview");
  });
});

describe("output", () => {
  it("prints JSON to console", () => {
    const spy = jest.spyOn(console, "log").mockImplementation();
    output({ test: true, value: 42 });
    expect(spy).toHaveBeenCalledWith(JSON.stringify({ test: true, value: 42 }, null, 2));
    spy.mockRestore();
  });
});

describe("printHelp", () => {
  it("prints help text to console", () => {
    const spy = jest.spyOn(console, "log").mockImplementation();
    printHelp();
    expect(spy).toHaveBeenCalled();
    const helpText = spy.mock.calls[0][0];
    expect(helpText).toContain("PostHog Query Tool");
    expect(helpText).toContain("retention");
    expect(helpText).toContain("trends");
    expect(helpText).toContain("compare-weeks");
    spy.mockRestore();
  });
});
