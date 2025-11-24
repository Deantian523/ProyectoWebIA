// Deprecated client-side Gemini wrapper.
// The project now uses a server-side proxy at `/api/gemini` which runs the
// official `@google/genai` client. Call that endpoint instead.

export async function sendMessageGemini() {
  throw new Error('sendMessageGemini() is deprecated. Use /api/gemini server proxy instead.');
}

export default { sendMessageGemini };
