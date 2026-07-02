/**
 * Shared formatting utilities for Slack messages.
 */

/**
 * Convert markdown formatting to Slack-compatible formatting.
 * - **bold** → *bold*
 * - # headings → removed
 *
 * @param {string} text - Markdown-formatted text
 * @returns {string} Slack-formatted text
 */
function markdownToSlack(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "*$1*")
    .replace(/^#+\s*/gm, "");
}

/**
 * Map raw PostHog event names to human-friendly display names.
 */
const EVENT_FRIENDLY_NAMES = {
  chat_message_sent: "Chat Messages",
  chat_session_started: "Chat Sessions Started",
  chat_session_ended: "Chat Sessions Ended",
  feature_canvas_opened: "Canvas Opened",
  feature_image_uploaded: "Image Uploads",
  feature_pdf_uploaded: "PDF Uploads",
  feature_voice_used: "Voice Feature",
  lesson_accessed: "Lessons Viewed",
  lesson_unlocked: "Lessons Unlocked",
  live_consult_ondemand_started: "Live Consultations",
  credits_deducted: "Credits Used",
};

/**
 * Get a human-friendly name for a PostHog event.
 *
 * @param {string} event - Raw event name (e.g. "chat_message_sent")
 * @returns {string} Friendly name (e.g. "Chat Messages"), or the original if unmapped
 */
function friendlyName(event) {
  return EVENT_FRIENDLY_NAMES[event] || event;
}

module.exports = { markdownToSlack, friendlyName, EVENT_FRIENDLY_NAMES };
