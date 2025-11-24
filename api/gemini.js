// Serverless proxy for Gemini using the official Node client `@google/genai`.
// This function runs on the server (Vercel or similar). Set `GEMINI_API_KEY` in your
// deployment environment variables (do NOT expose it to the client).

import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({ error: 'GEMINI_API_KEY not configured on server' });
  }

  const { messages = [], options = {} } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'Missing messages' });
  }

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  // Convert conversation messages to a single prompt (simple approach)
  const prompt = messages.map(m => `${m.role}: ${m.content}`).join('\n');

  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      // you can pass additional options here if the client supports them
    });

    // The official client returns an object with `text` or similar
    const text = response?.text ?? JSON.stringify(response);

    return res.status(200).json({ choices: [{ message: { role: 'assistant', content: text } }], raw: response });
  } catch (err) {
    console.error('Gemini proxy error', err);
    return res.status(500).json({ error: 'Gemini proxy failed', details: String(err) });
  }
}
