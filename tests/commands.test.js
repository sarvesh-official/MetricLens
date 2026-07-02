jest.mock("../src/codex/formatter");

const { registerCommands } = require("../src/commands/index");
const { fetchAndFormat } = require("../src/codex/formatter");

describe("registerCommands", () => {
  let mockApp;
  let commandHandlers;

  beforeEach(() => {
    jest.clearAllMocks();
    commandHandlers = {};
    process.env.SLACK_BOT_TOKEN = "xoxb-test";

    mockApp = {
      command: jest.fn((name, handler) => {
        commandHandlers[name] = handler;
      }),
    };

    registerCommands(mockApp);
  });

  afterEach(() => {
    delete process.env.SLACK_BOT_TOKEN;
  });

  it("registers /help, /report, and /metrics commands", () => {
    expect(mockApp.command).toHaveBeenCalledWith("/help", expect.any(Function));
    expect(mockApp.command).toHaveBeenCalledWith("/report", expect.any(Function));
    expect(mockApp.command).toHaveBeenCalledWith("/metrics", expect.any(Function));
  });

  describe("/help", () => {
    it("responds with help blocks", async () => {
      const ack = jest.fn();
      const respond = jest.fn();

      await commandHandlers["/help"]({ ack, respond });

      expect(ack).toHaveBeenCalled();
      expect(respond).toHaveBeenCalledWith(
        expect.objectContaining({
          text: "PostHog Metrics Bot — Commands",
          blocks: expect.arrayContaining([
            expect.objectContaining({ type: "header" }),
          ]),
        })
      );
    });
  });

  describe("/metrics", () => {
    it("generates daily report by default (ephemeral)", async () => {
      fetchAndFormat.mockResolvedValue({ text: "Daily retention data" });

      const ack = jest.fn();
      const respond = jest.fn();
      const client = { chat: { postMessage: jest.fn(), update: jest.fn() } };

      await commandHandlers["/metrics"]({
        command: { text: "", channel_id: "C123" },
        ack,
        respond,
        client,
      });

      expect(ack).toHaveBeenCalled();
      expect(fetchAndFormat).toHaveBeenCalledWith("retention", "Daily Retention Report");
      expect(respond).toHaveBeenCalledWith(
        expect.objectContaining({ text: "Daily retention data", replace_original: true })
      );
    });

    it("generates weekly report when 'weekly' is in text", async () => {
      fetchAndFormat.mockResolvedValue({ text: "Weekly data" });

      const ack = jest.fn();
      const respond = jest.fn();
      const client = { chat: { postMessage: jest.fn(), update: jest.fn() } };

      await commandHandlers["/metrics"]({
        command: { text: "weekly", channel_id: "C123" },
        ack,
        respond,
        client,
      });

      expect(fetchAndFormat).toHaveBeenCalledWith("compare-weeks", "Weekly Comparison Report");
    });

    it("posts shared report to channel when 'share' is in text", async () => {
      fetchAndFormat.mockResolvedValue({ text: "Shared report" });

      const ack = jest.fn();
      const respond = jest.fn();
      const client = {
        chat: {
          postMessage: jest.fn().mockResolvedValue({ ts: "msg_ts" }),
          update: jest.fn().mockResolvedValue({}),
        },
      };

      await commandHandlers["/metrics"]({
        command: { text: "share", channel_id: "C123" },
        ack,
        respond,
        client,
      });

      expect(client.chat.postMessage).toHaveBeenCalled();
      expect(client.chat.update).toHaveBeenCalledWith(
        expect.objectContaining({ text: "Shared report" })
      );
    });
  });

  describe("/report", () => {
    it("generates full report by default", async () => {
      fetchAndFormat.mockResolvedValue({ text: "Full report" });

      const ack = jest.fn();
      const respond = jest.fn();
      const client = { chat: { postMessage: jest.fn(), update: jest.fn() } };

      await commandHandlers["/report"]({
        command: { text: "", channel_id: "C123" },
        ack,
        respond,
        client,
      });

      expect(fetchAndFormat).toHaveBeenCalledWith("full-report", "Full Analytics Report");
    });

    it("generates churned report for 'churned' subcommand", async () => {
      fetchAndFormat.mockResolvedValue({ text: "Churned users" });

      const ack = jest.fn();
      const respond = jest.fn();
      const client = { chat: { postMessage: jest.fn(), update: jest.fn() } };

      await commandHandlers["/report"]({
        command: { text: "churned", channel_id: "C123" },
        ack,
        respond,
        client,
      });

      expect(fetchAndFormat).toHaveBeenCalledWith("churned-details", "Churned Users Report");
    });

    it("generates features report for 'features' subcommand", async () => {
      fetchAndFormat.mockResolvedValue({ text: "Feature data" });

      const ack = jest.fn();
      const respond = jest.fn();
      const client = { chat: { postMessage: jest.fn(), update: jest.fn() } };

      await commandHandlers["/report"]({
        command: { text: "features", channel_id: "C123" },
        ack,
        respond,
        client,
      });

      expect(fetchAndFormat).toHaveBeenCalledWith("features", "Feature Usage Report");
    });

    it("generates onboarding report for 'onboarding' subcommand", async () => {
      fetchAndFormat.mockResolvedValue({ text: "Onboarding data" });

      const ack = jest.fn();
      const respond = jest.fn();
      const client = { chat: { postMessage: jest.fn(), update: jest.fn() } };

      await commandHandlers["/report"]({
        command: { text: "onboarding", channel_id: "C123" },
        ack,
        respond,
        client,
      });

      expect(fetchAndFormat).toHaveBeenCalledWith("onboarding", "Onboarding Report");
    });

    it("generates chat engagement report for 'chat' subcommand", async () => {
      fetchAndFormat.mockResolvedValue({ text: "Chat data" });

      const ack = jest.fn();
      const respond = jest.fn();
      const client = { chat: { postMessage: jest.fn(), update: jest.fn() } };

      await commandHandlers["/report"]({
        command: { text: "chat", channel_id: "C123" },
        ack,
        respond,
        client,
      });

      expect(fetchAndFormat).toHaveBeenCalledWith("chat-engagement", "Chat Engagement Report");
    });

    it("handles 'usage' as alias for features", async () => {
      fetchAndFormat.mockResolvedValue({ text: "Usage data" });

      const ack = jest.fn();
      const respond = jest.fn();
      const client = { chat: { postMessage: jest.fn(), update: jest.fn() } };

      await commandHandlers["/report"]({
        command: { text: "usage", channel_id: "C123" },
        ack,
        respond,
        client,
      });

      expect(fetchAndFormat).toHaveBeenCalledWith("features", "Feature Usage Report");
    });

    it("handles 'churn' as alias for churned", async () => {
      fetchAndFormat.mockResolvedValue({ text: "Churn data" });

      const ack = jest.fn();
      const respond = jest.fn();
      const client = { chat: { postMessage: jest.fn(), update: jest.fn() } };

      await commandHandlers["/report"]({
        command: { text: "churn", channel_id: "C123" },
        ack,
        respond,
        client,
      });

      expect(fetchAndFormat).toHaveBeenCalledWith("churned-details", "Churned Users Report");
    });
  });
});
