import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  Firestore,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { appConfig } from '../config/appConfig';
import { triggerPropertyPushNotification } from './oneSignal';

// ============================================================================
// 1. ENVIRONMENT & FIREBASE CLOUD FIRESTORE INITIALIZATION
//    STRICT DATA ISOLATION: All collections are prefixed with `property_`
//    - `property_chats/{chatId}`
//    - `property_chats/{chatId}/messages/{msgId}`
//    - `property_incoming_calls/{receiverId}`
// ============================================================================

export const COLL_PROPERTY_CHATS = 'property_chats';
export const COLL_PROPERTY_MESSAGES = 'messages';
export const COLL_PROPERTY_INCOMING_CALLS = 'property_incoming_calls';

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
    readViteEnv('VITE_FIREBASE_API_KEY') ||
    appConfig.firebase.apiKey ||
    'AIzaSyAmZo58NV9TFlRTSkca6TQy-3gFWEh9xMg',
  authDomain:
    readViteEnv('VITE_FIREBASE_AUTH_DOMAIN') ||
    appConfig.firebase.authDomain ||
    'hardware-house-a51bd.firebaseapp.com',
  projectId:
    readViteEnv('VITE_FIREBASE_PROJECT_ID') ||
    appConfig.firebase.projectId ||
    'hardware-house-a51bd',
  storageBucket:
    readViteEnv('VITE_FIREBASE_STORAGE_BUCKET') ||
    appConfig.firebase.storageBucket ||
    'hardware-house-a51bd.firebasestorage.app',
  messagingSenderId:
    readViteEnv('VITE_FIREBASE_MESSAGING_SENDER_ID') ||
    appConfig.firebase.messagingSenderId ||
    '843008004545',
  appId:
    readViteEnv('VITE_FIREBASE_APP_ID') ||
    appConfig.firebase.appId ||
    '1:843008004545:web:7e4347bb2268bd1c87df40',
  measurementId:
    readViteEnv('VITE_FIREBASE_MEASUREMENT_ID') ||
    appConfig.firebase.measurementId ||
    'G-Y17PK45TMT',
};

export const zegoEnvConfig = {
  appId: Number(
    readViteEnv('VITE_ZEGO_APP_ID') ||
      readViteEnv('VITE_ZEGOCLOUD_APP_ID') ||
      appConfig.zego.appId ||
      761605861
  ),
  appSign:
    readViteEnv('VITE_ZEGO_APP_SIGN') ||
    appConfig.zego.appSign ||
    '30abb047822f246e00ecb7b574351475d7999a911fa7af208a41d0381601a115',
  serverSecret:
    readViteEnv('VITE_ZEGO_SERVER_SECRET') ||
    readViteEnv('VITE_ZEGOCLOUD_SERVER_SECRET') ||
    appConfig.zego.serverSecret ||
    '',
};

export const isFirebaseChatConfigured = Boolean(
  firebaseEnvConfig.apiKey &&
    firebaseEnvConfig.projectId &&
    !firebaseEnvConfig.apiKey.startsWith('YOUR_')
);

// Backward-compatible alias for UI components
export const isFirebaseRtdbConfigured = isFirebaseChatConfigured;

export const isZegoCloudConfigured = Boolean(
  zegoEnvConfig.appId > 0 &&
    zegoEnvConfig.serverSecret &&
    !zegoEnvConfig.serverSecret.startsWith('YOUR_')
);

let firebaseAppInstance: FirebaseApp | null = null;
let firestoreInstance: Firestore | null = null;

if (isFirebaseChatConfigured) {
  try {
    firebaseAppInstance =
      getApps().length > 0 ? getApp() : initializeApp(firebaseEnvConfig);
    firestoreInstance = getFirestore(firebaseAppInstance);
  } catch (err) {
    console.warn('[firebaseChat] Could not initialize Firebase Firestore:', err);
    firebaseAppInstance = null;
    firestoreInstance = null;
  }
}

export { firebaseAppInstance, firestoreInstance };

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
  createdAt?: number;
  timestamp: number;
}

interface FirestoreChatDoc {
  chatId: string;
  participants: string[];
  participantMeta?: Record<
    string,
    {
      userName: string;
      userAvatar: string;
      role: string;
    }
  >;
  propertyId?: string;
  propertyTitle: string;
  propertyPrice?: number;
  propertyLocation?: string;
  propertyImage?: string;
  lastMessage: string;
  updatedAt: number;
  unreadBy?: Record<string, number>;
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
// 4. LOCAL MIRROR STORE (INSTANT CROSS-TAB SYNC + FALLBACK IF OFFLINE)
// ============================================================================

const LOCAL_CHATS_KEY = 'property_firestore_fallback_chats_v1';
const LOCAL_USER_CHATS_KEY = 'property_firestore_fallback_user_chats_v1';
const LOCAL_INCOMING_CALLS_KEY = 'property_firestore_fallback_calls_v1';

type LocalEventCallback = () => void;
const localListeners = new Set<LocalEventCallback>();

let broadcastChannel: BroadcastChannel | null = null;
try {
  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    broadcastChannel = new BroadcastChannel(
      'property_firebase_firestore_fallback'
    );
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

function mapFirestoreChatDocToSummary(
  data: FirestoreChatDoc,
  currentUserId: string
): UserChatSummary {
  const participants = Array.isArray(data.participants)
    ? data.participants
    : [];
  const otherUserId =
    participants.find((p) => p !== currentUserId) ||
    participants[0] ||
    'agent';
  const meta = data.participantMeta?.[otherUserId];

  return {
    chatId: data.chatId,
    otherUserId,
    otherUserName: meta?.userName || 'Property Contact',
    otherUserAvatar: meta?.userAvatar || '',
    otherUserRole: meta?.role || 'agent',
    propertyId: data.propertyId || '',
    propertyTitle: data.propertyTitle || 'Property Inquiry',
    propertyPrice: data.propertyPrice || 0,
    propertyLocation: data.propertyLocation || '',
    propertyImage: data.propertyImage || '',
    lastMessage: data.lastMessage || '',
    lastTimestamp: Number(data.updatedAt) || Date.now(),
    unreadCount: Number(data.unreadBy?.[currentUserId]) || 0,
  };
}

// ============================================================================
// 5. CONVERSATION & MESSAGE OPERATIONS (CLOUD FIRESTORE `property_chats`)
//    NOTE: NO MESSAGE DELETION / UNSEND / CLEAR CHAT FUNCTIONS EXIST BY DESIGN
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

  // Always update local mirror first for instant UI responsiveness
  const allUserChats = readLocalJson<
    Record<string, Record<string, UserChatSummary>>
  >(LOCAL_USER_CHATS_KEY, {});
  const senderMap = allUserChats[senderId] || {};
  const receiverMap = allUserChats[receiverId] || {};

  const existingLocalSender = senderMap[chatId];
  const existingLocalReceiver = receiverMap[chatId];

  const defaultTitle =
    params.property?.propertyTitle ||
    existingLocalSender?.propertyTitle ||
    existingLocalReceiver?.propertyTitle ||
    'General Property Inquiry';
  const defaultPropertyId =
    params.property?.propertyId ||
    existingLocalSender?.propertyId ||
    existingLocalReceiver?.propertyId ||
    '';

  senderMap[chatId] = {
    chatId,
    otherUserId: receiverId,
    otherUserName: params.otherUser.userName || 'Property Agent',
    otherUserAvatar: params.otherUser.userAvatar || '',
    otherUserRole: params.otherUser.role || 'agent',
    propertyId: defaultPropertyId,
    propertyTitle: defaultTitle,
    propertyPrice:
      params.property?.propertyPrice ?? existingLocalSender?.propertyPrice,
    propertyLocation:
      params.property?.propertyLocation ||
      existingLocalSender?.propertyLocation,
    propertyImage:
      params.property?.propertyImage || existingLocalSender?.propertyImage,
    lastMessage:
      existingLocalSender?.lastMessage || `Inquiry: ${defaultTitle}`,
    lastTimestamp: existingLocalSender?.lastTimestamp || now,
    unreadCount: existingLocalSender?.unreadCount || 0,
  };

  receiverMap[chatId] = {
    chatId,
    otherUserId: senderId,
    otherUserName: params.currentUser.userName || 'Verified Buyer',
    otherUserAvatar: params.currentUser.userAvatar || '',
    otherUserRole: params.currentUser.role || 'buyer',
    propertyId: defaultPropertyId,
    propertyTitle: defaultTitle,
    propertyPrice:
      params.property?.propertyPrice ?? existingLocalReceiver?.propertyPrice,
    propertyLocation:
      params.property?.propertyLocation ||
      existingLocalReceiver?.propertyLocation,
    propertyImage:
      params.property?.propertyImage || existingLocalReceiver?.propertyImage,
    lastMessage:
      existingLocalReceiver?.lastMessage || `Inquiry: ${defaultTitle}`,
    lastTimestamp: existingLocalReceiver?.lastTimestamp || now,
    unreadCount: existingLocalReceiver?.unreadCount || 0,
  };

  allUserChats[senderId] = senderMap;
  allUserChats[receiverId] = receiverMap;
  writeLocalJson(LOCAL_USER_CHATS_KEY, allUserChats);

  // Sync to Cloud Firestore `property_chats/{chatId}`
  if (firestoreInstance) {
    try {
      const chatDocRef = doc(firestoreInstance, COLL_PROPERTY_CHATS, chatId);
      const snap = await getDoc(chatDocRef);
      const existing = (
        snap.exists() ? snap.data() : {}
      ) as Partial<FirestoreChatDoc>;

      const propertyTitle =
        params.property?.propertyTitle ||
        existing.propertyTitle ||
        defaultTitle;
      const propertyId =
        params.property?.propertyId || existing.propertyId || defaultPropertyId;
      const propertyPrice =
        params.property?.propertyPrice ?? existing.propertyPrice ?? 0;
      const propertyLocation =
        params.property?.propertyLocation || existing.propertyLocation || '';
      const propertyImage =
        params.property?.propertyImage || existing.propertyImage || '';

      const participantMeta = {
        ...(existing.participantMeta || {}),
        [senderId]: {
          userName:
            params.currentUser.userName ||
            existing.participantMeta?.[senderId]?.userName ||
            'Verified Buyer',
          userAvatar:
            params.currentUser.userAvatar ||
            existing.participantMeta?.[senderId]?.userAvatar ||
            '',
          role:
            params.currentUser.role ||
            existing.participantMeta?.[senderId]?.role ||
            'buyer',
        },
        [receiverId]: {
          userName:
            params.otherUser.userName ||
            existing.participantMeta?.[receiverId]?.userName ||
            'Property Agent',
          userAvatar:
            params.otherUser.userAvatar ||
            existing.participantMeta?.[receiverId]?.userAvatar ||
            '',
          role:
            params.otherUser.role ||
            existing.participantMeta?.[receiverId]?.role ||
            'agent',
        },
      };

      const unreadBy = {
        [senderId]: Number(existing.unreadBy?.[senderId]) || 0,
        [receiverId]: Number(existing.unreadBy?.[receiverId]) || 0,
      };

      const payload: FirestoreChatDoc = {
        chatId,
        participants: Array.from(new Set([senderId, receiverId])),
        participantMeta,
        propertyId,
        propertyTitle,
        propertyPrice,
        propertyLocation,
        propertyImage,
        lastMessage: existing.lastMessage || `Inquiry: ${propertyTitle}`,
        updatedAt: existing.updatedAt || now,
        unreadBy,
      };

      await setDoc(chatDocRef, payload, { merge: true });
    } catch (err) {
      console.warn('[firebaseChat] ensureConversation Firestore fallback:', err);
    }
  }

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
  const msgId = `msg_${timestamp}_${Math.random().toString(36).slice(2, 7)}`;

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

  const fullMessage: ChatMessage = { id: msgId, ...messagePayload };

  // 1. Update local mirror immediately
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

  // 2. Write to Cloud Firestore:
  //    - `property_chats/{chatId}/messages/{msgId}`
  //    - `property_chats/{chatId}`
  if (firestoreInstance) {
    try {
      const chatDocRef = doc(firestoreInstance, COLL_PROPERTY_CHATS, chatId);
      const msgDocRef = doc(
        firestoreInstance,
        COLL_PROPERTY_CHATS,
        chatId,
        COLL_PROPERTY_MESSAGES,
        msgId
      );

      const chatSnap = await getDoc(chatDocRef);
      const existingChat = (
        chatSnap.exists() ? chatSnap.data() : {}
      ) as Partial<FirestoreChatDoc>;

      const prevReceiverUnread =
        Number(existingChat.unreadBy?.[receiverId]) || 0;

      const updatedChatDoc: FirestoreChatDoc = {
        chatId,
        participants: Array.from(new Set([senderId, receiverId])),
        participantMeta: {
          ...(existingChat.participantMeta || {}),
          [senderId]: {
            userName:
              params.sender.userName ||
              existingChat.participantMeta?.[senderId]?.userName ||
              'Buyer',
            userAvatar:
              params.sender.userAvatar ||
              existingChat.participantMeta?.[senderId]?.userAvatar ||
              '',
            role:
              params.sender.role ||
              existingChat.participantMeta?.[senderId]?.role ||
              'buyer',
          },
          [receiverId]: {
            userName:
              params.receiver.userName ||
              existingChat.participantMeta?.[receiverId]?.userName ||
              'Property Owner',
            userAvatar:
              params.receiver.userAvatar ||
              existingChat.participantMeta?.[receiverId]?.userAvatar ||
              '',
            role:
              params.receiver.role ||
              existingChat.participantMeta?.[receiverId]?.role ||
              'agent',
          },
        },
        propertyId:
          params.property?.propertyId || existingChat.propertyId || '',
        propertyTitle:
          params.property?.propertyTitle ||
          existingChat.propertyTitle ||
          propertyTitle,
        propertyPrice:
          params.property?.propertyPrice ?? existingChat.propertyPrice ?? 0,
        propertyLocation:
          params.property?.propertyLocation ||
          existingChat.propertyLocation ||
          '',
        propertyImage:
          params.property?.propertyImage || existingChat.propertyImage || '',
        lastMessage: cleanText,
        updatedAt: timestamp,
        unreadBy: {
          ...(existingChat.unreadBy || {}),
          [senderId]: 0,
          [receiverId]: prevReceiverUnread + 1,
        },
      };

      await Promise.all([
        setDoc(msgDocRef, messagePayload),
        setDoc(chatDocRef, updatedChatDoc, { merge: true }),
      ]);
    } catch (err) {
      console.warn('[firebaseChat] sendChatMessage Firestore fallback:', err);
    }
  }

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

  // Update local mirror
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

  // Update Cloud Firestore `property_chats/{chatId}`
  if (firestoreInstance) {
    try {
      const chatDocRef = doc(firestoreInstance, COLL_PROPERTY_CHATS, chatId);
      const chatSnap = await getDoc(chatDocRef);
      if (chatSnap.exists()) {
        const data = chatSnap.data() as FirestoreChatDoc;
        const currentUnread = Number(data.unreadBy?.[cleanUserId]) || 0;
        if (currentUnread > 0) {
          await updateDoc(chatDocRef, {
            [`unreadBy.${cleanUserId}`]: 0,
          });
        }
      }

      const msgsCollRef = collection(
        firestoreInstance,
        COLL_PROPERTY_CHATS,
        chatId,
        COLL_PROPERTY_MESSAGES
      );
      const msgsSnap = await getDocs(msgsCollRef);
      const updates: Promise<void>[] = [];
      msgsSnap.forEach((docSnap) => {
        const msg = docSnap.data() as ChatMessage;
        if (msg && msg.senderId !== cleanUserId && !msg.seen) {
          updates.push(updateDoc(docSnap.ref, { seen: true }));
        }
      });
      if (updates.length > 0) {
        await Promise.all(updates);
      }
    } catch {
      // ignore offline or rule restriction
    }
  }
}

export function subscribeToUserChats(
  userId: string,
  onUpdate: (chats: UserChatSummary[], totalUnread: number) => void
): () => void {
  const cleanUserId = sanitizeFirebaseKey(userId);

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

  if (firestoreInstance) {
    try {
      const chatsQuery = query(
        collection(firestoreInstance, COLL_PROPERTY_CHATS),
        where('participants', 'array-contains', cleanUserId)
      );

      const unsubscribe = onSnapshot(
        chatsQuery,
        (snapshot) => {
          const firestoreList: UserChatSummary[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data() as FirestoreChatDoc;
            firestoreList.push(
              mapFirestoreChatDocToSummary(
                { ...data, chatId: data.chatId || docSnap.id },
                cleanUserId
              )
            );
          });

          // Merge with any local-only conversations so preview testing never loses state
          const allUserChats = readLocalJson<
            Record<string, Record<string, UserChatSummary>>
          >(LOCAL_USER_CHATS_KEY, {});
          const localMap = allUserChats[cleanUserId] || {};
          const mergedMap = new Map<string, UserChatSummary>();

          Object.values(localMap).forEach((item) => {
            mergedMap.set(item.chatId, item);
          });
          firestoreList.forEach((item) => {
            mergedMap.set(item.chatId, item);
          });

          const list = Array.from(mergedMap.values()).sort(
            (a, b) => (b.lastTimestamp || 0) - (a.lastTimestamp || 0)
          );
          const totalUnread = list.reduce(
            (sum, c) => sum + (Number(c.unreadCount) || 0),
            0
          );
          onUpdate(list, totalUnread);
        },
        () => {
          // On Firestore permission or network error, fall back cleanly to local state
          emitLocal();
        }
      );

      localListeners.add(emitLocal);
      return () => {
        localListeners.delete(emitLocal);
        unsubscribe();
      };
    } catch {
      // Fallback below
    }
  }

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

  if (firestoreInstance) {
    try {
      const messagesCollRef = collection(
        firestoreInstance,
        COLL_PROPERTY_CHATS,
        chatId,
        COLL_PROPERTY_MESSAGES
      );

      const unsubscribe = onSnapshot(
        messagesCollRef,
        (snapshot) => {
          const firestoreMsgs: ChatMessage[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data() as Omit<ChatMessage, 'id'>;
            firestoreMsgs.push({
              id: docSnap.id,
              ...data,
            });
          });

          const allChats = readLocalJson<Record<string, ChatMessage[]>>(
            LOCAL_CHATS_KEY,
            {}
          );
          const localMsgs = allChats[chatId] || [];
          const mergedMap = new Map<string, ChatMessage>();
          localMsgs.forEach((m) => mergedMap.set(m.id, m));
          firestoreMsgs.forEach((m) => mergedMap.set(m.id, m));

          const list = Array.from(mergedMap.values()).sort(
            (a, b) => (a.timestamp || 0) - (b.timestamp || 0)
          );
          onUpdate(list);
        },
        () => {
          emitLocal();
        }
      );

      localListeners.add(emitLocal);
      return () => {
        localListeners.delete(emitLocal);
        unsubscribe();
      };
    } catch {
      // Fallback below
    }
  }

  emitLocal();
  localListeners.add(emitLocal);
  return () => {
    localListeners.delete(emitLocal);
  };
}

// ============================================================================
// 6. REAL-TIME VOICE & VIDEO CALL SIGNALING (`property_incoming_calls/{receiverId}`)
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
    createdAt: timestamp,
    timestamp,
  };

  // Update local mirror first
  const allCalls = readLocalJson<Record<string, IncomingCallSignal>>(
    LOCAL_INCOMING_CALLS_KEY,
    {}
  );
  allCalls[receiverId] = signal;
  writeLocalJson(LOCAL_INCOMING_CALLS_KEY, allCalls);

  // Write to Cloud Firestore `property_incoming_calls/{receiverId}`
  if (firestoreInstance) {
    try {
      const callDocRef = doc(
        firestoreInstance,
        COLL_PROPERTY_INCOMING_CALLS,
        receiverId
      );
      await setDoc(callDocRef, signal);
    } catch (err) {
      console.warn('[firebaseChat] initiateCallSignal Firestore fallback:', err);
    }
  }

  // Automatically log call start bubble inside the chat thread
  const callLabel =
    params.callType === 'video'
      ? '📹 Video Call started'
      : '📞 Voice Call started';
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

  // Update local mirror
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

  // Update Cloud Firestore `property_incoming_calls/{receiverId}`
  if (firestoreInstance) {
    try {
      const callDocRef = doc(
        firestoreInstance,
        COLL_PROPERTY_INCOMING_CALLS,
        cleanReceiverId
      );
      if (params.status === 'accepted') {
        await setDoc(callDocRef, { status: 'accepted' }, { merge: true });
      } else {
        await setDoc(callDocRef, { status: params.status }, { merge: true });
        setTimeout(() => {
          if (firestoreInstance) {
            deleteDoc(
              doc(
                firestoreInstance,
                COLL_PROPERTY_INCOMING_CALLS,
                cleanReceiverId
              )
            ).catch(() => {});
          }
        }, 1200);
      }
    } catch {
      // ignore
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

  const emitLocal = () => {
    const allCalls = readLocalJson<Record<string, IncomingCallSignal>>(
      LOCAL_INCOMING_CALLS_KEY,
      {}
    );
    const val = allCalls[cleanUserId] || null;
    const createdTs = val?.createdAt || val?.timestamp || 0;
    if (
      !val ||
      val.status === 'rejected' ||
      val.status === 'ended' ||
      Date.now() - createdTs > 120000
    ) {
      onCallChange(null);
      return;
    }
    onCallChange(val);
  };

  if (firestoreInstance) {
    try {
      const callDocRef = doc(
        firestoreInstance,
        COLL_PROPERTY_INCOMING_CALLS,
        cleanUserId
      );
      const unsubscribe = onSnapshot(
        callDocRef,
        (docSnap) => {
          if (!docSnap.exists()) {
            emitLocal();
            return;
          }
          const val = docSnap.data() as IncomingCallSignal;
          const createdTs = val.createdAt || val.timestamp || 0;
          if (
            !val ||
            val.status === 'rejected' ||
            val.status === 'ended' ||
            Date.now() - createdTs > 120000
          ) {
            onCallChange(null);
            return;
          }
          onCallChange(val);
        },
        () => {
          emitLocal();
        }
      );

      localListeners.add(emitLocal);
      return () => {
        localListeners.delete(emitLocal);
        unsubscribe();
      };
    } catch {
      // Fallback below
    }
  }

  emitLocal();
  localListeners.add(emitLocal);
  return () => {
    localListeners.delete(emitLocal);
  };
}
