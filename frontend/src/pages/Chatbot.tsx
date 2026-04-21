import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useTheme } from '../context/ThemeContext';
import { Send, MessageSquare, RotateCcw, Bot, User } from 'lucide-react';

interface Message {
  sender: 'bot' | 'user';
  content: string;
  createdAt?: string;
}

interface Qualification {
  score: number;
  level: string;
  recommendation: string;
}

export const ChatbotPage: React.FC = () => {
  const { language } = useTheme();

  // Chat state
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [qualification, setQualification] = useState<Qualification | null>(null);
  const [typing, setTyping] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const token = localStorage.getItem('skora_token');
  const headers = { Authorization: `Bearer ${token}` };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, typing]);

  // Démarrer une conversation
  const startConversation = async () => {
    try {
      setMessages([]);
      setIsComplete(false);
      setQualification(null);
      setTyping(true);

      const res = await axios.post('/api/v1/chatbot/start', { language }, { headers });
      setConversationId(res.data.conversationId);

      // Simule un délai de frappe du bot
      setTimeout(() => {
        setMessages([{ sender: 'bot', content: res.data.response.message }]);
        setTyping(false);
        inputRef.current?.focus();
      }, 600);
    } catch (err) {
      console.error(err);
      setTyping(false);
    }
  };

  // Envoyer un message
  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !conversationId || sending) return;

    const userMsg = input.trim();
    setInput('');
    setMessages((prev) => [...prev, { sender: 'user', content: userMsg }]);
    setSending(true);
    setTyping(true);

    try {
      const res = await axios.post(`/api/v1/chatbot/${conversationId}/message`, {
        message: userMsg,
        language,
      }, { headers });

      // Délai pour simuler la frappe du bot
      setTimeout(() => {
        setMessages((prev) => [...prev, { sender: 'bot', content: res.data.message }]);
        setTyping(false);
        setSending(false);

        if (res.data.isComplete) {
          setIsComplete(true);
          if (res.data.qualification) {
            setQualification(res.data.qualification);
          }
        } else {
          inputRef.current?.focus();
        }
      }, 500 + Math.random() * 500);
    } catch (err: any) {
      setTyping(false);
      setSending(false);
      setMessages((prev) => [
        ...prev,
        { sender: 'bot', content: err.response?.data?.error || 'Erreur de connexion.' },
      ]);
    }
  };

  // Démarrer auto si on n'a pas de conversation
  useEffect(() => {
    if (!conversationId) {
      startConversation();
    }
  }, []);

  return (
    <div className="module-page chatbot-page">
      {/* Header */}
      <div className="module-header">
        <h2>
          <MessageSquare size={22} style={{ marginRight: 8, verticalAlign: 'middle' }} />
          {language === 'fr' ? 'Chatbot RH' : 'HR Chatbot'}
        </h2>
      </div>

      <div className="chat-container">
        <div className="chat-messages">
          {messages.map((msg, i) => (
            <div className={`chat-bubble ${msg.sender}`} key={i}>
              <div className="bubble-avatar">
                {msg.sender === 'bot' ? <Bot size={18} /> : <User size={18} />}
              </div>
              <div className="bubble-content">
                <p>{msg.content}</p>
              </div>
            </div>
          ))}
          {typing && (
            <div className="chat-bubble bot">
              <div className="bubble-avatar"><Bot size={18} /></div>
              <div className="bubble-content typing">
                <span className="dot"></span>
                <span className="dot"></span>
                <span className="dot"></span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Qualification résultat */}
        {qualification && (
          <div className={`qualification-banner ${qualification.level === 'QUALIFIE' ? 'success' : qualification.level === 'A_EVALUER' ? 'warning' : 'info'}`}>
            <div className="qual-score">
              <span className="score-value">{qualification.score}</span>
              <span className="score-max">/100</span>
            </div>
            <div className="qual-info">
              <span className="qual-level">
                {qualification.level === 'QUALIFIE'
                  ? (language === 'fr' ? 'Pré-qualifié' : 'Pre-qualified')
                  : qualification.level === 'A_EVALUER'
                  ? (language === 'fr' ? 'À évaluer' : 'To evaluate')
                  : (language === 'fr' ? 'Non qualifié' : 'Not qualified')}
              </span>
            </div>
          </div>
        )}

        {/* Input */}
        <div className="chat-input-area">
          {!isComplete ? (
            <form onSubmit={sendMessage} className="chat-form">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={language === 'fr' ? 'Saisissez la réponse RH...' : 'Enter HR response...'}
                disabled={sending || !conversationId}
                autoFocus
              />
              <button type="submit" disabled={sending || !input.trim()}>
                <Send size={18} />
              </button>
            </form>
          ) : (
            <button className="primary-btn restart-btn" onClick={startConversation}>
              <RotateCcw size={16} />
              <span>{language === 'fr' ? 'Nouveau candidat' : 'New candidate'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
