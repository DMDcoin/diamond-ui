import Link from 'next/link';
import BigNumber from 'bignumber.js';
import { useMemo } from 'react';
import InfoTooltip from '@/components/InfoTooltip';
import { useIsPrivacyMode } from '@/contexts';
import { useStakingContext } from '@/contexts/Staking';
import type { StakerStats } from '@/hooks/useStakerStats';
import { truncateAddress } from '@/utils/common';
import { formatApy, formatDmd, formatDmdFromWei, formatRpt30 } from '@/utils/format';

export default function DelegatorStats({
  stakedValidators,
  stakerRewardStats,
  stakerNodeStatsMap,
  isLoadingStakerStats,
  myDelegatedStakeWei,
  myPendingWithdrawWei,
}: StakerStats) {
  const { myTotalStake } = useStakingContext();
  const isPrivacyMode = useIsPrivacyMode();

  const portfolioApy = useMemo(() => {
    if (!stakerRewardStats || !myTotalStake || BigNumber(myTotalStake).isZero()) return null;
    const rewards = BigNumber(stakerRewardStats.total_rewards_30d);
    const stakeInDmd = BigNumber(myTotalStake).dividedBy(1e18);
    return rewards.dividedBy(stakeInDmd).multipliedBy(12).multipliedBy(100);
  }, [stakerRewardStats, myTotalStake]);

  const avgRpt30 = useMemo(() => {
    const entries = stakedValidators
      .map(v => stakerNodeStatsMap[v.stakingAddress.toLowerCase()]?.rpt30)
      .filter((v): v is number => v != null);
    if (!entries.length) return null;
    return entries.reduce((a, b) => a + b, 0) / entries.length;
  }, [stakedValidators, stakerNodeStatsMap]);

  const bestValidator = useMemo(() => {
    return stakedValidators.reduce<{ addr: string; rpt30: number } | null>((best, v) => {
      const rpt30 = stakerNodeStatsMap[v.stakingAddress.toLowerCase()]?.rpt30;
      if (rpt30 == null) return best;
      if (!best || rpt30 > best.rpt30) return { addr: v.stakingAddress, rpt30 };
      return best;
    }, null);
  }, [stakedValidators, stakerNodeStatsMap]);

  return (
    <div className="dp2-stats-bar">
      <div className="dp2-stat-item">
        <div className="dp2-stat-label">
          Total Delegated Stake
          <InfoTooltip content={<div><p>The total amount of DMD you've delegated across all validators.</p></div>}>
            <i className="fas fa-info-circle info-icon" aria-hidden="true"></i>
          </InfoTooltip>
        </div>
        <div className="dp2-stat-value dp2-stat-value--teal">
          {isPrivacyMode ? '—' : formatDmdFromWei(myDelegatedStakeWei)}
        </div>
        <div className="dp2-stat-sub">
          across {stakedValidators.length} validator{stakedValidators.length !== 1 ? 's' : ''}
          {!isPrivacyMode && myPendingWithdrawWei.isGreaterThan(0)
            && ` · ${formatDmdFromWei(myPendingWithdrawWei)} ordered`}
        </div>
      </div>

      <div className="dp2-stat-item dp2-stat-item--sep">
        <div className="dp2-stat-label">
          Total Rewards 30d
          <InfoTooltip content={<div><p>Total DMD rewards earned from all your staked validators over the past 30 days.</p></div>}>
            <i className="fas fa-info-circle info-icon" aria-hidden="true"></i>
          </InfoTooltip>
        </div>
        <div className="dp2-stat-value dp2-stat-value--teal">
          {isPrivacyMode ? '—' : isLoadingStakerStats ? '...' : stakerRewardStats ? formatDmd(stakerRewardStats.total_rewards_30d) : '—'}
        </div>
        <div className="dp2-stat-sub">last 30d</div>
      </div>

      <div className="dp2-stat-item dp2-stat-item--sep">
        <div className="dp2-stat-label">
          Portfolio APY
          <InfoTooltip content={<div><p>Historical annualized return based on the delegator rewards earned by your staking portfolio during the last 30 days. This value excludes validator owner reward shares and does not guarantee future rewards.</p></div>}>
            <i className="fas fa-info-circle info-icon" aria-hidden="true"></i>
          </InfoTooltip>
        </div>
        <div className="dp2-stat-value dp2-stat-value--teal">
          {isPrivacyMode ? '—' : isLoadingStakerStats ? '...' : formatApy(portfolioApy)}
        </div>
        <div className="dp2-stat-sub">estimated</div>
      </div>

      <div className="dp2-stat-item dp2-stat-item--sep">
        <div className="dp2-stat-label">
          Avg RpT30
          <InfoTooltip content={<div><p>Average historical rewards earned per 1000 DMD across the validators you delegated to during the last 30 days. This value is based on delegator rewards only and excludes validator owner reward shares.</p></div>}>
            <i className="fas fa-info-circle info-icon" aria-hidden="true"></i>
          </InfoTooltip>
        </div>
        <div className="dp2-stat-value dp2-stat-value--teal">
          {isPrivacyMode ? '—' : formatRpt30(avgRpt30)}
        </div>
        <div className="dp2-stat-sub">per 1000 / 30d</div>
      </div>

      <div className="dp2-stat-item dp2-stat-item--sep dp2-stat-item--address">
        <div className="dp2-stat-label">
          Best Validator
          <InfoTooltip content={<div><p>The validator you're staked with that has the highest RpT30 (rewards per 1,000 DMD / 30d).</p></div>}>
            <i className="fas fa-info-circle info-icon" aria-hidden="true"></i>
          </InfoTooltip>
        </div>
        <div className="dp2-stat-value dp2-stat-value--teal dp2-stat-value--link dp2-stat-value--address">
          {isPrivacyMode ? '—' : bestValidator
            ? <Link href={`/validators/${bestValidator.addr}`} title={bestValidator.addr}>{truncateAddress(bestValidator.addr)}</Link>
            : '—'}
        </div>
        <div className="dp2-stat-sub">
          {!isPrivacyMode && bestValidator ? `RpT30: ${formatRpt30(bestValidator.rpt30, { unit: false })}` : '—'}
        </div>
      </div>
    </div>
  );
}
