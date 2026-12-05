export interface AstrologerStatusParams {
  isOnline?: boolean;
  isBusy?: boolean;
  isChatActive?: boolean;
  isCallActive?: boolean;
  isLiveActive?: boolean;
}

export const ONLINE_STATUS_COLOR = '#10B981';
export const OFFLINE_STATUS_COLOR = '#EF4444';
export const UNAVAILABLE_STATUS_COLOR = '#9CA3AF';
export const ACTION_ENABLED_COLOR = '#8CC63F';
export const ACTION_DISABLED_GREY = '#D1D5DB';
export const ACTION_DISABLED_TEXT_GREY = '#9CA3AF';

export const getAstrologerStatus = (astrologer: any) => {
  const isOnline = astrologer?.isOnline === true;
  const isBusy = astrologer?.isBusy === true;

  const isChatActive = astrologer?.isChatActive === true;
  const isCallActive = astrologer?.isCallActive === true;
  const isLiveActive = astrologer?.isLiveActive === true;

  // Chat/Call enabled only when online AND the matching channel is active
  const canChat = isOnline && isChatActive;
  const canCall = isOnline && isCallActive;
  const canGoLive = isOnline && isLiveActive;

  let status: 'online' | 'unavailable' | 'offline' = 'offline';
  let statusLabel = 'Offline';
  let color = OFFLINE_STATUS_COLOR;

  if (isOnline) {
    if (isChatActive || isCallActive) {
      status = 'online';
      statusLabel = 'Online';
      color = ONLINE_STATUS_COLOR;
    } else {
      status = 'unavailable';
      statusLabel = 'Unavailable';
      color = UNAVAILABLE_STATUS_COLOR;
    }
  }

  const getActionColors = (enabled: boolean) => {
    if (!isOnline) {
      return {
        // Fill uses former border color; white text for contrast on red
        backgroundColor: OFFLINE_STATUS_COLOR,
        onBackgroundColor: '#FFFFFF',
        borderColor: OFFLINE_STATUS_COLOR,
        iconColor: OFFLINE_STATUS_COLOR,
        textColor: OFFLINE_STATUS_COLOR,
      };
    }

    if (enabled) {
      return {
        // Fill uses former border color; white text for contrast on green
        backgroundColor: ACTION_ENABLED_COLOR,
        onBackgroundColor: '#FFFFFF',
        borderColor: ACTION_ENABLED_COLOR,
        iconColor: ACTION_ENABLED_COLOR,
        textColor: '#000000',
      };
    }

    return {
      // Fill uses former border color; dark text for contrast on grey
      backgroundColor: ACTION_DISABLED_GREY,
      onBackgroundColor: '#4B5563',
      borderColor: ACTION_DISABLED_GREY,
      iconColor: ACTION_DISABLED_TEXT_GREY,
      textColor: ACTION_DISABLED_TEXT_GREY,
    };
  };

  return {
    status,
    statusLabel,
    color,

    isOnline,
    isBusy,
    isChatActive,
    isCallActive,

    canChat,
    canCall,
    canGoLive,

    getActionColors,
  };
};
