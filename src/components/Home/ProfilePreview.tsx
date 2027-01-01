import { useEffect } from 'react';
import DelegatorStats from '@/components/Profile/DelegatorStats';
import ValidatorOverview from '@/components/Profile/ValidatorOverview';
import { useDaoContext } from '@/contexts/DAO';
import { useStakingContext } from '@/contexts/Staking';
import { useWeb3Context } from '@/contexts/Web3';
import { useStakerStats } from '@/hooks/useStakerStats';
import logger from '@/utils/logger';

export default function ProfilePreview() {
  const { userWallet, web3Initialized } = useWeb3Context();
  const { myPool, stakesSyncedFor } = useStakingContext();
  const { allDaoProposals, getHistoricProposals } = useDaoContext();
  const stakerStats = useStakerStats();

  const hasValidator = Boolean(myPool);

  useEffect(() => {
    if (!hasValidator || !web3Initialized || allDaoProposals.length) return;
    getHistoricProposals().catch((error) => logger.log('Error fetching proposals:', error));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasValidator, web3Initialized]);

  if (stakesSyncedFor !== userWallet.myAddr) {
    return <div className="home-preview-card home-preview-empty">Loading...</div>;
  }

  return (
    <div className="profile-page">
      {hasValidator ? (
        <div className="validator-dashboard">
          <ValidatorOverview preview />
        </div>
      ) : (
        <DelegatorStats {...stakerStats} />
      )}
    </div>
  );
}
