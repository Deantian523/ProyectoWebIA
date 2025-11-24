import React, { useState, useRef, useEffect } from 'react';
import { sendMessage } from '../../api/chatService';

const SYSTEM_PROMPT = 'Eres un asistente útil para la aplicación.';

export default function Chatbot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, open]);

  async function handleSend() {
    const text = input?.trim();
    if (!text) return;
    const userMsg = { role: 'user', content: text };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput('');
    setLoading(true);
    try {
      const msgToSend = [
        { role: 'system', content: SYSTEM_PROMPT },
        ...next,
      ];
      const data = await sendMessage(msgToSend);
      // respuesta estándar de chat completions
      const assistant = data?.choices?.[0]?.message || { role: 'assistant', content: 'No hay respuesta.' };
      setMessages(prev => [...prev, assistant]);
    } catch (err) {
      console.error('Chat error', err);
      const message = err?.message || String(err) || 'Error: no se pudo obtener respuesta.';
      setMessages(prev => [...prev, { role: 'assistant', content: `Error: ${message}` }]);
    } finally {
      setLoading(false);
    }
  }

  function onKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <>
      <button
        aria-label="Abrir chat"
        onClick={() => setOpen(v => !v)}
        className="fixed right-6 bottom-6 z-[999] bg-indigo-600 text-white rounded-full w-14 h-14 shadow-lg flex items-center justify-center"
      >
        💬
      </button>

      {open && (
        <div className="fixed right-6 bottom-20 z-[999] w-80 h-96 bg-white border border-gray-200 rounded-lg shadow-lg flex flex-col">
          <div className="px-3 py-2 border-b border-gray-100 font-semibold">Asistente</div>
          <div ref={scrollRef} className="flex-1 p-3 overflow-y-auto text-sm">
            {messages.map((m, i) => (
              <div key={i} className={`mb-2 flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`${m.role === 'user' ? 'bg-indigo-50 text-right' : 'bg-gray-100 text-left'} max-w-[85%] p-2 rounded-md`}> 
                  {m.content}
                </div>
              </div>
            ))}
          </div>

          <div className="p-2 border-t border-gray-100">
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Escribe un mensaje... (Enter para enviar)"
              className="w-full resize-none h-16 p-2 rounded-md border border-gray-200"
              disabled={loading}
            />
            <div className="mt-2 flex justify-end">
              <button onClick={() => setOpen(false)} className="mr-2 text-sm text-gray-600">Cerrar</button>
              <button onClick={handleSend} disabled={loading} className="bg-indigo-600 text-white px-3 py-1 rounded-md text-sm">
                {loading ? '...' : 'Enviar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
