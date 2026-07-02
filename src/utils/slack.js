/**
 * Shared Slack message utilities for commands.
 *
 * Extracts the duplicated "loading → fetch → update" pattern used by
 * /metrics and /report slash commands.
 */

const { fetchAndFormat } = require("../codex/formatter");

/**
 * Parse command text into normalized lowercase tokens.
 *
 * @param {string} text - Raw command text from Slack
 * @returns {string[]} Array of lowercase tokens
 */
function parseCommandArgs(text) {
  return (text || "").trim().toLowerCase().split(/\s+/);
}

/**
 * Execute a report command, handling both shared (channel) and ephemeral (respond) modes.
 *
 * Shared mode: posts a loading message to the channel, then updates it with the result.
 * Ephemeral mode: responds with loading text, then replaces with the result.
 *
 * @param {object} options
 * @param {string} options.queryCmd - Query tool command (e.g. "retention", "full-report")
 * @param {string} options.label - Human-readable report label
 * @param {boolean} options.isShared - Whether the result should be visible to the channel
 * @param {object} options.client - Slack WebClient instance
 * @param {string} options.channelId - Channel to post to (for shared mode)
 * @param {Function} options.respond - Slack respond function (for ephemeral mode)
 * @param {string} [options.loadingText] - Custom loading message (defaults to "Generating <label>...")
 */
async function executeReport({ queryCmd, label, isShared, client, channelId, respond, loadingText }) {
  const loading = loadingText || `Generating ${label.toLowerCase()}...`;

  if (isShared) {
    const msg = await client.chat.postMessage({
      token: process.env.SLACK_BOT_TOKEN,
      channel: channelId,
      text: loading,
    });

    const { text } = await fetchAndFormat(queryCmd, label);

    await client.chat.update({
      token: process.env.SLACK_BOT_TOKEN,
      channel: channelId,
      ts: msg.ts,
      text,
    });
  } else {
    await respond(loading);
    const { text } = await fetchAndFormat(queryCmd, label);
    await respond({ text, replace_original: true });
  }
}

module.exports = { parseCommandArgs, executeReport };
