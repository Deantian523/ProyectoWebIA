// Simplified client-side service: send conversation to the serverless proxy `/api/gemini`.
const DIRECT_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const DEFAULT_MODEL = import.meta.env.VITE_GEMINI_MODEL || 'gemini-2.5-flash';
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8080';

// Obtener contexto del backend de forma segura
async function getChatContext() {
  try {
    const res = await fetch(`${BACKEND_URL}/api/chat/context`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) {
      console.warn(`Backend context error ${res.status}`);
      return null;
    }
    return await res.json();
  } catch (err) {
    console.warn('No se pudo obtener contexto del backend:', err);
    return null;
  }
}

async function callProxy(messages, options = {}) {
  const res = await fetch('/api/gemini', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, options }),
  });
  if (!res.ok) {
    const t = await res.text();
    const err = new Error(`/api/gemini error ${res.status}: ${t}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

async function callGeminiDirect(messages, options = {}) {
  if (!DIRECT_KEY) throw new Error('VITE_GEMINI_API_KEY not configured for direct calls');

  // Extract system message and prepend to first user message (v1 REST doesn't support system_instruction)
  const systemMsg = messages.find(m => m.role === 'system')?.content || '';
  const userMessages = messages.filter(m => m.role !== 'system');
  
  let contents = userMessages.map(m => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: [{ text: m.content }],
  }));
  
  if (systemMsg && contents.length > 0 && contents[0].role === 'user') {
    contents[0].parts[0].text = `${systemMsg}\n\n${contents[0].parts[0].text}`;
  } else if (systemMsg && contents.length === 0) {
    contents = [{ role: 'user', parts: [{ text: systemMsg }] }];
  }

  const body = {
    contents,
    generationConfig: {
      temperature: options.temperature ?? 0.2,
      maxOutputTokens: options.max_tokens ?? 700,
    },
  };

  const url = `https://generativelanguage.googleapis.com/v1/models/${DEFAULT_MODEL}:generateContent?key=${DIRECT_KEY}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Gemini direct error ${res.status}: ${t}`);
  }
  const data = await res.json();
  // v1 returns: { candidates: [{ content: { parts: [{ text: "..." }] } }] }
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || JSON.stringify(data);
  return { choices: [{ message: { role: 'assistant', content: text } }], raw: data };
}

export async function sendMessage(messages, options = {}) {
  // Obtener contexto del backend para enriquecer el prompt
  const context = await getChatContext();
  
  // Si hay contexto, enriquecemos el system prompt
  let enrichedMessages = [...messages];
  if (context && context.resumen) {
    const systemMsgIndex = enrichedMessages.findIndex(m => m.role === 'system');
    if (systemMsgIndex !== -1) {
      enrichedMessages[systemMsgIndex] = {
        ...enrichedMessages[systemMsgIndex],
        content: enrichedMessages[systemMsgIndex].content + `\n\nContexto del sistema: ${context.resumen}`,
      };
    }
  }

  try {
    return await callProxy(enrichedMessages, options);
  } catch (err) {
    // If proxy returns 404 (not found), try direct call (development fallback)
    if (err?.status === 404 && DIRECT_KEY) {
      return await callGeminiDirect(enrichedMessages, options);
    }
    // If proxy not found but we have direct key, also try fallback
    if (err?.message && err.message.includes('404') && DIRECT_KEY) {
      return await callGeminiDirect(enrichedMessages, options);
    }
    throw err;
  }
}

export default { sendMessage };
