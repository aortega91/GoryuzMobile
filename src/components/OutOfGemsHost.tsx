import React, { useEffect, useState } from 'react';

import OutOfGemsModal from '@components/OutOfGemsModal';
import { OutOfGemsDetail, subscribeOutOfGems } from '@utilities/outOfGems';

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
      onGetGems={() => {
        close();
        onGetGems();
      }}
    />
  );
}

export default OutOfGemsHost;
