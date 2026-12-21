import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { Bot, MessageCircle, RotateCcw, Send, X } from 'lucide-react';
import { apiErrorMessage } from '../../services/apiClient';
import { assistantService, type AssistantChatTurn } from '../../services/assistantService';
import { getSession, type UserRole } from '../../services/authService';
import './AcademicAssistantWidget.css';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  error?: boolean;
}

const WELCOME_MESSAGE = 'Hello! How can I help you with your academic activities today?';

const roleLabels: Record<UserRole, string> = {
  student: 'Student',
  lecturer: 'Lecturer',
  university_admin: 'University Admin',
  super_admin: 'Super Admin',
};

function createInitialMessages(): ChatMessage[] {
  return [
    {
      id: 'welcome',
      role: 'assistant',
      content: WELCOME_MESSAGE,
    },
  ];
}

const PORTAL_PREFIXES = ['/super-admin', '/admin', '/lecturer', '/student'];

export function AuthenticatedAcademicAssistant() {
  const { pathname } = useLocation();
  const session = getSession();
  const isPortalRoute = PORTAL_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  if (!isPortalRoute || !session) return null;
  return <AcademicAssistantWidget key={session.id} userRole={session.role} />;
}

export function AcademicAssistantWidget({ userRole }: { userRole: UserRole }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(createInitialMessages);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, open]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onEscape);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onEscape);
    };
  }, [open]);

  const handleReset = () => {
    if (loading) return;
    setMessages(createInitialMessages());
    setInput('');
  };

  const sendCurrentMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const historyPayload: AssistantChatTurn[] = messages
      .filter((m) => !m.error && m.id !== 'welcome')
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const result = await assistantService.sendMessage(trimmed, historyPayload);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: result.reply,
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          role: 'assistant',
          content: apiErrorMessage(error),
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void sendCurrentMessage();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendCurrentMessage();
    }
  };

  return (
    <div className="echo-assistant-root" data-testid="echo-ai-assistant">
      {open && (
        <section
          aria-label="ECHO CLASS AI Assistant"
          className="echo-assistant-window"
        >
          <header className="echo-assistant-header">
            <div className="echo-assistant-header-info">
              <div className="echo-assistant-avatar">
                <Bot size={18} />
              </div>
              <div className="echo-assistant-title-wrap">
                <h2 className="echo-assistant-title">ECHO CLASS AI Assistant</h2>
                <p className="echo-assistant-subtitle">
                  <span className="echo-assistant-status-dot" aria-hidden="true" />
                  <span>{roleLabels[userRole]} Academic Support</span>
                </p>
              </div>
            </div>
            <div className="echo-assistant-header-actions">
              <button
                type="button"
                onClick={handleReset}
                disabled={loading}
                title="New conversation"
                aria-label="Reset conversation"
                className="echo-assistant-icon-btn"
              >
                <RotateCcw size={16} />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close assistant"
                aria-label="Close ECHO CLASS AI Assistant"
                className="echo-assistant-icon-btn"
              >
                <X size={17} />
              </button>
            </div>
          </header>

          <div
            className="echo-assistant-messages"
            role="log"
            aria-live="polite"
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const bubbleClass = isUser
                ? 'echo-assistant-bubble echo-assistant-bubble--user'
                : msg.error
                  ? 'echo-assistant-bubble echo-assistant-bubble--error'
                  : 'echo-assistant-bubble echo-assistant-bubble--assistant';

              return (
                <div
                  key={msg.id}
                  className={`echo-assistant-row ${isUser ? 'echo-assistant-row--user' : 'echo-assistant-row--assistant'}`}
                >
                  <div className={bubbleClass}>{msg.content}</div>
                </div>
              );
            })}

            {loading && (
              <div
                className="echo-assistant-row echo-assistant-row--assistant"
                aria-label="ECHO CLASS AI Assistant is typing"
              >
                <div className="echo-assistant-typing">
                  <span className="echo-assistant-typing-dot" />
                  <span className="echo-assistant-typing-dot" />
                  <span className="echo-assistant-typing-dot" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSubmit} className="echo-assistant-form">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about your schedule, grades, tasks..."
              aria-label="Message ECHO CLASS AI Assistant"
              maxLength={2000}
              disabled={loading}
              className="echo-assistant-input"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="echo-assistant-send-btn"
            >
              <Send size={16} />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Close ECHO CLASS AI Assistant' : 'Open ECHO CLASS AI Assistant'}
        aria-expanded={open}
        className="echo-assistant-launcher"
      >
        {open ? <X size={22} /> : <MessageCircle size={22} />}
      </button>
    </div>
  );
}
