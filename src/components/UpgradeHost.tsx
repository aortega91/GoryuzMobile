import React, { useEffect, useState } from 'react';

import UpgradeModal from '@components/UpgradeModal';
import { requiredPlanFor, ActionKey } from '@utilities/pricing';
import { subscribeUpgrade } from '@utilities/planRestricted';

interface Props {
  /** "Mejorar mi plan": Subscription. */
  onUpgrade: () => void;
}

/**
 * Mounted once (Home). Listens to the 403 `plan_restricted` bridge and to
 * locked buttons (`requestUpgrade`) and shows the invitation to the cheapest
 * plan that includes the action — the server's `requiredPlan` first, else the
 * tarifario's own answer.
 */
function UpgradeHost({ onUpgrade }: Props) {
  const [plan, setPlan] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(
    () =>
      subscribeUpgrade(({ action, requiredPlan }) => {
        const fromTarifario = action ? requiredPlanFor(action as ActionKey) : null;
        setPlan(requiredPlan ?? (fromTarifario !== 'free' ? fromTarifario : null));
        setVisible(true);
      }),
    [],
  );

  const close = () => setVisible(false);

  return (
    <UpgradeModal
      visible={visible}
      requiredPlan={plan}
      onClose={close}
      onUpgrade={() => {
        close();
        onUpgrade();
      }}
    />
  );
}

export default UpgradeHost;
