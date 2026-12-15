import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MessageSquare, Send, Trash2 } from 'lucide-react';
import {
  useChatMessages,
  useClearChat,
  useDeleteChatMessage,
  useSendChatMessage,
} from '../../hooks/useNutrition';
import { getSocket } from '../../lib/socket';
import { useAppStore } from '../../store/useAppStore';

interface LiveChatPanelProps {
  partnerId: string;
  partnerName: string;
  partnerOnline: boolean;
  heightClass?: string;
}

const TRAINER_CHIPS = [
  'Great adherence today!',
  'Push protein +15g today',
  'Hydration check-in?',
];

const MEMBER_CHIPS = [
  'Meals logged for today!',
  'Energy felt great in training',
  'Can I swap dinner protein?',
];

export function LiveChatPanel({
  partnerId,
  partnerName,
  partnerOnline,
  heightClass = 'h-72',
}: LiveChatPanelProps) {
  const user = useAppStore((s) => s.user);
  const typingState = useAppStore((s) => s.typingByPartner[partnerId]);
  const clearUnread = useAppStore((s) => s.clearUnread);
  const [text, setText] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const { data: messages = [], isLoading } = useChatMessages(partnerId);
  const sendChat = useSendChatMessage(partnerId);
  const clearChat = useClearChat(partnerId);
  const deleteMsg = useDeleteChatMessage(partnerId);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (partnerId) {
      clearUnread(partnerId);
    }
  }, [partnerId, messages.length, clearUnread]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, typingState?.isTyping]);

  useEffect(() => {
    setConfirmClear(false);
  }, [partnerId]);

  const emitTyping = (isTyping: boolean) => {
    const sock = getSocket();
    if (!sock || !sock.connected || !partnerId) return;
    sock.emit('chat:typing', {
      recipientId: partnerId,
      isTyping,
    });
  };

  const handleInputChange = (val: string) => {
    setText(val);
    emitTyping(val.trim().length > 0);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      emitTyping(false);
    }, 1800);
  };

  const sendMessage = (msgText: string) => {
    const trimmed = msgText.trim();
    if (!trimmed || !partnerId) return;
    emitTyping(false);
    setText('');
    sendChat.mutate(trimmed);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(text);
  };

  const chips =
    user?.role === 'trainer' || user?.role === 'admin'
      ? TRAINER_CHIPS
      : MEMBER_CHIPS;

  if (!partnerId) {
    return (
      <div className="py-8 text-center text-xs text-slate-500">
        No trainer or athlete linked yet for live chat. Assign a trainer in Profile.
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 space-y-2.5">
      {/* Header status + Clear Chat */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-4 h-4 text-purple-600 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate">
              {partnerName}
            </p>
            <p className="text-[10px] font-mono text-slate-500 flex items-center gap-1.5">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  partnerOnline ? 'bg-lime-500 animate-pulse' : 'bg-slate-400'
                }`}
              />
              {typingState?.isTyping ? (
                <span className="text-purple-700 font-semibold">
                  typing...
                </span>
              ) : (
                <span>{partnerOnline ? 'Online · Live' : 'Offline'}</span>
              )}
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <div>
            {confirmClear ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={clearChat.isPending}
                  onClick={() => {
                    clearChat.mutate();
                    setConfirmClear(false);
                  }}
                  className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold hover:bg-rose-700 transition"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-semibold"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 text-[11px] font-semibold transition"
                title="Delete current chat"
              >
                <Trash2 className="w-3 h-3" />
                Clear Chat
              </button>
            )}
          </div>
        )}
      </div>

      {/* Messages Feed */}
      <div className={`overflow-y-auto space-y-2.5 pr-1 ${heightClass}`}>
        {isLoading ? (
          <p className="text-xs text-slate-400 text-center py-8">
            Loading messages...
          </p>
        ) : messages.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-8">
            No messages yet. Start a live check-in below.
          </p>
        ) : (
          messages.map((msg, idx) => {
            const isSelf = String(msg.senderId) === String(user?._id);
            const timeLabel = msg.createdAt
              ? new Date(msg.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '';
            return (
              <div
                key={msg._id ?? idx}
                className={`group flex flex-col ${
                  isSelf ? 'items-end' : 'items-start'
                }`}
              >
                <span className="text-[10px] font-mono text-slate-400 mb-0.5 px-1">
                  {msg.senderName} · {timeLabel}
                </span>
                <div className="flex items-center gap-1.5 max-w-[88%]">
                  {isSelf && msg._id && !msg._id.startsWith('optimistic-') && (
                    <button
                      type="button"
                      onClick={() => deleteMsg.mutate(msg._id)}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-rose-600 transition"
                      title="Delete message"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                  <div
                    className={`rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                      isSelf
                        ? 'bg-lime-100 border border-lime-300 text-slate-900'
                        : 'bg-slate-100 border border-slate-200 text-slate-800'
                    }`}
                  >
                    {msg.message}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick Chips */}
      <div className="flex flex-wrap gap-1.5">
        {chips.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => sendMessage(chip)}
            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-cyan-50 border border-slate-200 hover:border-cyan-200 text-[10px] font-medium text-slate-600 hover:text-cyan-700 transition"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder={`Message ${partnerName.split(' ')[0]}...`}
          className="flex-1 px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-cyan-600"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold disabled:opacity-40 transition"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
