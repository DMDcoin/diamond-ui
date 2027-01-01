'use client';

import { useEffect, useMemo, useState } from 'react';
import BigNumber from 'bignumber.js';
import { useIsPrivacyMode } from '@/contexts';
import { useStakingContext } from '@/contexts/Staking';
import { useWeb3Context } from '@/contexts/Web3';
import { getCachedBatchNodeStats, getCachedStakerRewardStats } from '@/lib/rewardStatsCache';
import type { BatchNodeRewardStats, StakerRewardStats } from '@/types/rewards';

export function useStakerStats() {
  const { userWallet } = useWeb3Context();
  const { myPool, pools, myTotalStake } = useStakingContext();
  const isPrivacyMode = useIsPrivacyMode();

  const [stakerRewardStats, setStakerRewardStats] = useState<StakerRewardStats | null>(null);
  const [stakerNodeStatsMap, setStakerNodeStatsMap] = useState<Record<string, BatchNodeRewardStats>>({});
  const [isLoadingStakerStats, setIsLoadingStakerStats] = useState(false);

  const stakedValidators = useMemo(() => {
    return pools.filter(pool =>
      (BigNumber(pool.myStake ?? 0).isGreaterThan(0) ||
        BigNumber(pool.orderedWithdrawAmount ?? 0).isGreaterThan(0)) &&
      pool.stakingAddress !== userWallet.myAddr
    );
  }, [pools, userWallet.myAddr]);

  const myDelegatedStakeWei = useMemo(() => {
    if (myPool) {
      return new BigNumber(0);
    }
    return myTotalStake || new BigNumber(0);
  }, [myPool, myTotalStake]);

  const myPendingWithdrawWei = useMemo(() => {
    return stakedValidators.reduce(
      (sum, v) => sum.plus(new BigNumber(v.orderedWithdrawAmount ?? 0)),
      new BigNumber(0)
    );
  }, [stakedValidators]);

  useEffect(() => {
    if (!userWallet.myAddr || isPrivacyMode) return;
    setIsLoadingStakerStats(true);
    getCachedStakerRewardStats(userWallet.myAddr)
      .then(data => { if (data) setStakerRewardStats(data); })
      .catch(() => {})
      .finally(() => setIsLoadingStakerStats(false));
  }, [userWallet.myAddr, isPrivacyMode]);

  useEffect(() => {
    if (!stakedValidators.length || isPrivacyMode) return;
    const addresses = stakedValidators.map(p => p.stakingAddress.toLowerCase());
    getCachedBatchNodeStats(addresses)
      .then(data => setStakerNodeStatsMap(data))
      .catch(() => {});
  }, [stakedValidators, isPrivacyMode]);

  return {
    stakedValidators,
    stakerRewardStats,
    stakerNodeStatsMap,
    isLoadingStakerStats,
    myDelegatedStakeWei,
    myPendingWithdrawWei,
  };
}

export type StakerStats = ReturnType<typeof useStakerStats>;
