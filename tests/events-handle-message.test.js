jest.mock("../src/codex/formatter");
jest.mock("../src/codex/runner");

const { handleMessage, registerEvents } = require("../src/events/index");
const { fetchAndFormat } = require("../src/codex/formatter");
const { runCodex, isCodexAvailable } = require("../src/codex/runner");

describe("handleMessage", () => {
  let mockClient;
  let mockSay;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    mockClient = {
      chat: {
        postMessage: jest.fn().mockResolvedValue({ ts: "123" }),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    mockSay = jest.fn().mockResolvedValue({});
  });

  afterEach(() => {
    delete process.env.SLACK_BOT_TOKEN;
  });

  it("responds with help when message contains 'help'", async () => {
    await handleMessage("help", "C123", mockClient, mockSay);
    expect(mockSay).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "Here's what I can do:",
        blocks: expect.any(Array),
      })
    );
  });

  it("generates daily report for 'daily' keyword", async () => {
    fetchAndFormat.mockResolvedValue({ text: "Daily report data" });

    await handleMessage("daily", "C123", mockClient, mockSay);
    expect(fetchAndFormat).toHaveBeenCalledWith("retention", "Daily Retention Report");
    expect(mockClient.chat.update).toHaveBeenCalledWith(
      expect.objectContaining({ text: "Daily report data" })
    );
  });

  it("generates daily report for 'yesterday' keyword", async () => {
    fetchAndFormat.mockResolvedValue({ text: "Yesterday data" });

    await handleMessage("yesterday", "C123", mockClient, mockSay);
    expect(fetchAndFormat).toHaveBeenCalledWith("retention", "Daily Retention Report");
  });

  it("generates daily report for 'today' keyword", async () => {
    fetchAndFormat.mockResolvedValue({ text: "Today data" });

    await handleMessage("today", "C123", mockClient, mockSay);
    expect(fetchAndFormat).toHaveBeenCalledWith("retention", "Daily Retention Report");
  });

  it("generates weekly report for 'weekly' keyword", async () => {
    fetchAndFormat.mockResolvedValue({ text: "Weekly report data" });

    await handleMessage("weekly", "C123", mockClient, mockSay);
    expect(fetchAndFormat).toHaveBeenCalledWith("compare-weeks", "Weekly Comparison Report");
  });

  it("generates weekly report for 'week' keyword", async () => {
    fetchAndFormat.mockResolvedValue({ text: "Week data" });

    await handleMessage("week", "C123", mockClient, mockSay);
    expect(fetchAndFormat).toHaveBeenCalledWith("compare-weeks", "Weekly Comparison Report");
  });

  it("uses Codex for natural language queries when available", async () => {
    isCodexAvailable.mockResolvedValue(true);
    runCodex.mockResolvedValue("There are 500 active users today.");

    await handleMessage("how many users?", "C123", mockClient, mockSay);
    expect(runCodex).toHaveBeenCalled();
    expect(mockClient.chat.update).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "There are 500 active users today.",
      })
    );
  });

  it("converts markdown bold to Slack bold in Codex responses", async () => {
    isCodexAvailable.mockResolvedValue(true);
    runCodex.mockResolvedValue("**500 users** are active");

    await handleMessage("how many users?", "C123", mockClient, mockSay);
    expect(mockClient.chat.update).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "*500 users* are active",
      })
    );
  });

  it("shows error message when Codex fails", async () => {
    jest.spyOn(console, "error").mockImplementation();
    isCodexAvailable.mockResolvedValue(true);
    runCodex.mockRejectedValue(new Error("Codex timeout"));

    await handleMessage("complex query", "C123", mockClient, mockSay);
    expect(mockClient.chat.update).toHaveBeenCalledWith(
      expect.objectContaining({
        text: expect.stringContaining("Codex timeout"),
      })
    );
    console.error.mockRestore();
  });

  it("shows fallback message when Codex is not available", async () => {
    isCodexAvailable.mockResolvedValue(false);

    await handleMessage("some question", "C123", mockClient, mockSay);
    expect(mockSay).toHaveBeenCalledWith(
      expect.stringContaining("try `daily` or `weekly`")
    );
  });
});

describe("registerEvents", () => {
  it("registers app_mention and message event handlers", () => {
    const mockApp = {
      event: jest.fn(),
    };

    registerEvents(mockApp);
    expect(mockApp.event).toHaveBeenCalledWith("app_mention", expect.any(Function));
    expect(mockApp.event).toHaveBeenCalledWith("message", expect.any(Function));
  });
});
