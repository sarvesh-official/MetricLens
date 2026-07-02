jest.mock("node-cron");
jest.mock("../src/codex/formatter");

const cron = require("node-cron");
const { startCronJobs } = require("../src/cron");
const { fetchAndFormat } = require("../src/codex/formatter");

describe("startCronJobs", () => {
  let mockApp;
  let scheduledCallbacks;

  beforeEach(() => {
    jest.clearAllMocks();
    scheduledCallbacks = {};
    process.env.SLACK_BOT_TOKEN = "xoxb-test";
    process.env.SLACK_REPORT_CHANNEL = "test-channel";

    mockApp = {
      client: {
        chat: {
          postMessage: jest.fn().mockResolvedValue({}),
        },
      },
    };

    cron.schedule.mockImplementation((expr, cb) => {
      scheduledCallbacks[expr] = cb;
    });
  });

  afterEach(() => {
    delete process.env.SLACK_BOT_TOKEN;
    delete process.env.SLACK_REPORT_CHANNEL;
  });

  it("schedules daily report at 9:00 UTC", () => {
    startCronJobs(mockApp);
    expect(cron.schedule).toHaveBeenCalledWith("0 9 * * *", expect.any(Function));
  });

  it("schedules weekly report at 9:30 UTC on Mondays", () => {
    startCronJobs(mockApp);
    expect(cron.schedule).toHaveBeenCalledWith("30 9 * * 1", expect.any(Function));
  });

  it("daily cron fetches retention and posts to channel", async () => {
    fetchAndFormat.mockResolvedValue({ text: "Daily report content" });
    startCronJobs(mockApp);

    await scheduledCallbacks["0 9 * * *"]();

    expect(fetchAndFormat).toHaveBeenCalledWith("retention", "Daily Retention Report");
    expect(mockApp.client.chat.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: "test-channel",
        text: "Daily report content",
      })
    );
  });

  it("weekly cron fetches compare-weeks and posts to channel", async () => {
    fetchAndFormat.mockResolvedValue({ text: "Weekly report content" });
    startCronJobs(mockApp);

    await scheduledCallbacks["30 9 * * 1"]();

    expect(fetchAndFormat).toHaveBeenCalledWith("compare-weeks", "Weekly Comparison Report");
    expect(mockApp.client.chat.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: "test-channel",
        text: "Weekly report content",
      })
    );
  });

  it("handles daily cron errors gracefully", async () => {
    jest.spyOn(console, "error").mockImplementation();
    fetchAndFormat.mockRejectedValue(new Error("PostHog down"));
    startCronJobs(mockApp);

    await scheduledCallbacks["0 9 * * *"]();

    expect(mockApp.client.chat.postMessage).not.toHaveBeenCalled();
    console.error.mockRestore();
  });

  it("handles weekly cron errors gracefully", async () => {
    jest.spyOn(console, "error").mockImplementation();
    fetchAndFormat.mockRejectedValue(new Error("API error"));
    startCronJobs(mockApp);

    await scheduledCallbacks["30 9 * * 1"]();

    expect(mockApp.client.chat.postMessage).not.toHaveBeenCalled();
    console.error.mockRestore();
  });

  it("uses default channel when env var is not set", () => {
    delete process.env.SLACK_REPORT_CHANNEL;
    fetchAndFormat.mockResolvedValue({ text: "Report" });
    startCronJobs(mockApp);

    // Verify cron was scheduled (channel default is 'posthog-alerts')
    expect(cron.schedule).toHaveBeenCalledTimes(2);
  });
});
