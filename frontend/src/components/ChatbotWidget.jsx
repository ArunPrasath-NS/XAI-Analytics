import React, { useState, useRef, useEffect } from 'react';
import { 
  MessageSquare, Sparkles, X, Send, Bot, User, 
  RefreshCw, ChevronDown, Maximize2, Minimize2, 
  Lightbulb, ExternalLink, Database, Cpu 
} from 'lucide-react';
import { chatbotAPI } from '../services/api';
import { useApp } from '../context/AppContext';
import { Link } from 'react-router-dom';

export default function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      sender: 'ai',
      text: "👋 Hi! I am your **XAI Analytics Copilot**. I have real-time access to your datasets, trained models, SHAP explanations, and decision rules. How can I assist your analysis today?",
      suggestions: [
        "Which model performed best?",
        "Summarize active dataset",
        "What features drive predictions?",
        "Connect data to Power BI"
      ],
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const { selectedDatasetId, selectedModelId } = useApp();
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleSend = async (textToSend = null) => {
    const text = textToSend || inputMessage;
    if (!text.trim() || loading) return;

    const userMsg = {
      sender: 'user',
      text: text.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInputMessage('');
    setLoading(true);

    try {
      const res = await chatbotAPI.query({
        message: text.trim(),
        dataset_id: selectedDatasetId,
        model_id: selectedModelId
      });

      const aiMsg = {
        sender: 'ai',
        text: res.data.reply,
        suggestions: res.data.suggestions || [],
        intent: res.data.intent,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setMessages(prev => [...prev, aiMsg]);
    } catch (err) {
      console.error(err);
      const errorMsg = {
        sender: 'ai',
        text: "I encountered a problem connecting to the analytics engine. Please ensure your backend is online and try again.",
        suggestions: ["Check backend status", "Summarize active dataset"],
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const renderFormattedText = (text) => {
    // Simple markdown parser for bold, code, lists, and linebreaks
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      // Bold
      let formatted = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      // Code tags
      formatted = formatted.replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[11px] font-mono">$1</code>');
      
      if (line.startsWith('### ')) {
        return <h4 key={idx} className="font-bold text-sm text-blue-600 dark:text-blue-400 mt-2 mb-1" dangerouslySetInnerHTML={{ __html: formatted.replace('### ', '') }} />;
      }
      if (line.startsWith('- ')) {
        return <li key={idx} className="ml-4 list-disc text-xs" dangerouslySetInnerHTML={{ __html: formatted.replace('- ', '') }} />;
      }
      if (line.trim() === '') {
        return <div key={idx} className="h-1.5" />;
      }
      return <p key={idx} className="text-xs leading-relaxed" dangerouslySetInnerHTML={{ __html: formatted }} />;
    });
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {/* Floating Toggle Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="group relative flex items-center gap-2.5 px-4 py-3 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold text-xs shadow-xl shadow-blue-500/25 hover:shadow-blue-500/40 hover:scale-105 transition-all duration-200"
          title="Open Explainable AI Copilot Chatbot"
        >
          <div className="relative">
            <Sparkles className="w-5 h-5 text-amber-300 animate-spin-slow" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-indigo-600 animate-pulse"></span>
          </div>
          <span>AI Copilot</span>
          <span className="hidden group-hover:inline text-[11px] text-blue-100 font-normal">
            &bull; Chat with data
          </span>
        </button>
      )}

      {/* Expanded Chat Drawer */}
      {isOpen && (
        <div 
          className={`flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl transition-all duration-200 overflow-hidden ${
            isExpanded ? 'w-[90vw] md:w-[650px] h-[80vh]' : 'w-[92vw] sm:w-[420px] h-[560px]'
          }`}
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          {/* Header */}
          <div 
            className="px-4 py-3 border-b flex items-center justify-between"
            style={{ backgroundColor: 'var(--bg-header)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-sm">
                <Sparkles className="w-4 h-4 text-amber-300" />
              </div>
              <div>
                <h3 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5 leading-tight">
                  XAI Analytics Copilot
                  <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950 px-1.5 py-0.2 rounded-full border border-emerald-200 dark:border-emerald-800">
                    Online
                  </span>
                </h3>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Grounding: {selectedDatasetId ? `Dataset #${selectedDatasetId}` : 'Active Data'} &bull; {selectedModelId ? `Model #${selectedModelId}` : 'AutoML'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 text-slate-400">
              <Link
                to="/copilot"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 transition"
                title="Open Fullscreen Studio"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 transition"
                title={isExpanded ? 'Restore size' : 'Expand window'}
              >
                {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((m, idx) => (
              <div 
                key={idx} 
                className={`flex gap-2.5 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.sender === 'ai' && (
                  <div className="w-6 h-6 rounded-md bg-blue-600 text-white flex items-center justify-center flex-shrink-0 text-[11px] font-bold shadow-sm mt-0.5">
                    AI
                  </div>
                )}

                <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs shadow-sm ${
                  m.sender === 'user'
                    ? 'bg-blue-600 text-white rounded-br-none'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 rounded-bl-none border border-slate-200/60 dark:border-slate-700/60'
                }`}>
                  <div className="space-y-1">
                    {renderFormattedText(m.text)}
                  </div>

                  {/* Suggestion Chips */}
                  {m.suggestions && m.suggestions.length > 0 && (
                    <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-700/60 space-y-1.5">
                      <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                        <Lightbulb className="w-3 h-3 text-amber-500" /> Suggested Queries
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {m.suggestions.map((s, sIdx) => (
                          <button
                            key={sIdx}
                            onClick={() => handleSend(s)}
                            className="px-2 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-blue-600 dark:text-blue-400 text-[11px] font-medium transition shadow-2xs hover:scale-[1.02]"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <span className={`block text-[9px] mt-1 text-right ${m.sender === 'user' ? 'text-blue-200' : 'text-slate-400'}`}>
                    {m.time}
                  </span>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-slate-500 text-xs pl-8">
                <div className="flex gap-1">
                  <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce"></span>
                  <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce [animation-delay:0.2s]"></span>
                  <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce [animation-delay:0.4s]"></span>
                </div>
                <span>Analyzing data context & computing reasoning...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Footer Input Bar */}
          <div 
            className="p-3 border-t flex items-center gap-2"
            style={{ backgroundColor: 'var(--bg-header)', borderColor: 'var(--border-subtle)' }}
          >
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Ask anything about your data, models, or XAI..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 placeholder-slate-400"
            />
            <button
              onClick={() => handleSend()}
              disabled={loading || !inputMessage.trim()}
              className="p-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white shadow-md transition flex-shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
