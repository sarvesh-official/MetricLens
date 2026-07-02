// Set env vars before requiring the module
process.env.POSTHOG_HOST = "https://posthog.example.com";
process.env.POSTHOG_API_KEY = "phx_test_key";
process.env.POSTHOG_PROJECT_ID = "12345";

jest.mock("axios", () => {
  const mockInstance = {
    post: jest.fn(),
    get: jest.fn(),
  };
  return {
    create: jest.fn(() => mockInstance),
    __mockInstance: mockInstance,
  };
});

const axios = require("axios");
const { getRetention, getTrends, runQuery, hogql, getRecordings, replayUrl } = require("../src/posthog/client");

const mockAxios = axios.__mockInstance;

describe("PostHog client", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("replayUrl", () => {
    it("builds a replay URL from a session ID", () => {
      const url = replayUrl("session-abc-123");
      expect(url).toBe("https://posthog.example.com/project/12345/replay/session-abc-123");
    });

    it("handles special characters in session ID", () => {
      const url = replayUrl("sess_123-abc");
      expect(url).toContain("sess_123-abc");
    });
  });

  describe("runQuery", () => {
    it("posts query to PostHog API and returns data", async () => {
      mockAxios.post.mockResolvedValue({ data: { results: [1, 2, 3] } });

      const result = await runQuery({ kind: "TestQuery" });
      expect(result).toEqual({ results: [1, 2, 3] });
      expect(mockAxios.post).toHaveBeenCalledWith(
        "/projects/12345/query/",
        { query: { kind: "TestQuery" } }
      );
    });

    it("propagates API errors", async () => {
      mockAxios.post.mockRejectedValue(new Error("500 Internal Server Error"));
      await expect(runQuery({ kind: "TestQuery" })).rejects.toThrow("500 Internal Server Error");
    });
  });

  describe("getRetention", () => {
    it("sends a RetentionQuery with correct parameters", async () => {
      mockAxios.post.mockResolvedValue({ data: { results: [] } });

      await getRetention("2025-03-10", "2025-03-16");
      expect(mockAxios.post).toHaveBeenCalledWith(
        "/projects/12345/query/",
        {
          query: {
            kind: "RetentionQuery",
            retentionFilter: {
              retentionType: "retention_first_time",
              totalIntervals: 7,
              period: "Day",
            },
            dateRange: {
              date_from: "2025-03-10",
              date_to: "2025-03-16",
            },
          },
        }
      );
    });
  });

  describe("getTrends", () => {
    it("sends a TrendsQuery with default pageview event", async () => {
      mockAxios.post.mockResolvedValue({ data: { results: [] } });

      await getTrends("2025-03-10", "2025-03-16");
      expect(mockAxios.post).toHaveBeenCalledWith(
        "/projects/12345/query/",
        {
          query: {
            kind: "TrendsQuery",
            series: [{ kind: "EventsNode", event: "$pageview" }],
            dateRange: {
              date_from: "2025-03-10",
              date_to: "2025-03-16",
            },
          },
        }
      );
    });

    it("supports custom events", async () => {
      mockAxios.post.mockResolvedValue({ data: { results: [] } });

      await getTrends("2025-03-10", "2025-03-16", ["chat_message_sent", "lesson_accessed"]);
      const call = mockAxios.post.mock.calls[0];
      expect(call[1].query.series).toEqual([
        { kind: "EventsNode", event: "chat_message_sent" },
        { kind: "EventsNode", event: "lesson_accessed" },
      ]);
    });
  });

  describe("hogql", () => {
    it("sends a HogQLQuery with the given SQL", async () => {
      mockAxios.post.mockResolvedValue({ data: { results: [[42]] } });

      const result = await hogql("SELECT count() FROM events");
      expect(result).toEqual({ results: [[42]] });
      expect(mockAxios.post).toHaveBeenCalledWith(
        "/projects/12345/query/",
        { query: { kind: "HogQLQuery", query: "SELECT count() FROM events" } }
      );
    });
  });

  describe("getRecordings", () => {
    it("fetches session recordings", async () => {
      mockAxios.get.mockResolvedValue({
        data: { results: [{ id: "rec1" }] },
      });

      const result = await getRecordings("user@test.com", 3);
      expect(result).toEqual({ results: [{ id: "rec1" }] });
      expect(mockAxios.get).toHaveBeenCalledWith(
        "/projects/12345/session_recordings/",
        expect.objectContaining({
          params: { limit: 3, person_uuid: undefined },
        })
      );
    });

    it("uses default limit of 5", async () => {
      mockAxios.get.mockResolvedValue({ data: { results: [] } });

      await getRecordings("user@test.com");
      const call = mockAxios.get.mock.calls[0];
      expect(call[1].params.limit).toBe(5);
    });
  });
});
