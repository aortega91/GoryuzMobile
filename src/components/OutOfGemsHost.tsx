import React, { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import OutOfGemsModal from '@components/OutOfGemsModal';
import { requestEarnGems } from '@features/ads/earnGems';
import useRewardedAds from '@features/ads/useRewardedAds';
import { OutOfGemsDetail, subscribeOutOfGems } from '@utilities/outOfGems';

// iOS can't present a modal while this one is still fading out.
const NEXT_MODAL_DELAY_MS = Platform.OS === 'ios' ? 400 : 0;

interface Props {
  /** "Comprar gemas": Subscription (Recargas). */
  onGetGems: () => void;
}

/**
 * Mounted once (Home). Listens to the 402 bridge and shows "Te faltan gemas".
 * A request without detail keeps the one the 402 just set — the bridge fires
 * first and a screen often asks again right after (zena App.tsx). The detail
 * is cleared on close.
 */
function OutOfGemsHost({ onGetGems }: Props) {
  const rewarded = useRewardedAds();
  const [visible, setVisible] = useState(false);
  const [detail, setDetail] = useState<OutOfGemsDetail | null>(null);

  useEffect(
    () =>
      subscribeOutOfGems(next => {
        if (next) setDetail(next);
        setVisible(true);
      }),
    [],
  );

  const close = () => {
    setVisible(false);
    setDetail(null);
  };

  return (
    <OutOfGemsModal
      visible={visible}
      detail={detail}
      onClose={close}
      adGems={rewarded && rewarded.remaining > 0 ? rewarded.gems : null}
      onEarnGems={() => {
        close();
        setTimeout(requestEarnGems, NEXT_MODAL_DELAY_MS);
      }}
      onGetGems={() => {
        close();
        onGetGems();
      }}
    />
  );
}

export default OutOfGemsHost;
