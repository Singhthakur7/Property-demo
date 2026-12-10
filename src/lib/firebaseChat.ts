import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  Database,
  get,
  getDatabase,
  onValue,
  push,
  ref,
  remove,
  set,
  update,
} from 'firebase/database';
import { appConfig } from '../config/appConfig';
import { triggerPropertyPushNotification } from './oneSignal';

// ============================================================================
// 1. ENVIRONMENT & FIREBASE REALTIME DATABASE INITIALIZATION
// ============================================================================

function readViteEnv(key: string): string {
  try {
    const metaEnv = (
      import.meta as unknown as { env?: Record<string, string | undefined> }
    )?.env;
    const val = metaEnv?.[key];
    if (typeof val === 'string' && val.trim() !== '') {
      return val.trim();
    }
  } catch {
    // ignore
  }
  return '';
}

export const firebaseEnvConfig = {
  apiKey:
    readViteEnv('VITE_FIREBASE_API_KEY') || appConfig.firebaseChat.apiKey || '',
  authDomain:
    readViteEnv('VITE_FIREBASE_AUTH_DOMAIN') ||
    appConfig.firebaseChat.authDomain ||
    '',
  databaseURL:
    readViteEnv('VITE_FIREBASE_DATABASE_URL') ||
    appConfig.firebaseChat.databaseURL ||
    '',
  projectId:
    readViteEnv('VITE_FIREBASE_PROJECT_ID') ||
    appConfig.firebaseChat.projectId ||
    '',
  storageBucket:
    readViteEnv('VITE_FIREBASE_STORAGE_BUCKET') ||
    appConfig.firebaseChat.storageBucket ||
    '',
  messagingSenderId:
    readViteEnv('VITE_FIREBASE_MESSAGING_SENDER_ID') ||
    appConfig.firebaseChat.messagingSenderId ||
    '',
  appId:
    readViteEnv('VITE_FIREBASE_APP_ID') || appConfig.firebaseChat.appId || '',
};

export const zegoEnvConfig = {
  appId: Number(
    readViteEnv('VITE_ZEGO_APP_ID') ||
      readViteEnv('VITE_ZEGOCLOUD_APP_ID') ||
      appConfig.zegocloud.appId ||
      0
  ),
  serverSecret:
    readViteEnv('VITE_ZEGO_SERVER_SECRET') ||
    readViteEnv('VITE_ZEGOCLOUD_SERVER_SECRET') ||
    appConfig.zegocloud.serverSecret ||
    '',
};

export const isFirebaseRtdbConfigured = Boolean(
  firebaseEnvConfig.apiKey &&
    firebaseEnvConfig.databaseURL &&
    firebaseEnvConfig.projectId &&
    !firebaseEnvConfig.apiKey.startsWith('YOUR_') &&
    !firebaseEnvConfig.databaseURL.includes('YOUR_')
);

export const isZegoCloudConfigured = Boolean(
  zegoEnvConfig.appId > 0 &&
    zegoEnvConfig.serverSecret &&
    !zegoEnvConfig.serverSecret.startsWith('YOUR_')
);

let firebaseAppInstance: FirebaseApp | null = null;
let rtdbInstance: Database | null = null;

if (isFirebaseRtdbConfigured) {
  try {
    firebaseAppInstance =
      getApps().length > 0 ? getApp() : initializeApp(firebaseEnvConfig);
    rtdbInstance = getDatabase(firebaseAppInstance);
  } catch (err) {
    console.warn('[firebaseChat] Could not initialize Firebase RTDB:', err);
    firebaseAppInstance = null;
    rtdbInstance = null;
  }
}

export { firebaseAppInstance, rtdbInstance };

// ============================================================================
// 2. DATA MODELS FOR REAL-TIME CHAT & CALL SIGNALING
// ============================================================================

export type CallType = 'voice' | 'video';

export interface ChatParticipantIdentity {
  userId: string;
  userName: string;
  userAvatar?: string;
  role?: 'buyer' | 'agent' | 'admin';
}

export interface ChatPropertyContext {
  propertyId: string;
  propertyTitle: string;
  propertyPrice?: number;
  propertyLocation?: string;
  propertyImage?: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  imageUrl?: string;
  propertyId?: string;
  propertyTitle?: string;
  timestamp: number;
  seen: boolean;
  isCallLog?: boolean;
  callType?: CallType;
}

export interface UserChatSummary {
  chatId: string;
  otherUserId: string;
  otherUserName: string;
  otherUserAvatar: string;
  otherUserRole?: string;
  propertyId?: string;
  propertyTitle: string;
  propertyPrice?: number;
  propertyLocation?: string;
  propertyImage?: string;
  lastMessage: string;
  lastTimestamp: number;
  unreadCount: number;
}

export interface IncomingCallSignal {
  callId: string;
  roomId: string;
  callType: CallType;
  callerId: string;
  callerName: string;
  callerAvatar?: string;
  receiverId: string;
  receiverName?: string;
  chatId?: string;
  propertyId?: string;
  propertyTitle?: string;
  status: 'ringing' | 'accepted' | 'rejected' | 'ended';
  timestamp: number;
}

// ============================================================================
// 3. KEY SANITIZATION & DETERMINISTIC IDS
// ============================================================================

export function sanitizeFirebaseKey(raw: string): string {
  return (
    String(raw || 'guest')
      .trim()
      .replace(/[.#$/[\]\s:@]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'guest'
  );
}

export function buildChatId(userAId: string, userBId: string): string {
  const a = sanitizeFirebaseKey(userAId);
  const b = sanitizeFirebaseKey(userBId);
  return a < b ? `chat_${a}__${b}` : `chat_${b}__${a}`;
}

export const SUPER_ADMIN_CHAT_IDENTITY: ChatParticipantIdentity = {
  userId: 'super_admin_desk',
  userName: 'Platform Support & Admin',
  userAvatar: '/icon.svg',
  role: 'admin',
};

// ============================================================================
// 4. LOCAL FALLBACK STORE (WHEN FIREBASE ENV KEYS ARE NOT SET YET)
// ============================================================================

const LOCAL_CHATS_KEY = 'property_rtdb_fallback_chats_v1';
const LOCAL_USER_CHATS_KEY = 'property_rtdb_fallback_user_chats_v1';
const LOCAL_INCOMING_CALLS_KEY = 'property_rtdb_fallback_calls_v1';

type LocalEventCallback = () => void;
const localListeners = new Set<LocalEventCallback>();

let broadcastChannel: BroadcastChannel | null = null;
try {
  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    broadcastChannel = new BroadcastChannel('property_firebase_rtdb_fallback');
    broadcastChannel.onmessage = () => {
      localListeners.forEach((cb) => cb());
    };
  }
} catch {
  broadcastChannel = null;
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (
      e.key === LOCAL_CHATS_KEY ||
      e.key === LOCAL_USER_CHATS_KEY ||
      e.key === LOCAL_INCOMING_CALLS_KEY
    ) {
      localListeners.forEach((cb) => cb());
    }
  });
}

function notifyLocalFallbackListeners(): void {
  localListeners.forEach((cb) => cb());
  try {
    broadcastChannel?.postMessage({ ts: Date.now() });
  } catch {
    // ignore
  }
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    notifyLocalFallbackListeners();
  } catch {
    // ignore
  }
}

// ============================================================================
// 5. CONVERSATION & MESSAGE OPERATIONS (FIREBASE RTDB + FALLBACK)
// ============================================================================

export async function ensureConversation(params: {
  currentUser: ChatParticipantIdentity;
  otherUser: ChatParticipantIdentity;
  property?: ChatPropertyContext;
}): Promise<string> {
  const senderId = sanitizeFirebaseKey(params.currentUser.userId);
  const receiverId = sanitizeFirebaseKey(params.otherUser.userId);
  const chatId = buildChatId(senderId, receiverId);
  const now = Date.now();

  if (rtdbInstance) {
    const senderChatRef = ref(rtdbInstance, `user_chats/${senderId}/${chatId}`);
    const receiverChatRef = ref(
      rtdbInstance,
      `user_chats/${receiverId}/${chatId}`
    );

    const [senderSnap, receiverSnap] = await Promise.all([
      get(senderChatRef),
      get(receiverChatRef),
    ]);

    const existingSender = (senderSnap.val() || {}) as Partial<UserChatSummary>;
    const existingReceiver = (receiverSnap.val() ||
      {}) as Partial<UserChatSummary>;

    const propertyTitle =
      params.property?.propertyTitle ||
      existingSender.propertyTitle ||
      existingReceiver.propertyTitle ||
      'General Inquiry';
    const propertyId =
      params.property?.propertyId ||
      existingSender.propertyId ||
      existingReceiver.propertyId ||
      '';
    const propertyPrice =
      params.property?.propertyPrice ??
      existingSender.propertyPrice ??
      existingReceiver.propertyPrice ??
      0;
    const propertyLocation =
      params.property?.propertyLocation ||
      existingSender.propertyLocation ||
      existingReceiver.propertyLocation ||
      '';
    const propertyImage =
      params.property?.propertyImage ||
      existingSender.propertyImage ||
      existingReceiver.propertyImage ||
      '';

    await Promise.all([
      set(senderChatRef, {
        chatId,
        otherUserId: receiverId,
        otherUserName: params.otherUser.userName || 'Property Agent',
        otherUserAvatar: params.otherUser.userAvatar || '',
        otherUserRole: params.otherUser.role || 'agent',
        propertyId,
        propertyTitle,
        propertyPrice,
        propertyLocation,
        propertyImage,
        lastMessage:
          existingSender.lastMessage || `Inquiry: ${propertyTitle}`,
        lastTimestamp: existingSender.lastTimestamp || now,
        unreadCount: existingSender.unreadCount || 0,
      }),
      set(receiverChatRef, {
        chatId,
        otherUserId: senderId,
        otherUserName: params.currentUser.userName || 'Verified Buyer',
        otherUserAvatar: params.currentUser.userAvatar || '',
        otherUserRole: params.currentUser.role || 'buyer',
        propertyId,
        propertyTitle,
        propertyPrice,
        propertyLocation,
        propertyImage,
        lastMessage:
          existingReceiver.lastMessage || `Inquiry: ${propertyTitle}`,
        lastTimestamp: existingReceiver.lastTimestamp || now,
        unreadCount: existingReceiver.unreadCount || 0,
      }),
    ]);

    return chatId;
  }

  // Local fallback when Firebase env keys are not yet configured
  const allUserChats = readLocalJson<
    Record<string, Record<string, UserChatSummary>>
  >(LOCAL_USER_CHATS_KEY, {});
  const senderMap = allUserChats[senderId] || {};
  const receiverMap = allUserChats[receiverId] || {};

  const existingSender = senderMap[chatId];
  const existingReceiver = receiverMap[chatId];

  const propertyTitle =
    params.property?.propertyTitle ||
    existingSender?.propertyTitle ||
    'General Property Inquiry';
  const propertyId =
    params.property?.propertyId || existingSender?.propertyId || '';

  senderMap[chatId] = {
    chatId,
    otherUserId: receiverId,
    otherUserName: params.otherUser.userName || 'Property Agent',
    otherUserAvatar: params.otherUser.userAvatar || '',
    otherUserRole: params.otherUser.role || 'agent',
    propertyId,
    propertyTitle,
    propertyPrice:
      params.property?.propertyPrice ?? existingSender?.propertyPrice,
    propertyLocation:
      params.property?.propertyLocation || existingSender?.propertyLocation,
    propertyImage:
      params.property?.propertyImage || existingSender?.propertyImage,
    lastMessage: existingSender?.lastMessage || `Inquiry: ${propertyTitle}`,
    lastTimestamp: existingSender?.lastTimestamp || now,
    unreadCount: existingSender?.unreadCount || 0,
  };

  receiverMap[chatId] = {
    chatId,
    otherUserId: senderId,
    otherUserName: params.currentUser.userName || 'Verified Buyer',
    otherUserAvatar: params.currentUser.userAvatar || '',
    otherUserRole: params.currentUser.role || 'buyer',
    propertyId,
    propertyTitle,
    propertyPrice:
      params.property?.propertyPrice ?? existingReceiver?.propertyPrice,
    propertyLocation:
      params.property?.propertyLocation || existingReceiver?.propertyLocation,
    propertyImage:
      params.property?.propertyImage || existingReceiver?.propertyImage,
    lastMessage: existingReceiver?.lastMessage || `Inquiry: ${propertyTitle}`,
    lastTimestamp: existingReceiver?.lastTimestamp || now,
    unreadCount: existingReceiver?.unreadCount || 0,
  };

  allUserChats[senderId] = senderMap;
  allUserChats[receiverId] = receiverMap;
  writeLocalJson(LOCAL_USER_CHATS_KEY, allUserChats);

  return chatId;
}

export async function sendChatMessage(params: {
  chatId?: string;
  sender: ChatParticipantIdentity;
  receiver: ChatParticipantIdentity;
  text: string;
  imageUrl?: string;
  property?: ChatPropertyContext;
  isCallLog?: boolean;
  callType?: CallType;
}): Promise<ChatMessage> {
  const senderId = sanitizeFirebaseKey(params.sender.userId);
  const receiverId = sanitizeFirebaseKey(params.receiver.userId);
  const chatId = params.chatId || buildChatId(senderId, receiverId);
  const timestamp = Date.now();
  const cleanText =
    params.text.trim() || (params.imageUrl ? '📷 Sent a photo' : '');

  const messagePayload: Omit<ChatMessage, 'id'> = {
    senderId,
    senderName: params.sender.userName || 'User',
    text: cleanText,
    imageUrl: params.imageUrl || '',
    propertyId: params.property?.propertyId || '',
    propertyTitle: params.property?.propertyTitle || '',
    timestamp,
    seen: false,
    isCallLog: Boolean(params.isCallLog),
    ...(params.callType ? { callType: params.callType } : {}),
  };

  if (rtdbInstance) {
    const messagesListRef = ref(rtdbInstance, `chats/${chatId}/messages`);
    const newMsgRef = push(messagesListRef);
    const msgId = newMsgRef.key || `msg_${timestamp}`;

    await set(newMsgRef, messagePayload);

    const senderChatRef = ref(rtdbInstance, `user_chats/${senderId}/${chatId}`);
    const receiverChatRef = ref(
      rtdbInstance,
      `user_chats/${receiverId}/${chatId}`
    );

    const [senderSnap, receiverSnap] = await Promise.all([
      get(senderChatRef),
      get(receiverChatRef),
    ]);

    const prevSender = (senderSnap.val() || {}) as Partial<UserChatSummary>;
    const prevReceiver = (receiverSnap.val() || {}) as Partial<UserChatSummary>;

    const propertyTitle =
      params.property?.propertyTitle ||
      prevSender.propertyTitle ||
      prevReceiver.propertyTitle ||
      'Property Inquiry';
    const propertyId =
      params.property?.propertyId ||
      prevSender.propertyId ||
      prevReceiver.propertyId ||
      '';
    const propertyPrice =
      params.property?.propertyPrice ??
      prevSender.propertyPrice ??
      prevReceiver.propertyPrice ??
      0;
    const propertyLocation =
      params.property?.propertyLocation ||
      prevSender.propertyLocation ||
      prevReceiver.propertyLocation ||
      '';
    const propertyImage =
      params.property?.propertyImage ||
      prevSender.propertyImage ||
      prevReceiver.propertyImage ||
      '';

    await Promise.all([
      set(senderChatRef, {
        chatId,
        otherUserId: receiverId,
        otherUserName:
          params.receiver.userName ||
          prevSender.otherUserName ||
          'Property Owner',
        otherUserAvatar:
          params.receiver.userAvatar || prevSender.otherUserAvatar || '',
        otherUserRole: params.receiver.role || prevSender.otherUserRole || '',
        propertyId,
        propertyTitle,
        propertyPrice,
        propertyLocation,
        propertyImage,
        lastMessage: cleanText,
        lastTimestamp: timestamp,
        unreadCount: 0,
      }),
      set(receiverChatRef, {
        chatId,
        otherUserId: senderId,
        otherUserName:
          params.sender.userName || prevReceiver.otherUserName || 'Buyer',
        otherUserAvatar:
          params.sender.userAvatar || prevReceiver.otherUserAvatar || '',
        otherUserRole: params.sender.role || prevReceiver.otherUserRole || '',
        propertyId,
        propertyTitle,
        propertyPrice,
        propertyLocation,
        propertyImage,
        lastMessage: cleanText,
        lastTimestamp: timestamp,
        unreadCount: (Number(prevReceiver.unreadCount) || 0) + 1,
      }),
    ]);

    if (!params.isCallLog && cleanText) {
      void triggerPropertyPushNotification({
        targetType: 'specific_user',
        externalUserId: params.receiver.userId,
        title: `New Message from ${params.sender.userName || 'Buyer'}`,
        message: cleanText.slice(0, 140),
      });
    }

    return { id: msgId, ...messagePayload };
  }

  // Local fallback
  const msgId = `msg_${timestamp}_${Math.random().toString(36).slice(2, 7)}`;
  const fullMessage: ChatMessage = { id: msgId, ...messagePayload };

  const allChats = readLocalJson<Record<string, ChatMessage[]>>(
    LOCAL_CHATS_KEY,
    {}
  );
  const thread = allChats[chatId] || [];
  allChats[chatId] = [...thread, fullMessage];
  writeLocalJson(LOCAL_CHATS_KEY, allChats);

  const allUserChats = readLocalJson<
    Record<string, Record<string, UserChatSummary>>
  >(LOCAL_USER_CHATS_KEY, {});
  const senderMap = allUserChats[senderId] || {};
  const receiverMap = allUserChats[receiverId] || {};

  const prevSender = senderMap[chatId];
  const prevReceiver = receiverMap[chatId];
  const propertyTitle =
    params.property?.propertyTitle ||
    prevSender?.propertyTitle ||
    prevReceiver?.propertyTitle ||
    'Property Inquiry';

  senderMap[chatId] = {
    chatId,
    otherUserId: receiverId,
    otherUserName:
      params.receiver.userName || prevSender?.otherUserName || 'Owner / Agent',
    otherUserAvatar:
      params.receiver.userAvatar || prevSender?.otherUserAvatar || '',
    otherUserRole: params.receiver.role || prevSender?.otherUserRole,
    propertyId: params.property?.propertyId || prevSender?.propertyId,
    propertyTitle,
    propertyPrice:
      params.property?.propertyPrice ?? prevSender?.propertyPrice,
    propertyLocation:
      params.property?.propertyLocation || prevSender?.propertyLocation,
    propertyImage:
      params.property?.propertyImage || prevSender?.propertyImage,
    lastMessage: cleanText,
    lastTimestamp: timestamp,
    unreadCount: 0,
  };

  receiverMap[chatId] = {
    chatId,
    otherUserId: senderId,
    otherUserName:
      params.sender.userName || prevReceiver?.otherUserName || 'Buyer',
    otherUserAvatar:
      params.sender.userAvatar || prevReceiver?.otherUserAvatar || '',
    otherUserRole: params.sender.role || prevReceiver?.otherUserRole,
    propertyId: params.property?.propertyId || prevReceiver?.propertyId,
    propertyTitle,
    propertyPrice:
      params.property?.propertyPrice ?? prevReceiver?.propertyPrice,
    propertyLocation:
      params.property?.propertyLocation || prevReceiver?.propertyLocation,
    propertyImage:
      params.property?.propertyImage || prevReceiver?.propertyImage,
    lastMessage: cleanText,
    lastTimestamp: timestamp,
    unreadCount: (prevReceiver?.unreadCount || 0) + 1,
  };

  allUserChats[senderId] = senderMap;
  allUserChats[receiverId] = receiverMap;
  writeLocalJson(LOCAL_USER_CHATS_KEY, allUserChats);

  if (!params.isCallLog && cleanText) {
    void triggerPropertyPushNotification({
      targetType: 'specific_user',
      externalUserId: params.receiver.userId,
      title: `New Message from ${params.sender.userName || 'Buyer'}`,
      message: cleanText.slice(0, 140),
    });
  }

  return fullMessage;
}

export async function markChatAsRead(
  userId: string,
  chatId: string
): Promise<void> {
  const cleanUserId = sanitizeFirebaseKey(userId);

  if (rtdbInstance) {
    try {
      const userChatRef = ref(
        rtdbInstance,
        `user_chats/${cleanUserId}/${chatId}`
      );
      const snap = await get(userChatRef);
      if (snap.exists()) {
        await update(userChatRef, { unreadCount: 0 });
      }

      const msgsRef = ref(rtdbInstance, `chats/${chatId}/messages`);
      const msgsSnap = await get(msgsRef);
      if (msgsSnap.exists()) {
        const val = msgsSnap.val() as Record<string, ChatMessage>;
        const updates: Record<string, boolean> = {};
        Object.entries(val).forEach(([msgId, msg]) => {
          if (msg && msg.senderId !== cleanUserId && !msg.seen) {
            updates[`${msgId}/seen`] = true;
          }
        });
        if (Object.keys(updates).length > 0) {
          await update(msgsRef, updates);
        }
      }
    } catch {
      // ignore
    }
    return;
  }

  // Local fallback
  const allUserChats = readLocalJson<
    Record<string, Record<string, UserChatSummary>>
  >(LOCAL_USER_CHATS_KEY, {});
  if (allUserChats[cleanUserId]?.[chatId]) {
    allUserChats[cleanUserId][chatId].unreadCount = 0;
    writeLocalJson(LOCAL_USER_CHATS_KEY, allUserChats);
  }

  const allChats = readLocalJson<Record<string, ChatMessage[]>>(
    LOCAL_CHATS_KEY,
    {}
  );
  if (allChats[chatId]) {
    let changed = false;
    allChats[chatId] = allChats[chatId].map((m) => {
      if (m.senderId !== cleanUserId && !m.seen) {
        changed = true;
        return { ...m, seen: true };
      }
      return m;
    });
    if (changed) {
      writeLocalJson(LOCAL_CHATS_KEY, allChats);
    }
  }
}

export function subscribeToUserChats(
  userId: string,
  onUpdate: (chats: UserChatSummary[], totalUnread: number) => void
): () => void {
  const cleanUserId = sanitizeFirebaseKey(userId);

  if (rtdbInstance) {
    const userChatsRef = ref(rtdbInstance, `user_chats/${cleanUserId}`);
    const unsubscribe = onValue(userChatsRef, (snapshot) => {
      const val = snapshot.val() as Record<string, UserChatSummary> | null;
      if (!val) {
        onUpdate([], 0);
        return;
      }
      const list = Object.entries(val)
        .map(([key, item]) => ({
          ...item,
          chatId: item.chatId || key,
        }))
        .sort((a, b) => (b.lastTimestamp || 0) - (a.lastTimestamp || 0));
      const totalUnread = list.reduce(
        (sum, c) => sum + (Number(c.unreadCount) || 0),
        0
      );
      onUpdate(list, totalUnread);
    });
    return () => unsubscribe();
  }

  // Local fallback subscription
  const emitLocal = () => {
    const allUserChats = readLocalJson<
      Record<string, Record<string, UserChatSummary>>
    >(LOCAL_USER_CHATS_KEY, {});
    const map = allUserChats[cleanUserId] || {};
    const list = Object.values(map).sort(
      (a, b) => (b.lastTimestamp || 0) - (a.lastTimestamp || 0)
    );
    const totalUnread = list.reduce(
      (sum, c) => sum + (Number(c.unreadCount) || 0),
      0
    );
    onUpdate(list, totalUnread);
  };

  emitLocal();
  localListeners.add(emitLocal);
  return () => {
    localListeners.delete(emitLocal);
  };
}

export function subscribeToChatMessages(
  chatId: string,
  onUpdate: (messages: ChatMessage[]) => void
): () => void {
  if (!chatId) {
    onUpdate([]);
    return () => {};
  }

  if (rtdbInstance) {
    const messagesRef = ref(rtdbInstance, `chats/${chatId}/messages`);
    const unsubscribe = onValue(messagesRef, (snapshot) => {
      const val = snapshot.val() as Record<
        string,
        Omit<ChatMessage, 'id'>
      > | null;
      if (!val) {
        onUpdate([]);
        return;
      }
      const list: ChatMessage[] = Object.entries(val)
        .map(([id, msg]) => ({
          id,
          ...msg,
        }))
        .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
      onUpdate(list);
    });
    return () => unsubscribe();
  }

  // Local fallback subscription
  const emitLocal = () => {
    const allChats = readLocalJson<Record<string, ChatMessage[]>>(
      LOCAL_CHATS_KEY,
      {}
    );
    const list = (allChats[chatId] || []).sort(
      (a, b) => (a.timestamp || 0) - (b.timestamp || 0)
    );
    onUpdate(list);
  };

  emitLocal();
  localListeners.add(emitLocal);
  return () => {
    localListeners.delete(emitLocal);
  };
}

// ============================================================================
// 6. REAL-TIME VOICE & VIDEO CALL SIGNALING (`incoming_calls/{receiverId}`)
// ============================================================================

export async function initiateCallSignal(params: {
  caller: ChatParticipantIdentity;
  receiver: ChatParticipantIdentity;
  callType: CallType;
  property?: ChatPropertyContext;
  chatId?: string;
}): Promise<IncomingCallSignal> {
  const callerId = sanitizeFirebaseKey(params.caller.userId);
  const receiverId = sanitizeFirebaseKey(params.receiver.userId);
  const chatId = params.chatId || buildChatId(callerId, receiverId);
  const timestamp = Date.now();
  const callId = `call_${timestamp}`;
  const roomId = `prop_room_${callerId}_${receiverId}_${timestamp}`.slice(
    0,
    64
  );

  const signal: IncomingCallSignal = {
    callId,
    roomId,
    callType: params.callType,
    callerId,
    callerName: params.caller.userName || 'Caller',
    callerAvatar: params.caller.userAvatar || '',
    receiverId,
    receiverName: params.receiver.userName || 'Receiver',
    chatId,
    propertyId: params.property?.propertyId || '',
    propertyTitle: params.property?.propertyTitle || 'Property Inquiry',
    status: 'ringing',
    timestamp,
  };

  if (rtdbInstance) {
    const callRef = ref(rtdbInstance, `incoming_calls/${receiverId}`);
    await set(callRef, signal);
  } else {
    const allCalls = readLocalJson<Record<string, IncomingCallSignal>>(
      LOCAL_INCOMING_CALLS_KEY,
      {}
    );
    allCalls[receiverId] = signal;
    writeLocalJson(LOCAL_INCOMING_CALLS_KEY, allCalls);
  }

  // Automatically log call start bubble inside the Firebase chat thread
  const callLabel =
    params.callType === 'video' ? '📹 Video Call started' : '📞 Voice Call started';
  await sendChatMessage({
    chatId,
    sender: params.caller,
    receiver: params.receiver,
    text: callLabel,
    property: params.property,
    isCallLog: true,
    callType: params.callType,
  });

  void triggerPropertyPushNotification({
    targetType: 'specific_user',
    externalUserId: params.receiver.userId,
    title: `Incoming ${params.callType === 'video' ? 'Video' : 'Voice'} Call`,
    message: `${params.caller.userName || 'Someone'} is calling regarding ${
      params.property?.propertyTitle || 'your property'
    }`,
  });

  return signal;
}

export async function updateIncomingCallStatus(params: {
  receiverId: string;
  status: 'accepted' | 'rejected' | 'ended';
  signal?: IncomingCallSignal | null;
}): Promise<void> {
  const cleanReceiverId = sanitizeFirebaseKey(params.receiverId);

  if (rtdbInstance) {
    const callRef = ref(rtdbInstance, `incoming_calls/${cleanReceiverId}`);
    if (params.status === 'accepted') {
      await update(callRef, { status: 'accepted' });
    } else {
      await update(callRef, { status: params.status });
      setTimeout(() => {
        if (rtdbInstance) {
          remove(ref(rtdbInstance, `incoming_calls/${cleanReceiverId}`)).catch(
            () => {}
          );
        }
      }, 1200);
    }
  } else {
    const allCalls = readLocalJson<Record<string, IncomingCallSignal>>(
      LOCAL_INCOMING_CALLS_KEY,
      {}
    );
    if (allCalls[cleanReceiverId]) {
      if (params.status === 'accepted') {
        allCalls[cleanReceiverId].status = 'accepted';
        writeLocalJson(LOCAL_INCOMING_CALLS_KEY, allCalls);
      } else {
        delete allCalls[cleanReceiverId];
        writeLocalJson(LOCAL_INCOMING_CALLS_KEY, allCalls);
      }
    }
  }

  // Log call ended / declined bubble inside chat thread
  if (
    params.signal &&
    (params.status === 'rejected' || params.status === 'ended')
  ) {
    const sig = params.signal;
    const logText =
      params.status === 'rejected'
        ? `${sig.callType === 'video' ? '📹 Video' : '📞 Voice'} Call declined`
        : `${sig.callType === 'video' ? '📹 Video' : '📞 Voice'} Call ended`;
    await sendChatMessage({
      chatId: sig.chatId || buildChatId(sig.callerId, sig.receiverId),
      sender: {
        userId: sig.receiverId,
        userName: sig.receiverName || 'User',
      },
      receiver: {
        userId: sig.callerId,
        userName: sig.callerName || 'Caller',
      },
      text: logText,
      property: sig.propertyTitle
        ? {
            propertyId: sig.propertyId || '',
            propertyTitle: sig.propertyTitle,
          }
        : undefined,
      isCallLog: true,
      callType: sig.callType,
    });
  }
}

export function subscribeToIncomingCall(
  userId: string,
  onCallChange: (call: IncomingCallSignal | null) => void
): () => void {
  const cleanUserId = sanitizeFirebaseKey(userId);
  if (!cleanUserId) {
    onCallChange(null);
    return () => {};
  }

  if (rtdbInstance) {
    const callRef = ref(rtdbInstance, `incoming_calls/${cleanUserId}`);
    const unsubscribe = onValue(callRef, (snapshot) => {
      const val = snapshot.val() as IncomingCallSignal | null;
      if (
        !val ||
        val.status === 'rejected' ||
        val.status === 'ended' ||
        Date.now() - (val.timestamp || 0) > 120000
      ) {
        onCallChange(null);
        return;
      }
      onCallChange(val);
    });
    return () => unsubscribe();
  }

  // Local fallback listener
  const emitLocal = () => {
    const allCalls = readLocalJson<Record<string, IncomingCallSignal>>(
      LOCAL_INCOMING_CALLS_KEY,
      {}
    );
    const val = allCalls[cleanUserId] || null;
    if (
      !val ||
      val.status === 'rejected' ||
      val.status === 'ended' ||
      Date.now() - (val.timestamp || 0) > 120000
    ) {
      onCallChange(null);
      return;
    }
    onCallChange(val);
  };

  emitLocal();
  localListeners.add(emitLocal);
  return () => {
    localListeners.delete(emitLocal);
  };
}
