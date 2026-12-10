import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Loader2,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
  Video,
  X,
} from 'lucide-react';
import {
  buildChatId,
  CallType,
  ChatMessage,
  ChatParticipantIdentity,
  ChatPropertyContext,
  ensureConversation,
  isFirebaseRtdbConfigured,
  isZegoCloudConfigured,
  markChatAsRead,
  sanitizeFirebaseKey,
  sendChatMessage,
  subscribeToChatMessages,
  subscribeToUserChats,
  SUPER_ADMIN_CHAT_IDENTITY,
  UserChatSummary,
} from '../lib/firebaseChat';
import { uploadImageToSupabaseStorage } from '../lib/supabaseClient';

export interface QuickChatContact {
  userId: string;
  userName: string;
  userAvatar?: string;
  role?: 'buyer' | 'agent' | 'admin';
  subtitle?: string;
  property?: ChatPropertyContext;
}

interface RealtimeChatPanelProps {
  currentUser: ChatParticipantIdentity;
  initialTargetUser?: ChatParticipantIdentity | null;
  initialPropertyContext?: ChatPropertyContext | null;
  quickContacts?: QuickChatContact[];
  onStartCall: (params: {
    callType: CallType;
    otherUser: ChatParticipantIdentity;
    property?: ChatPropertyContext;
    chatId: string;
  }) => void;
  onOpenProperty?: (propertyId: string) => void;
  onClose?: () => void;
  darkMode?: boolean;
  compactLayout?: boolean;
}

function formatChatTime(timestamp: number): string {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  if (isToday) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export const RealtimeChatPanel: React.FC<RealtimeChatPanelProps> = ({
  currentUser,
  initialTargetUser = null,
  initialPropertyContext = null,
  quickContacts = [],
  onStartCall,
  onOpenProperty,
  onClose,
  darkMode = false,
  compactLayout = false,
}) => {
  const [chats, setChats] = useState<UserChatSummary[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draftText, setDraftText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [showSetupNotice, setShowSetupNotice] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cleanCurrentUserId = useMemo(
    () => sanitizeFirebaseKey(currentUser.userId),
    [currentUser.userId]
  );

  // Subscribe to current user's conversations (`user_chats/{userId}`)
  useEffect(() => {
    if (!cleanCurrentUserId) return;
    const unsub = subscribeToUserChats(cleanCurrentUserId, (list) => {
      setChats(list);
    });
    return () => unsub();
  }, [cleanCurrentUserId]);

  // If opened with a specific target user & property (e.g. "Chat with Owner / Agent" on Property Detail page),
  // ensure the conversation exists and select it immediately
  useEffect(() => {
    if (!initialTargetUser) return;
    let active = true;
    ensureConversation({
      currentUser,
      otherUser: initialTargetUser,
      property: initialPropertyContext || undefined,
    }).then((chatId) => {
      if (active) {
        setActiveChatId(chatId);
      }
    });
    return () => {
      active = false;
    };
  }, [
    currentUser,
    initialTargetUser,
    initialPropertyContext,
  ]);

  const activeChatSummary = useMemo(() => {
    if (!activeChatId) return null;
    const found = chats.find((c) => c.chatId === activeChatId);
    if (found) return found;
    if (initialTargetUser) {
      const expectedId = buildChatId(
        currentUser.userId,
        initialTargetUser.userId
      );
      if (expectedId === activeChatId) {
        return {
          chatId: activeChatId,
          otherUserId: sanitizeFirebaseKey(initialTargetUser.userId),
          otherUserName: initialTargetUser.userName,
          otherUserAvatar: initialTargetUser.userAvatar || '',
          otherUserRole: initialTargetUser.role,
          propertyId: initialPropertyContext?.propertyId,
          propertyTitle:
            initialPropertyContext?.propertyTitle || 'Property Inquiry',
          propertyPrice: initialPropertyContext?.propertyPrice,
          propertyLocation: initialPropertyContext?.propertyLocation,
          propertyImage: initialPropertyContext?.propertyImage,
          lastMessage: '',
          lastTimestamp: Date.now(),
          unreadCount: 0,
        } as UserChatSummary;
      }
    }
    return null;
  }, [
    activeChatId,
    chats,
    currentUser.userId,
    initialTargetUser,
    initialPropertyContext,
  ]);

  // Subscribe to messages in active chat (`chats/{chatId}/messages`)
  useEffect(() => {
    if (!activeChatId) {
      setMessages([]);
      return;
    }
    const unsub = subscribeToChatMessages(activeChatId, (list) => {
      setMessages(list);
      markChatAsRead(cleanCurrentUserId, activeChatId);
    });
    markChatAsRead(cleanCurrentUserId, activeChatId);
    return () => unsub();
  }, [activeChatId, cleanCurrentUserId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeChatId]);

  const handleSelectQuickContact = async (contact: QuickChatContact) => {
    const chatId = await ensureConversation({
      currentUser,
      otherUser: {
        userId: contact.userId,
        userName: contact.userName,
        userAvatar: contact.userAvatar,
        role: contact.role,
      },
      property: contact.property,
    });
    setActiveChatId(chatId);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChatSummary || (!draftText.trim() && !isUploadingImage)) return;
    const textToSend = draftText.trim();
    setDraftText('');
    setIsSending(true);
    try {
      await sendChatMessage({
        chatId: activeChatSummary.chatId,
        sender: currentUser,
        receiver: {
          userId: activeChatSummary.otherUserId,
          userName: activeChatSummary.otherUserName,
          userAvatar: activeChatSummary.otherUserAvatar,
          role: (activeChatSummary.otherUserRole as 'buyer' | 'agent' | 'admin') || 'agent',
        },
        text: textToSend,
        property: activeChatSummary.propertyTitle
          ? {
              propertyId: activeChatSummary.propertyId || '',
              propertyTitle: activeChatSummary.propertyTitle,
              propertyPrice: activeChatSummary.propertyPrice,
              propertyLocation: activeChatSummary.propertyLocation,
              propertyImage: activeChatSummary.propertyImage,
            }
          : undefined,
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleImageFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeChatSummary) return;

    setIsUploadingImage(true);
    try {
      let imageUrl = '';
      try {
        imageUrl = await uploadImageToSupabaseStorage(file, 'products');
      } catch {
        // Fallback to compact data URL if storage bucket policy rejects
        imageUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Failed to read image'));
          reader.readAsDataURL(file);
        });
      }

      if (imageUrl) {
        await sendChatMessage({
          chatId: activeChatSummary.chatId,
          sender: currentUser,
          receiver: {
            userId: activeChatSummary.otherUserId,
            userName: activeChatSummary.otherUserName,
            userAvatar: activeChatSummary.otherUserAvatar,
          },
          text: draftText.trim() || '📷 Shared a property photo',
          imageUrl,
          property: activeChatSummary.propertyTitle
            ? {
                propertyId: activeChatSummary.propertyId || '',
                propertyTitle: activeChatSummary.propertyTitle,
                propertyPrice: activeChatSummary.propertyPrice,
                propertyLocation: activeChatSummary.propertyLocation,
                propertyImage: activeChatSummary.propertyImage,
              }
            : undefined,
        });
        setDraftText('');
      }
    } finally {
      setIsUploadingImage(false);
    }
  };

  const availableQuickContacts = useMemo(() => {
    const list: QuickChatContact[] = [...quickContacts];
    if (
      cleanCurrentUserId !==
      sanitizeFirebaseKey(SUPER_ADMIN_CHAT_IDENTITY.userId)
    ) {
      const hasAdmin = list.some(
        (c) =>
          sanitizeFirebaseKey(c.userId) ===
          sanitizeFirebaseKey(SUPER_ADMIN_CHAT_IDENTITY.userId)
      );
      if (!hasAdmin) {
        list.unshift({
          userId: SUPER_ADMIN_CHAT_IDENTITY.userId,
          userName: SUPER_ADMIN_CHAT_IDENTITY.userName,
          userAvatar: SUPER_ADMIN_CHAT_IDENTITY.userAvatar,
          role: 'admin',
          subtitle: 'Official Platform Support',
        });
      }
    }
    return list.filter(
      (c) => sanitizeFirebaseKey(c.userId) !== cleanCurrentUserId
    );
  }, [quickContacts, cleanCurrentUserId]);

  const missingEnvNotice =
    !isFirebaseRtdbConfigured || !isZegoCloudConfigured;

  return (
    <div
      className={`flex flex-col h-full overflow-hidden ${
        darkMode
          ? 'bg-neutral-950 text-neutral-100'
          : 'bg-[var(--brand-bg)] text-[var(--brand-text)]'
      }`}
    >
      {/* Friendly Setup Notice Banner if Firebase or ZegoCloud env keys are missing */}
      {missingEnvNotice && (
        <div
          className={`shrink-0 px-3.5 py-2 border-b text-xs ${
            darkMode
              ? 'bg-amber-950/40 border-amber-800/50 text-amber-200'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <button
            type="button"
            onClick={() => setShowSetupNotice((s) => !s)}
            className="w-full flex items-center justify-between gap-2 font-bold text-left"
          >
            <span className="flex items-center gap-1.5 truncate">
              <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="truncate">
                {!isFirebaseRtdbConfigured && !isZegoCloudConfigured
                  ? 'Firebase RTDB & ZegoCloud keys not in .env (Local Sync Active)'
                  : !isFirebaseRtdbConfigured
                  ? 'Firebase RTDB keys not in .env (Local Sync Active)'
                  : 'ZegoCloud keys not in .env (Call Preview Mode Active)'}
              </span>
            </span>
            {showSetupNotice ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            )}
          </button>

          {showSetupNotice && (
            <div className="mt-2 pt-2 border-t border-amber-500/20 text-[11px] space-y-1 leading-relaxed">
              <p>
                Chat &amp; Call signaling works locally right now across tabs. For live cloud sync &amp; WebRTC calls, add these keys in your <code className="font-mono font-bold">.env</code>:
              </p>
              <div className="p-2 rounded-lg bg-black/80 text-emerald-300 font-mono text-[10px] space-y-0.5 overflow-x-auto">
                <div>VITE_FIREBASE_API_KEY=&quot;...&quot;</div>
                <div>VITE_FIREBASE_DATABASE_URL=&quot;https://YOUR-DB.firebaseio.com&quot;</div>
                <div>VITE_FIREBASE_PROJECT_ID=&quot;...&quot;</div>
                <div>VITE_ZEGO_APP_ID=&quot;123456789&quot;</div>
                <div>VITE_ZEGO_SERVER_SECRET=&quot;...&quot;</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Split or Single-Pane Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Conversation List Pane */}
        <div
          className={`${
            activeChatSummary && compactLayout
              ? 'hidden'
              : compactLayout
              ? 'w-full'
              : activeChatSummary
              ? 'hidden md:flex md:w-[310px] border-r'
              : 'w-full md:w-[310px] md:border-r'
          } flex-col h-full shrink-0 ${
            darkMode ? 'border-neutral-800' : 'border-[var(--brand-border)]'
          }`}
        >
          {/* List Header */}
          <div
            className={`h-14 px-4 border-b flex items-center justify-between shrink-0 ${
              darkMode
                ? 'bg-neutral-900 border-neutral-800'
                : 'bg-[var(--brand-surface)] border-[var(--brand-border)]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close messages"
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div>
                <h2 className="text-[15px] font-extrabold leading-tight">
                  Messages &amp; Calls
                </h2>
                <p
                  className={`text-[11px] ${
                    darkMode ? 'text-neutral-400' : 'text-[var(--brand-text-muted)]'
                  }`}
                >
                  1-to-1 Real-Time Chat &amp; Video/Voice
                </p>
              </div>
            </div>
          </div>

          {/* Quick Contact Starters (Chat with Admin / Agents) */}
          {availableQuickContacts.length > 0 && (
            <div
              className={`px-3.5 py-2.5 border-b ${
                darkMode
                  ? 'bg-neutral-900/50 border-neutral-800'
                  : 'bg-[#F7F7F9] dark:bg-slate-900/50 border-[var(--brand-border)]'
              }`}
            >
              <span
                className={`block text-[10px] font-extrabold uppercase tracking-wider mb-1.5 ${
                  darkMode ? 'text-neutral-400' : 'text-[var(--brand-text-muted)]'
                }`}
              >
                Start Direct Conversation
              </span>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {availableQuickContacts.map((contact) => (
                  <button
                    key={contact.userId}
                    type="button"
                    onClick={() => handleSelectQuickContact(contact)}
                    className={`px-2.5 py-1.5 rounded-xl border text-left flex items-center gap-2 shrink-0 transition active:scale-95 ${
                      darkMode
                        ? 'bg-neutral-900 border-neutral-700 hover:border-emerald-500/60 text-white'
                        : 'bg-[var(--brand-surface)] border-[var(--brand-border)] hover:border-[var(--brand-primary)] text-[var(--brand-text)]'
                    }`}
                  >
                    <span className="w-6 h-6 rounded-full bg-[var(--brand-primary)] text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">
                      {contact.userName.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-bold truncate max-w-[130px]">
                        {contact.userName}
                      </div>
                      {contact.subtitle && (
                        <div className="text-[9.5px] opacity-70 truncate max-w-[130px]">
                          {contact.subtitle}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Thread List */}
          <div className="flex-1 overflow-y-auto divide-y divide-neutral-200/60 dark:divide-neutral-800">
            {chats.length === 0 ? (
              <div className="py-14 px-5 text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-[var(--brand-primary)]/10 text-[var(--brand-primary)] flex items-center justify-center mx-auto">
                  <MessageSquare className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold">No conversations yet</p>
                <p
                  className={`text-xs ${
                    darkMode ? 'text-neutral-400' : 'text-[var(--brand-text-muted)]'
                  }`}
                >
                  Tap &ldquo;Chat with Owner / Agent&rdquo; on any property or select a contact above to start chatting and calling in real time.
                </p>
              </div>
            ) : (
              chats.map((chat) => {
                const isSelected = activeChatSummary?.chatId === chat.chatId;
                return (
                  <button
                    key={chat.chatId}
                    type="button"
                    onClick={() => setActiveChatId(chat.chatId)}
                    className={`w-full px-4 py-3 flex items-start gap-3 text-left transition ${
                      isSelected
                        ? darkMode
                          ? 'bg-neutral-800/90'
                          : 'bg-[var(--brand-primary)]/10'
                        : darkMode
                        ? 'hover:bg-neutral-900'
                        : 'hover:bg-neutral-100/70 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="relative w-11 h-11 rounded-full bg-[var(--brand-secondary)] text-white font-extrabold text-sm flex items-center justify-center shrink-0">
                      {(chat.otherUserName || 'U').slice(0, 1).toUpperCase()}
                      <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-neutral-900" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-[13.5px] font-extrabold truncate">
                          {chat.otherUserName}
                        </h3>
                        <span
                          className={`text-[10.5px] shrink-0 tabular-nums ${
                            darkMode
                              ? 'text-neutral-400'
                              : 'text-[var(--brand-text-muted)]'
                          }`}
                        >
                          {formatChatTime(chat.lastTimestamp)}
                        </span>
                      </div>

                      {chat.propertyTitle && (
                        <p className="text-[11px] font-bold text-[var(--brand-primary)] truncate mt-0.5">
                          🏠 {chat.propertyTitle}
                        </p>
                      )}

                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p
                          className={`text-xs truncate ${
                            chat.unreadCount > 0
                              ? 'font-extrabold'
                              : darkMode
                              ? 'text-neutral-400'
                              : 'text-[var(--brand-text-muted)]'
                          }`}
                        >
                          {chat.lastMessage || 'Tap to message'}
                        </p>
                        {chat.unreadCount > 0 && (
                          <span className="min-w-[19px] h-[19px] px-1.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums shrink-0">
                            {chat.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Conversation Thread Pane */}
        {activeChatSummary ? (
          <div className="flex-1 flex flex-col h-full min-w-0">
            {/* Active Chat Header with Voice Call & Video Call Buttons */}
            <div
              className={`shrink-0 h-15 px-3.5 border-b flex items-center justify-between gap-2 ${
                darkMode
                  ? 'bg-neutral-900 border-neutral-800'
                  : 'bg-[var(--brand-surface)] border-[var(--brand-border)]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveChatId(null)}
                  aria-label="Back to conversations"
                  className={`${
                    compactLayout ? 'flex' : 'flex md:hidden'
                  } w-8 h-8 rounded-full items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0`}
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>

                <div className="w-10 h-10 rounded-full bg-[var(--brand-secondary)] text-white font-extrabold text-sm flex items-center justify-center shrink-0">
                  {(activeChatSummary.otherUserName || 'U')
                    .slice(0, 1)
                    .toUpperCase()}
                </div>

                <div className="min-w-0">
                  <h3 className="text-[14px] font-extrabold leading-tight truncate">
                    {activeChatSummary.otherUserName}
                  </h3>
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Real-Time Chat &amp; Call Ready</span>
                  </p>
                </div>
              </div>

              {/* 1) Voice Call & 2) Video Call Action Buttons */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onStartCall({
                      callType: 'voice',
                      otherUser: {
                        userId: activeChatSummary.otherUserId,
                        userName: activeChatSummary.otherUserName,
                        userAvatar: activeChatSummary.otherUserAvatar,
                      },
                      property: activeChatSummary.propertyTitle
                        ? {
                            propertyId: activeChatSummary.propertyId || '',
                            propertyTitle: activeChatSummary.propertyTitle,
                            propertyPrice: activeChatSummary.propertyPrice,
                          }
                        : undefined,
                      chatId: activeChatSummary.chatId,
                    })
                  }
                  aria-label="Start Voice Call"
                  title="Start 1-on-1 Voice Call"
                  className={`h-9 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 active:scale-95 transition ${
                    darkMode
                      ? 'bg-neutral-800 border-neutral-700 hover:bg-emerald-600 hover:border-emerald-500 text-white'
                      : 'bg-[#F5F5F7] dark:bg-slate-800 border-[var(--brand-border)] hover:bg-[var(--brand-primary)] hover:text-white text-[var(--brand-text)]'
                  }`}
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Voice</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onStartCall({
                      callType: 'video',
                      otherUser: {
                        userId: activeChatSummary.otherUserId,
                        userName: activeChatSummary.otherUserName,
                        userAvatar: activeChatSummary.otherUserAvatar,
                      },
                      property: activeChatSummary.propertyTitle
                        ? {
                            propertyId: activeChatSummary.propertyId || '',
                            propertyTitle: activeChatSummary.propertyTitle,
                            propertyPrice: activeChatSummary.propertyPrice,
                          }
                        : undefined,
                      chatId: activeChatSummary.chatId,
                    })
                  }
                  aria-label="Start Video Call"
                  title="Start 1-on-1 Video Call"
                  style={{ backgroundColor: 'var(--brand-primary)' }}
                  className="h-9 px-3 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs active:scale-95 transition"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Video</span>
                </button>

                {onClose && !compactLayout && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close chat"
                    className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Pinned Property Context Card at Top of Chat */}
            {activeChatSummary.propertyTitle && (
              <div
                className={`shrink-0 px-3.5 py-2.5 border-b flex items-center justify-between gap-3 ${
                  darkMode
                    ? 'bg-neutral-900/70 border-neutral-800'
                    : 'bg-[#F7F7F9] dark:bg-slate-800/70 border-[var(--brand-border)]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[var(--brand-primary)]/15 text-[var(--brand-primary)] flex items-center justify-center shrink-0 overflow-hidden">
                    {activeChatSummary.propertyImage ? (
                      <img
                        src={activeChatSummary.propertyImage}
                        alt={activeChatSummary.propertyTitle}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Building2 className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">
                      {activeChatSummary.propertyTitle}
                    </div>
                    <div
                      className={`text-[11px] truncate ${
                        darkMode
                          ? 'text-neutral-400'
                          : 'text-[var(--brand-text-muted)]'
                      }`}
                    >
                      {activeChatSummary.propertyPrice &&
                      activeChatSummary.propertyPrice > 0
                        ? `₹${activeChatSummary.propertyPrice.toLocaleString('en-IN')}`
                        : 'Verified Listing'}
                      {activeChatSummary.propertyLocation
                        ? ` · ${activeChatSummary.propertyLocation}`
                        : ''}
                    </div>
                  </div>
                </div>

                {activeChatSummary.propertyId && onOpenProperty && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenProperty(activeChatSummary.propertyId!)
                    }
                    className="px-2.5 py-1 rounded-lg bg-[var(--brand-surface)] border border-[var(--brand-border)] text-[11px] font-bold text-[var(--brand-primary)] shrink-0 hover:opacity-85"
                  >
                    View Property
                  </button>
                )}
              </div>
            )}

            {/* WhatsApp-Style Messages Scroll Area */}
            <div
              className={`flex-1 overflow-y-auto p-4 space-y-2.5 ${
                darkMode
                  ? 'bg-neutral-950'
                  : 'bg-[#EFEAE2]/55 dark:bg-slate-950'
              }`}
            >
              {messages.length === 0 ? (
                <div className="py-10 text-center">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/5 dark:bg-white/5 text-[11px] font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                    <span>
                      Messages &amp; calls are end-to-end synced in real time
                    </span>
                  </span>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.senderId === cleanCurrentUserId;

                  if (msg.isCallLog) {
                    return (
                      <div key={msg.id} className="flex justify-center my-1.5">
                        <span
                          className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11.5px] font-bold shadow-2xs border ${
                            darkMode
                              ? 'bg-neutral-900 border-neutral-800 text-amber-300'
                              : 'bg-white dark:bg-slate-800 border-[var(--brand-border)] text-[var(--brand-text)]'
                          }`}
                        >
                          <span>{msg.text}</span>
                          <span className="text-[10px] opacity-65 tabular-nums">
                            {formatChatTime(msg.timestamp)}
                          </span>
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        isMine ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        style={
                          isMine
                            ? { backgroundColor: 'var(--brand-primary)' }
                            : undefined
                        }
                        className={`max-w-[80%] rounded-2xl px-3.5 py-2 shadow-2xs ${
                          isMine
                            ? 'text-white rounded-br-xs'
                            : darkMode
                            ? 'bg-neutral-900 border border-neutral-800 text-neutral-100 rounded-bl-xs'
                            : 'bg-white dark:bg-slate-800 border border-[var(--brand-border)] text-[var(--brand-text)] rounded-bl-xs'
                        }`}
                      >
                        {!isMine && (
                          <div className="text-[10px] font-extrabold text-[var(--brand-primary)] mb-0.5">
                            {msg.senderName}
                          </div>
                        )}

                        {msg.imageUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewImageUrl(msg.imageUrl!)}
                            className="block mb-1.5 rounded-xl overflow-hidden max-h-52 w-full bg-black/10"
                          >
                            <img
                              src={msg.imageUrl}
                              alt="Shared attachment"
                              className="w-full h-full object-cover max-h-52"
                            />
                          </button>
                        )}

                        {msg.text && (
                          <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                            {msg.text}
                          </p>
                        )}

                        <div
                          className={`mt-1 flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                            isMine ? 'text-white/80' : 'opacity-60'
                          }`}
                        >
                          <span>{formatChatTime(msg.timestamp)}</span>
                          {isMine &&
                            (msg.seen ? (
                              <CheckCheck className="w-3.5 h-3.5 text-sky-200" />
                            ) : (
                              <Check className="w-3.5 h-3.5" />
                            ))}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Bottom Message Input Bar with Image Upload */}
            <form
              onSubmit={handleSendMessage}
              className={`shrink-0 p-2.5 border-t flex items-center gap-2 ${
                darkMode
                  ? 'bg-neutral-900 border-neutral-800'
                  : 'bg-[var(--brand-surface)] border-[var(--brand-border)]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageFileSelect}
                className="hidden"
              />
              <button
                type="button"
                disabled={isUploadingImage}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Share photo"
                title="Share photo"
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition ${
                  darkMode
                    ? 'bg-neutral-800 hover:bg-neutral-700 text-neutral-200'
                    : 'bg-[#F5F5F7] dark:bg-slate-800 text-[var(--brand-text)] hover:opacity-80'
                }`}
              >
                {isUploadingImage ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ImagePlus className="w-4 h-4" />
                )}
              </button>

              <input
                type="text"
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder={`Message ${activeChatSummary.otherUserName}...`}
                className={`flex-1 h-10 px-3.5 rounded-full text-[13px] focus:outline-none border ${
                  darkMode
                    ? 'bg-neutral-950 border-neutral-800 text-white placeholder:text-neutral-500'
                    : 'bg-[#F5F5F7] dark:bg-slate-800 border-[var(--brand-border)] text-[var(--brand-text)] placeholder:text-[var(--brand-text-muted)]'
                }`}
              />

              <button
                type="submit"
                disabled={!draftText.trim() || isSending}
                aria-label="Send message"
                style={{ backgroundColor: 'var(--brand-primary)' }}
                className="w-10 h-10 rounded-full text-white flex items-center justify-center shrink-0 shadow-xs disabled:opacity-45 active:scale-95 transition"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        ) : (
          !compactLayout && (
            <div className="hidden md:flex flex-1 flex-col items-center justify-center p-8 text-center">
              <div className="w-16 h-16 rounded-3xl bg-[var(--brand-primary)]/10 text-[var(--brand-primary)] flex items-center justify-center mb-3">
                <MessageSquare className="w-8 h-8" />
              </div>
              <h3 className="text-base font-extrabold">
                Select a Conversation
              </h3>
              <p
                className={`mt-1 text-xs max-w-xs ${
                  darkMode
                    ? 'text-neutral-400'
                    : 'text-[var(--brand-text-muted)]'
                }`}
              >
                Choose a buyer, agent, or support thread on the left to exchange real-time messages, photos, and start 1-to-1 ZegoCloud Voice or Video calls.
              </p>
            </div>
          )
        )}
      </div>

      {/* Fullscreen Image Lightbox */}
      {previewImageUrl && (
        <div
          onClick={() => setPreviewImageUrl(null)}
          className="fixed inset-0 z-[110] bg-black/85 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setPreviewImageUrl(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={previewImageUrl}
            alt="Full preview"
            className="max-w-full max-h-[85dvh] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
