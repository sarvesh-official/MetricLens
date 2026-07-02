jest.mock("../src/codex/formatter");
jest.mock("../src/codex/runner");

const { pickLoadingText, replaceLoading } = require("../src/events/index");

describe("pickLoadingText", () => {
  it("returns retention-related text for retention keywords", () => {
    expect(pickLoadingText("how is retention")).toBe("Checking who came back");
    expect(pickLoadingText("are users coming back")).toBe("Checking who came back");
  });

  it("returns churn-related text for churn keywords", () => {
    expect(pickLoadingText("who churned")).toBe("Looking for missing users");
    expect(pickLoadingText("who left the app")).toBe("Looking for missing users");
    expect(pickLoadingText("users who stopped")).toBe("Looking for missing users");
  });

  it("returns active-user text for active keywords", () => {
    expect(pickLoadingText("active users")).toBe("Counting active users");
    expect(pickLoadingText("dau stats")).toBe("Counting active users");
    expect(pickLoadingText("how many users do we have")).toBe("Counting active users");
  });

  it("returns feature text for feature keywords", () => {
    expect(pickLoadingText("feature usage")).toBe("Checking feature usage");
    expect(pickLoadingText("what are people using")).toBe("Checking feature usage");
  });

  it("returns onboarding text for onboarding keywords", () => {
    expect(pickLoadingText("onboarding funnel")).toBe("Checking the onboarding funnel");
    expect(pickLoadingText("signup rate")).toBe("Checking the onboarding funnel");
  });

  it("returns page text for page keywords", () => {
    expect(pickLoadingText("top pages")).toBe("Finding the most popular pages");
    expect(pickLoadingText("traffic analysis")).toBe("Finding the most popular pages");
    expect(pickLoadingText("most visited")).toBe("Finding the most popular pages");
  });

  it("returns geography text for country keywords", () => {
    expect(pickLoadingText("users by country")).toBe("Mapping out your users");
    expect(pickLoadingText("where are users from")).toBe("Mapping out your users");
    expect(pickLoadingText("geography breakdown")).toBe("Mapping out your users");
  });

  it("returns device text for device keywords", () => {
    expect(pickLoadingText("device breakdown")).toBe("Checking devices and browsers");
    expect(pickLoadingText("mobile devices")).toBe("Checking devices and browsers");
    expect(pickLoadingText("browser stats")).toBe("Checking devices and browsers");
  });

  it("returns chat text for chat keywords", () => {
    expect(pickLoadingText("chat engagement")).toBe("Analyzing chat activity");
    expect(pickLoadingText("message stats")).toBe("Analyzing chat activity");
    expect(pickLoadingText("conversation data")).toBe("Analyzing chat activity");
  });

  it("returns compare text for comparison keywords", () => {
    expect(pickLoadingText("compare weeks")).toBe("Comparing the numbers");
    expect(pickLoadingText("this vs last week")).toBe("Comparing the numbers");
    expect(pickLoadingText("last week stats")).toBe("Comparing the numbers");
  });

  it("returns overview text for summary keywords", () => {
    expect(pickLoadingText("full overview")).toBe("Pulling together an overview");
    expect(pickLoadingText("how are we doing")).toBe("Pulling together an overview");
    expect(pickLoadingText("give me a summary")).toBe("Pulling together an overview");
  });

  it("returns a random message for unrecognized text", () => {
    const randomMessages = [
      "Digging into the data",
      "Crunching the numbers",
      "Asking PostHog nicely",
      "Fetching your insights",
      "Running the analysis",
      "Querying the data warehouse",
      "On it — pulling the numbers",
      "Looking into it",
      "Gathering the metrics",
      "Let me check the data",
    ];
    const result = pickLoadingText("xyzabc123");
    expect(randomMessages).toContain(result);
  });
});

describe("replaceLoading", () => {
  let mockClient;
  let mockLoading;

  beforeEach(() => {
    mockClient = {
      chat: {
        update: jest.fn().mockResolvedValue({}),
        postMessage: jest.fn().mockResolvedValue({}),
      },
    };
    mockLoading = {
      ts: "1234567890.123456",
      stop: jest.fn(),
    };
    process.env.SLACK_BOT_TOKEN = "xoxb-test-token";
  });

  afterEach(() => {
    delete process.env.SLACK_BOT_TOKEN;
  });

  it("stops the loading animation", async () => {
    await replaceLoading(mockClient, "C123", mockLoading, "Done!");
    expect(mockLoading.stop).toHaveBeenCalled();
  });

  it("updates the message with string content", async () => {
    await replaceLoading(mockClient, "C123", mockLoading, "Results here");
    expect(mockClient.chat.update).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: "C123",
        ts: "1234567890.123456",
        text: "Results here",
      })
    );
  });

  it("updates the message with object content (text + blocks)", async () => {
    const content = {
      text: "Summary",
      blocks: [{ type: "section", text: { type: "mrkdwn", text: "hello" } }],
    };
    await replaceLoading(mockClient, "C123", mockLoading, content);
    expect(mockClient.chat.update).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "Summary",
        blocks: content.blocks,
      })
    );
  });

  it("falls back to postMessage when update fails", async () => {
    jest.spyOn(console, "error").mockImplementation();
    mockClient.chat.update.mockRejectedValue(new Error("channel_not_found"));
    await replaceLoading(mockClient, "C123", mockLoading, "Fallback text");
    console.error.mockRestore();
    expect(mockClient.chat.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: "C123",
        text: "Fallback text",
      })
    );
  });
});
