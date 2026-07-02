const childProcess = require("child_process");

jest.mock("child_process");

const { runQueryTool, fetchAndFormat } = require("../src/codex/formatter");

describe("runQueryTool", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("runs the query tool and returns cleaned output", async () => {
    childProcess.exec.mockImplementation((cmd, opts, callback) => {
      callback(null, '[dotenv][DEBUG] loaded\n{"command":"retention","from":"2025-03-10"}');
    });

    const result = await runQueryTool("retention");
    expect(result).toBe('{"command":"retention","from":"2025-03-10"}');
    expect(childProcess.exec).toHaveBeenCalledWith(
      "node src/tools/query.js retention",
      expect.objectContaining({ timeout: 30000 }),
      expect.any(Function)
    );
  });

  it("filters out dotenv log lines", async () => {
    childProcess.exec.mockImplementation((cmd, opts, callback) => {
      callback(null, '[dotenv][DEBUG] loaded env\n[dotenv][INFO] parsed\n{"data":true}');
    });

    const result = await runQueryTool("trends");
    expect(result).toBe('{"data":true}');
  });

  it("rejects when query tool fails", async () => {
    childProcess.exec.mockImplementation((cmd, opts, callback) => {
      callback(new Error("ENOENT"), "");
    });

    await expect(runQueryTool("bad-command")).rejects.toThrow("Query tool failed");
  });
});

describe("fetchAndFormat", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns fallback summary when Codex formatting fails", async () => {
    // runQueryTool succeeds with retention data
    childProcess.exec.mockImplementation((cmd, opts, callback) => {
      if (cmd.includes("query.js")) {
        callback(null, JSON.stringify({
          cohorts: [{ date: "2025-03-10", new_users: 50, day1_retention_pct: 10 }],
          from: "2025-03-10",
          to: "2025-03-16",
          average_day1_retention_pct: 10,
        }));
      } else {
        // Codex fails
        callback(new Error("codex not found"), "");
      }
    });

    const result = await fetchAndFormat("retention", "Daily Report");
    expect(result.isCodexFormatted).toBe(false);
    expect(result.text).toContain("Daily Report");
    expect(result.text).toContain("50 new users");
  });
});
