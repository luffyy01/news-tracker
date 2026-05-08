import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, X, Send, Trash2, Loader2, Bot, User } from 'lucide-react';
import { HfInference } from '@huggingface/inference';

const CHAT_STORAGE_KEY = 'athena_chat_history';

const Chatbot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);

  // Initialize HuggingFace
  const hf = new HfInference(import.meta.env.VITE_AI_TOKEN || '');

  useEffect(() => {
    const saved = localStorage.getItem(CHAT_STORAGE_KEY);
    if (saved) {
      setMessages(JSON.parse(saved));
    } else {
      setMessages([{
        role: 'assistant',
        content: 'Hello! I am Athena. I can answer questions about the live ISS tracking and the space news shown on your dashboard. What would you like to know?'
      }]);
    }
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    }
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  const getDashboardContext = () => {
    let contextStr = "You are Athena, an AI assistant for a space dashboard. You MUST ONLY answer questions based on the following provided dashboard data. If the user asks something not in this data, say 'I don't have information about that in my dashboard data.' Do NOT use outside knowledge.\n\n";

    // Get ISS Data
    const issStr = localStorage.getItem('athena_iss_data');
    if (issStr) {
      const iss = JSON.parse(issStr);
      contextStr += `ISS Current Location: Latitude ${iss.lat}, Longitude ${iss.lon}.\n`;
      contextStr += `ISS Current Speed: ${iss.speed} km/h.\n`;
      contextStr += `Nearest Place on Earth: ${iss.locationName}.\n\n`;
    }

    // Get Astronauts Data
    const astrosStr = localStorage.getItem('athena_astronauts');
    if (astrosStr) {
      const astros = JSON.parse(astrosStr);
      contextStr += `Number of Astronauts on ISS: ${astros.length}.\n`;
      contextStr += `Astronaut Names: ${astros.join(', ')}.\n\n`;
    }

    // Get News Data
    const newsStr = localStorage.getItem('athena_news_cache');
    if (newsStr) {
      const news = JSON.parse(newsStr);
      contextStr += `Total Latest News Articles: ${news.data.length}.\n`;
      news.data.forEach((item, i) => {
        contextStr += `Article ${i + 1}: Title: "${item.title}". Source: ${item.source?.name}. Description: "${item.description}".\n`;
      });
      contextStr += '\n';
    }

    return contextStr;
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    if (!input.trim() || isTyping) return;

    const userMessage = input.trim();
    setInput('');
    const newMessages = [...messages, { role: 'user', content: userMessage }];
    setMessages(newMessages);
    setIsTyping(true);

    try {
      const context = getDashboardContext();
      
      // Format prompt for Mistral Instruct
      // Format: <s>[INST] {instruction} [/INST] {output} </s>[INST] {instruction} [/INST]
      let prompt = `<s>[INST] ${context}\n\nUser Question: ${userMessage} [/INST]`;

      const response = await hf.textGeneration({
        model: 'mistralai/Mistral-7B-Instruct-v0.2',
        inputs: prompt,
        parameters: {
          max_new_tokens: 250,
          temperature: 0.1, // Low temp for more factual/restricted answers
          return_full_text: false,
        }
      });

      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: response.generated_text.trim() 
      }]);
    } catch (error) {
      console.error("Chatbot Error:", error);
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: "I'm sorry, I'm having trouble connecting to my AI brain. Please check the AI Token configuration." 
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const clearChat = () => {
    const initial = [{
      role: 'assistant',
      content: 'Hello! I am Athena. I can answer questions about the live ISS tracking and the space news shown on your dashboard. What would you like to know?'
    }];
    setMessages(initial);
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(initial));
  };

  return (
    <>
      {/* Floating Button */}
      <button
        onClick={() => setIsOpen(true)}
        className={`fixed bottom-6 right-6 p-4 bg-blue-600 text-white rounded-full shadow-xl hover:bg-blue-700 transition-transform transform ${isOpen ? 'scale-0' : 'scale-100'} z-50`}
        aria-label="Open Chat"
      >
        <MessageSquare size={24} />
      </button>

      {/* Chat Window */}
      <div className={`fixed bottom-6 right-6 w-80 sm:w-96 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-slate-700 flex flex-col transition-all duration-300 transform origin-bottom-right z-50 ${isOpen ? 'scale-100 opacity-100' : 'scale-0 opacity-0 pointer-events-none'}`} style={{ height: '500px', maxHeight: '80vh' }}>
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800/50 rounded-t-2xl">
          <div className="flex items-center space-x-2 text-blue-600 dark:text-blue-400">
            <Bot size={20} />
            <h3 className="font-bold text-gray-800 dark:text-gray-100">Athena AI</h3>
          </div>
          <div className="flex items-center space-x-2">
            <button onClick={clearChat} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition" title="Clear Chat">
              <Trash2 size={16} />
            </button>
            <button onClick={() => setIsOpen(false)} className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-200 dark:hover:bg-slate-700 rounded-lg transition">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-2xl p-3 text-sm shadow-sm ${
                msg.role === 'user' 
                  ? 'bg-blue-600 text-white rounded-tr-sm' 
                  : 'bg-gray-100 dark:bg-slate-700 text-gray-800 dark:text-gray-100 rounded-tl-sm border border-gray-200 dark:border-slate-600'
              }`}>
                {msg.content}
              </div>
            </div>
          ))}
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-gray-100 dark:bg-slate-700 rounded-2xl rounded-tl-sm p-4 flex space-x-1 border border-gray-200 dark:border-slate-600">
                <div className="w-1.5 h-1.5 bg-gray-400 dark:bg-gray-500 rounded-full animate-bounce"></div>
                <div className="w-1.5 h-1.5 bg-gray-400 dark:bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                <div className="w-1.5 h-1.5 bg-gray-400 dark:bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="p-3 border-t border-gray-100 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-b-2xl">
          <form onSubmit={handleSend} className="relative flex items-center">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about ISS or News..."
              className="w-full pl-4 pr-12 py-3 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-800 dark:text-gray-200"
              disabled={isTyping}
            />
            <button
              type="submit"
              disabled={!input.trim() || isTyping}
              className="absolute right-2 p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {isTyping ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </form>
          <div className="text-center mt-2 text-[10px] text-gray-400 dark:text-gray-500">
            Powered by Mistral-7B
          </div>
        </div>
      </div>
    </>
  );
};

export default Chatbot;
