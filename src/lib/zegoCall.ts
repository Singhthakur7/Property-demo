import {
  CallType,
  IncomingCallSignal,
  initiateCallSignal,
  isZegoCloudConfigured,
  subscribeToIncomingCall,
  updateIncomingCallStatus,
  zegoEnvConfig,
} from './firebaseChat';

export interface JoinZegoRoomParams {
  container: HTMLElement;
  roomId: string;
  userId: string;
  userName: string;
  callType: CallType;
  onLeaveRoom?: () => void;
}

export interface ZegoRoomInstance {
  destroy?: () => void;
}

/**
 * Joins a 1-on-1 ZegoCloud Voice or Video Room using `@zegocloud/zego-uikit-prebuilt`
 * and environment credentials (`VITE_ZEGO_APP_ID`, `VITE_ZEGO_SERVER_SECRET`).
 *
 * - Voice Call: Audio-Only (`turnOnCameraWhenJoining: false`, `showMyCameraToggleButton: false`, `OneONoneCall`)
 * - Video Call: Full Video (`turnOnCameraWhenJoining: true`, `turnOnMicrophoneWhenJoining: true`, `OneONoneCall`)
 */
export async function joinZegoOneOnOneRoom(
  params: JoinZegoRoomParams
): Promise<ZegoRoomInstance> {
  const mod = await import('@zegocloud/zego-uikit-prebuilt');
  const ZegoUIKitPrebuilt = mod.ZegoUIKitPrebuilt;

  const cleanUserId =
    params.userId.replace(/[^a-zA-Z0-9_]/g, '_') || `user_${Date.now()}`;
  const cleanUserName = params.userName || 'Property User';

  const kitToken = ZegoUIKitPrebuilt.generateKitTokenForTest(
    zegoEnvConfig.appId,
    zegoEnvConfig.serverSecret,
    params.roomId,
    cleanUserId,
    cleanUserName
  );

  const zp = ZegoUIKitPrebuilt.create(kitToken);
  const isVoiceOnly = params.callType === 'voice';

  zp.joinRoom({
    container: params.container,
    scenario: {
      mode: ZegoUIKitPrebuilt.OneONoneCall,
    },
    turnOnCameraWhenJoining: !isVoiceOnly,
    turnOnMicrophoneWhenJoining: true,
    showMyCameraToggleButton: !isVoiceOnly,
    showMyMicrophoneToggleButton: true,
    showAudioVideoSettingsButton: true,
    showScreenSharingButton: !isVoiceOnly,
    showTextChat: false,
    showUserList: false,
    showPreJoinView: false,
    onLeaveRoom: () => {
      params.onLeaveRoom?.();
    },
  });

  return zp;
}

export {
  initiateCallSignal,
  isZegoCloudConfigured,
  subscribeToIncomingCall,
  updateIncomingCallStatus,
  zegoEnvConfig,
};
export type { CallType, IncomingCallSignal };
