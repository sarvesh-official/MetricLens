const childProcess = require("child_process");
const fs = require("fs");
const path = require("path");

jest.mock("child_process");

const { runCodex, isCodexAvailable } = require("../src/codex/runner");

describe("isCodexAvailable", () => {
  it("returns true when codex CLI is installed", async () => {
    childProcess.exec.mockImplementation((cmd, callback) => {
      callback(null, "1.0.0", "");
    });

    const result = await isCodexAvailable();
    expect(result).toBe(true);
    expect(childProcess.exec).toHaveBeenCalledWith("codex --version", expect.any(Function));
  });

  it("returns false when codex CLI is not installed", async () => {
    childProcess.exec.mockImplementation((cmd, callback) => {
      callback(new Error("command not found"));
    });

    const result = await isCodexAvailable();
    expect(result).toBe(false);
  });
});

describe("runCodex", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Mock fs.readFileSync for system prompt
    jest.spyOn(fs, "readFileSync").mockReturnValue("You are a helpful assistant.");
    jest.spyOn(fs, "writeFileSync").mockImplementation(() => {});
    jest.spyOn(fs, "existsSync").mockReturnValue(false);
    jest.spyOn(fs, "unlinkSync").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("resolves with output file content when available", async () => {
    fs.existsSync.mockImplementation((p) => p.includes("codex-response"));
    fs.readFileSync.mockImplementation((p) => {
      if (p.includes("codex-response")) return "  Formatted output  ";
      return "You are a helpful assistant.";
    });

    childProcess.exec.mockImplementation((cmd, opts, callback) => {
      callback(null, "", "");
    });

    const result = await runCodex("How many users?");
    expect(result).toBe("Formatted output");
  });

  it("falls back to stdout when output file is empty", async () => {
    fs.existsSync.mockReturnValue(false);

    childProcess.exec.mockImplementation((cmd, opts, callback) => {
      callback(null, "stdout response", "");
    });

    const result = await runCodex("test prompt");
    expect(result).toBe("stdout response");
  });

  it("rejects with timeout error when process is killed", async () => {
    fs.existsSync.mockReturnValue(false);

    childProcess.exec.mockImplementation((cmd, opts, callback) => {
      const error = new Error("TIMEOUT");
      error.killed = true;
      callback(error, "", "");
    });

    await expect(runCodex("complex query")).rejects.toThrow("Codex timed out");
  });

  it("resolves with output even if exec returns an error", async () => {
    fs.existsSync.mockImplementation((p) => p.includes("codex-response"));
    fs.readFileSync.mockImplementation((p) => {
      if (p.includes("codex-response")) return "partial output";
      return "You are a helpful assistant.";
    });

    childProcess.exec.mockImplementation((cmd, opts, callback) => {
      callback(new Error("exit code 1"), "", "");
    });

    const result = await runCodex("test");
    expect(result).toBe("partial output");
  });

  it("rejects when exec fails and no output is available", async () => {
    fs.existsSync.mockReturnValue(false);

    childProcess.exec.mockImplementation((cmd, opts, callback) => {
      callback(new Error("Codex crashed"), "", "");
    });

    await expect(runCodex("test")).rejects.toThrow("Codex failed: Codex crashed");
  });

  it("rejects when both output file and stdout are empty", async () => {
    fs.existsSync.mockReturnValue(false);

    childProcess.exec.mockImplementation((cmd, opts, callback) => {
      callback(null, "", "");
    });

    await expect(runCodex("test")).rejects.toThrow("Codex returned an empty response");
  });

  it("cleans up temp files after execution", async () => {
    let createdFiles = [];
    fs.writeFileSync.mockImplementation((p) => createdFiles.push(p));
    fs.existsSync.mockImplementation((p) => {
      if (p.includes("codex-response")) return true;
      if (p.includes("codex-prompt")) return true;
      return false;
    });
    fs.readFileSync.mockImplementation((p) => {
      if (p.includes("codex-response")) return "output";
      return "You are a helpful assistant.";
    });

    childProcess.exec.mockImplementation((cmd, opts, callback) => {
      callback(null, "", "");
    });

    await runCodex("test");
    expect(fs.unlinkSync).toHaveBeenCalledTimes(2);
  });
});
