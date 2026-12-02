import React, { useState, useRef, useEffect } from 'react';
import { 
  Bot, Sparkles, Send, User, Lightbulb, Database, 
  Cpu, Eye, Compass, RefreshCw, BarChart2, ShieldCheck 
} from 'lucide-react';
import { chatbotAPI, datasetAPI, automlAPI } from '../services/api';
import { useApp } from '../context/AppContext';

export default function ChatbotPage() {
  const [messages, setMessages] = useState([
    {
      sender: 'ai',
      text: "👋 Welcome to the **Full-Screen AI Analytics Copilot Studio**!\n\nI have live telemetry into your workspace. You can ask me to:\n- Profile dataset distributions, skewness, and missing cells\n- Compare algorithm performance (Accuracy, ROC-AUC, F1-Score, RMSE)\n- Explain model reasoning via game-theoretic SHAP attributions & LIME rules\n- Generate operational business recommendations with risk priority classifications\n- Connect data pipelines into Power BI Desktop",
      suggestions: [
        "Which model is the best performer?",
        "Summarize active dataset",
        "What features drive predictions?",
        "How can we reduce churn risk?",
        "How to connect with Power BI"
      ],
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [datasets, setDatasets] = useState([]);
  const [models, setModels] = useState([]);

  const { selectedDatasetId, setSelectedDatasetId, selectedModelId, setSelectedModelId, notify } = useApp();
  const messagesEndRef = useRef(null);

  const fetchContext = async () => {
    try {
      const [dsRes, modRes] = await Promise.all([
        datasetAPI.list(),
        automlAPI.compare()
      ]);
      setDatasets(dsRes.data || []);
      setModels(modRes.data.models || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchContext();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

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
        text: "I encountered an error querying the analytics engine. Please ensure your backend server is online.",
        suggestions: ["Summarize active dataset", "Which model performed best?"],
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const renderFormattedText = (text) => {
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      let formatted = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      formatted = formatted.replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[11px] font-mono">$1</code>');
      
      if (line.startsWith('### ')) {
        return <h4 key={idx} className="font-bold text-sm text-blue-600 dark:text-blue-400 mt-2 mb-1" dangerouslySetInnerHTML={{ __html: formatted.replace('### ', '') }} />;
      }
      if (line.startsWith('- ')) {
        return <li key={idx} className="ml-4 list-disc text-xs" dangerouslySetInnerHTML={{ __html: formatted.replace('- ', '') }} />;
      }
      if (line.trim() === '') {
        return <div key={idx} className="h-2" />;
      }
      return <p key={idx} className="text-xs leading-relaxed" dangerouslySetInnerHTML={{ __html: formatted }} />;
    });
  };

  const activeDataset = datasets.find(d => d.id === selectedDatasetId) || datasets[0];
  const activeModel = models.find(m => m.model_id === selectedModelId) || models[0];

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-xs font-semibold mb-1.5">
            <Sparkles className="w-3.5 h-3.5 text-blue-500" /> Explainable AI Conversational Studio
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            XAI Analytics Copilot
          </h2>
          <p className="text-xs text-slate-500">
            Intelligent assistant powered by mathematical SHAP attributions, automated ML comparisons, and decision rules.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left 3 Cols: Conversation View */}
        <div className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex flex-col h-[700px] overflow-hidden">
          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.map((m, idx) => (
              <div 
                key={idx} 
                className={`flex gap-3 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.sender === 'ai' && (
                  <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center flex-shrink-0 text-xs font-bold shadow-sm mt-0.5">
                    AI
                  </div>
                )}

                <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs shadow-sm ${
                  m.sender === 'user'
                    ? 'bg-blue-600 text-white rounded-br-none'
                    : 'bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 rounded-bl-none border border-slate-200/60 dark:border-slate-700/60'
                }`}>
                  <div className="space-y-1">
                    {renderFormattedText(m.text)}
                  </div>

                  {/* Suggestion Chips */}
                  {m.suggestions && m.suggestions.length > 0 && (
                    <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-700/60 space-y-2">
                      <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                        <Lightbulb className="w-3 h-3 text-amber-500" /> Click to Ask
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {m.suggestions.map((s, sIdx) => (
                          <button
                            key={sIdx}
                            onClick={() => handleSend(s)}
                            className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-blue-600 dark:text-blue-400 text-[11px] font-medium transition shadow-2xs hover:scale-[1.02]"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <span className={`block text-[9px] mt-1.5 text-right ${m.sender === 'user' ? 'text-blue-200' : 'text-slate-400'}`}>
                    {m.time}
                  </span>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-slate-500 text-xs pl-11">
                <div className="flex gap-1">
                  <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce"></span>
                  <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce [animation-delay:0.2s]"></span>
                  <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce [animation-delay:0.4s]"></span>
                </div>
                <span>Synthesizing data insights and computing attributions...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Footer */}
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center gap-3">
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Ask questions about data hygiene, algorithm comparison, SHAP feature impact, or Power BI..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 placeholder-slate-400"
            />
            <button
              onClick={() => handleSend()}
              disabled={loading || !inputMessage.trim()}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold shadow-md transition flex items-center gap-1.5 flex-shrink-0"
            >
              <Send className="w-3.5 h-3.5" /> Send
            </button>
          </div>
        </div>

        {/* Right Col: Workspace Grounding Context Panel */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500" /> Active Grounding Context
            </h3>

            {/* Active Dataset */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs space-y-1.5">
              <span className="text-[10px] uppercase font-semibold text-slate-400 block">Dataset Grounded</span>
              <p className="font-bold text-slate-900 dark:text-white truncate">
                {activeDataset?.name || 'No dataset selected'}
              </p>
              {activeDataset && (
                <div className="flex items-center gap-3 text-[11px] text-slate-500 font-mono">
                  <span>{activeDataset.total_rows} rows</span>
                  <span>&bull;</span>
                  <span>{activeDataset.total_columns} cols</span>
                </div>
              )}
            </div>

            {/* Active Model */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs space-y-1.5">
              <span className="text-[10px] uppercase font-semibold text-slate-400 block">AutoML Model Grounded</span>
              <p className="font-bold text-slate-900 dark:text-white truncate">
                {activeModel?.model_name || 'No model selected'}
              </p>
              {activeModel && (
                <div className="flex items-center gap-2 text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">
                  <span>Algorithm: {activeModel.algorithm}</span>
                  {activeModel.is_best && <span className="text-amber-500 font-bold">★ Best</span>}
                </div>
              )}
            </div>

            {/* Quick Actions */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Quick Prompts</p>
              <div className="space-y-1.5">
                {[
                  "Which model is the best performer?",
                  "Summarize active dataset",
                  "What are the top SHAP drivers?",
                  "Recommend actions to reduce risk",
                  "How to connect Power BI feeds"
                ].map((prompt, pIdx) => (
                  <button
                    key={pIdx}
                    onClick={() => handleSend(prompt)}
                    className="w-full text-left p-2 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-blue-600 dark:hover:text-blue-400 text-[11px] font-medium transition"
                  >
                    &rarr; {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
