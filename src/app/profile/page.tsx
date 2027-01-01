'use client'

import '../page.css';
import './Profile.css';
import Link from 'next/link';
import BigNumber from 'bignumber.js';
import copy from 'copy-to-clipboard';
import { toast } from 'react-toastify';
import { useMemo, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatApy, formatCount, formatDmd, formatDmdFromWei } from '@/utils/format';
import { useWeb3Context } from '@/contexts/Web3';
import InfoTooltip from '@/components/InfoTooltip';
import { useStakingContext } from '@/contexts/Staking';
import { useIsPrivacyMode } from '@/contexts';
import { useWalletConnect } from '@/contexts/WalletConnect';
import UnstakeModal from '@/components/Modals/Unstake/UnstakeModal';
import CreatePoolModal from '@/components/Modals/CreatePool/CreatePoolModal';
import StakeHistoryModal from '@/components/Modals/StakeHistory/StakeHistoryModal';
import RewardsHistoryModal from '@/components/Modals/RewardsHistory/RewardsHistoryModal';
import type { BatchNodeRewardStats, NodeDailyReward } from '@/types/rewards';
import {
  getCachedBatchNodeStats,
  getCachedNodeDailyRewards,
  getCachedStakerRewards30d,
} from '@/lib/rewardStatsCache';
import type { RewardsRange } from '@/lib/rewardStatsCache';
import { mapDailyRewardsToChartPoints } from '@/utils/rewardAggregation';
import ComposedChart from '@/components/Charts/ComposedChart';
import '@/components/Charts/Charts.css';
import ValidatorCell from '@/components/ValidatorCell';
import Aep30Badge from '@/components/Aep30Badge';
import SaturationBar from '@/components/SaturationBar';
import Rpt30Cell from '@/components/Rpt30Cell';
import OrderedStakeTag, { isOrderClaimable } from '@/components/OrderedStakeTag';
import ProfileIdentityHeader from '@/components/DMDNames/ProfileIdentityHeader';
import DelegatorStats from '@/components/Profile/DelegatorStats';
import ValidatorOverview from '@/components/Profile/ValidatorOverview';
import { useStakerStats } from '@/hooks/useStakerStats';
import { useWalletDmdName } from '@/hooks/useWalletDmdName';
import { useDmdNamesForAddresses } from '@/hooks/useDmdNamesForAddresses';
import type { Pool } from '@/contexts/types/models';

const getPoolStatus = (pool: Pool, abandoned: boolean) => {
  if (abandoned) return { label: 'Abandoned', className: 'status-abandoned' };
  if (pool.isActive) return { label: 'Active', className: 'active' };
  if (pool.isToBeElected || pool.isPendingValidator) return { label: 'Standby', className: 'valid' };
  return { label: 'Invalid', className: 'invalid' };
};

export default function ProfilePage() {
  const router = useRouter();
  const { userWallet } = useWeb3Context();
  const walletDmdName = useWalletDmdName();
  const { myPool, pools, totalDaoStake, myCandidateStake, delegatorMinStake, stakingEpoch, abandonedPools } = useStakingContext();
  const isPrivacyMode = useIsPrivacyMode();
  const { isConnected } = useWalletConnect();
  const stakerStats = useStakerStats();
  const { stakedValidators, stakerRewardStats, stakerNodeStatsMap, myDelegatedStakeWei, myPendingWithdrawWei } = stakerStats;
  const [isStakerHistoryModalOpen, setIsStakerHistoryModalOpen] = useState(false);

  const [isRewardsHistoryModalOpen, setIsRewardsHistoryModalOpen] = useState(false);

  // Per-pool rewards 30d (delegator view)
  const [perPoolRewards30d, setPerPoolRewards30d] = useState<Record<string, number>>({});
  // Top validators stats map (delegator view)
  const [topValidatorStatsMap, setTopValidatorStatsMap] = useState<Record<string, BatchNodeRewardStats>>({});
  // Daily reward series (validator view)
  const [dailyRewards, setDailyRewards] = useState<NodeDailyReward[]>([]);
  const [isLoadingEpochRewards, setIsLoadingEpochRewards] = useState(false);
  const [chartRange, setChartRange] = useState<RewardsRange>('30d');
  // legend toggles for Rewards Performance chart
  const [chartShowRpt, setChartShowRpt] = useState(true);
  const [chartShowPoolReward, setChartShowPoolReward] = useState(true);
  const [chartShowOwnerShare, setChartShowOwnerShare] = useState(true);

  // Pools with room for at least delegatorMinStake more DMD
  const eligibleTopValidators = useMemo(() => {
    const poolMaxWei = BigNumber(50000).multipliedBy(10 ** 18);
    return pools.filter(pool => {
      if (!pool.totalStake || !BigNumber(pool.totalStake).isGreaterThan(0)) return false;
      if (!(pool.isActive || pool.isToBeElected || pool.isPendingValidator)) return false;
      const totalStakeWei = BigNumber(pool.totalStake);
      if (!totalStakeWei.isLessThan(poolMaxWei)) return false;
      return poolMaxWei.minus(totalStakeWei).isGreaterThanOrEqualTo(delegatorMinStake);
    });
  }, [pools, delegatorMinStake]);

  // Top 5 eligible validators by highest RpT30
  const topValidators = useMemo(() => {
    return [...eligibleTopValidators]
      .sort((a, b) => {
        const aRpt = topValidatorStatsMap[a.stakingAddress.toLowerCase()]?.rpt30 ?? -Infinity;
        const bRpt = topValidatorStatsMap[b.stakingAddress.toLowerCase()]?.rpt30 ?? -Infinity;
        return bRpt - aRpt;
      })
      .slice(0, 5);
  }, [eligibleTopValidators, topValidatorStatsMap]);

  const validatorNames = useDmdNamesForAddresses(
    [...stakedValidators, ...topValidators].map(pool => pool.stakingAddress).filter(Boolean)
  );

  const copyStakingAddress = (address: string) => {
    copy(address);
    toast.success('Copied staking address');
  };

  // Redirect to home if wallet is not connected
  useEffect(() => {
    if (!isConnected || !userWallet.myAddr) {
      router.replace('/');
    }
  }, [isConnected, userWallet.myAddr, router]);

  const handleValidatorRowClick = (stakingAddress: string) => {
    if (userWallet.myAddr && stakingAddress.toLowerCase() === userWallet.myAddr.toLowerCase()) {
      router.push('/profile');
    } else {
      router.push(`/validators/${stakingAddress}`);
    }
  };

  const myOutgoingDelegationsWei = useMemo(() => {
    return myCandidateStake || new BigNumber(0);
  }, [myCandidateStake]);

  // Aggregate voting power of validators the user staked with
  const stakedWithVotingPowerPct = useMemo(() => {
    if (!totalDaoStake || totalDaoStake.isZero()) return new BigNumber(0);
    const sumStakeWei = stakedValidators.reduce((sum, v) => sum.plus(v.totalStake || 0), new BigNumber(0));
    return BigNumber(sumStakeWei).dividedBy(totalDaoStake).multipliedBy(100);
  }, [stakedValidators, totalDaoStake]);

  const hasValidator = Boolean(myPool);

  // Per-pool rewards 30d (used by "Staked With" tables in both views)
  useEffect(() => {
    if (!userWallet.myAddr || isPrivacyMode) return;
    getCachedStakerRewards30d(userWallet.myAddr)
      .then(map => setPerPoolRewards30d(map))
      .catch(() => {});
  }, [userWallet.myAddr, isPrivacyMode]);

  // Stats for all eligible candidates, used to rank topValidators by RpT30
  useEffect(() => {
    if (!eligibleTopValidators.length || isPrivacyMode) return;
    const addresses = eligibleTopValidators.map(p => p.stakingAddress.toLowerCase());
    getCachedBatchNodeStats(addresses)
      .then(data => setTopValidatorStatsMap(data))
      .catch(() => {});
  }, [eligibleTopValidators, isPrivacyMode]);

  // Daily reward series (validator view) — GET /node/:address/epoch-rewards/daily
  useEffect(() => {
    if (!hasValidator || !myPool?.stakingAddress || isPrivacyMode) return;
    setIsLoadingEpochRewards(true);
    getCachedNodeDailyRewards(myPool.stakingAddress, chartRange)
      .then(data => setDailyRewards(data))
      .catch(() => {})
      .finally(() => setIsLoadingEpochRewards(false));
  }, [hasValidator, myPool?.stakingAddress, isPrivacyMode, chartRange]);

  const validatorChartData = useMemo(() => mapDailyRewardsToChartPoints(dailyRewards), [dailyRewards]);

  const validatorChartElements = useMemo(() => {
    const elements: { type: 'area'; dataKey: string; name: string; color: string; yAxisId: 'left' | 'right'; dot: boolean; curveType: 'linear' }[] = [];
    if (chartShowPoolReward) {
      elements.push({ type: 'area', dataKey: 'totalReward', name: 'Pool reward', color: '#22c55e', yAxisId: 'right', dot: true, curveType: 'linear' });
    }
    if (chartShowOwnerShare) {
      elements.push({ type: 'area', dataKey: 'ownerReward', name: 'Owner share', color: '#f59e0b', yAxisId: 'right', dot: true, curveType: 'linear' });
    }
    if (chartShowRpt) {
      elements.push({ type: 'area', dataKey: 'rpt', name: 'RpT30', color: '#3a7bd5', yAxisId: 'left', dot: true, curveType: 'linear' });
    }
    return elements;
  }, [chartShowRpt, chartShowPoolReward, chartShowOwnerShare]);

  // Determine current validator status
  const myValidatorStatus = useMemo(() => {
    if (!myPool) return null;
    const isActive = Boolean((myPool as any).isActive);
    const isValid = Boolean((myPool as any).isToBeElected || (myPool as any).isPendingValidator);
    if (isActive) return { label: 'Active', className: 'active' } as const;
    if (isValid) return { label: 'Standby', className: 'valid' } as const;
    return { label: 'Invalid', className: 'invalid' } as const;
  }, [myPool]);

  const copyData = (data: string) => {
    copy(data);
    toast.success("Copied to clipboard");
  };

  const openValidator = (stakingAddress: string) => {
    router.push(`/validators/${stakingAddress}`);
  };

  return (
    <div className="profile-page">
        {/* Authenticated User View (Without Validator) */}
        <div id="authenticated-user-view" style={{display: hasValidator ? "none" : "block"}}>
          {/* User Information Section */}
          <section className="hero user-info-section">
            <div className="cosmic-grid"></div>
            <div className="cosmic-elements">
              <div className="glow glow-1"></div>
              <div className="glow glow-2"></div>
            </div>
            <div className="container">
              <div className="user-dashboard">
                <div className="user-info-card">
                  <div className="user-info-header">
                    <ProfileIdentityHeader address={userWallet.myAddr} activeName={walletDmdName} />
                    <Link href={`/dmd-names/${userWallet.myAddr}`} className="btn-primary btn-sm profile-dmd-names-btn">
                      My DMD Names
                    </Link>
                  </div>
                  
                  <DelegatorStats {...stakerStats} />

                  <div className="dp2-card-actions">
                    <CreatePoolModal buttonText="Create pool" />
                  </div>

                </div>
              </div>
            </div>
          </section>

          {/* Staked With Section */}
          <section className="validators-staked">
            <div className="container">
              <div className="dp-section-header">
                <h2>Staked With</h2>
                {!isPrivacyMode && (
                  <button
                    onClick={() => setIsRewardsHistoryModalOpen(true)}
                    className="btn-secondary btn-sm dp2-rewards-history-btn"
                  >
                    <i className="fas fa-history" aria-hidden="true"></i>
                    History
                  </button>
                )}
              </div>
              <div className="table-container">
                <table className="validators-table">
                  <thead>
                    <tr>
                      <th>Status</th>
                      <th>Validator</th>
                      {!isPrivacyMode && <th>RpT30</th>}
                      {!isPrivacyMode && <th>APY</th>}
                      {!isPrivacyMode && <th>AEP30</th>}
                      <th>Saturation</th>
                      <th>My Stake</th>
                      {!isPrivacyMode && <th>Rewards 30d</th>}
                      <th className="dp2-action-cell"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {stakedValidators.length > 0 ? (
                      stakedValidators.map((validator) => {
                        const stats = stakerNodeStatsMap[validator.stakingAddress.toLowerCase()];
                        const rewards30d = perPoolRewards30d[validator.stakingAddress.toLowerCase()];
                        const hasStake = BigNumber(validator.myStake ?? 0).isGreaterThan(0);
                        const isClaimable = isOrderClaimable(validator, stakingEpoch);
                        const status = getPoolStatus(validator, !!abandonedPools[validator.stakingAddress.toLowerCase()]);
                        return (
                          <tr
                            key={validator.stakingAddress}
                            className="dp2-clickable-row"
                            onClick={() => openValidator(validator.stakingAddress)}
                          >
                            <td><span className={`status-badge ${status.className}`}>{status.label}</span></td>
                            <td>
                              <ValidatorCell
                                address={validator.stakingAddress}
                                name={validatorNames[validator.stakingAddress.toLowerCase()]}
                                onCopy={copyStakingAddress}
                              />
                            </td>
                            {!isPrivacyMode && <td>{stats ? <Rpt30Cell rpt30={stats.rpt30} rpt30_delta={stats.rpt30_delta} /> : '—'}</td>}
                            {!isPrivacyMode && <td>{formatApy(stats?.estimated_apy)}</td>}
                            {!isPrivacyMode && <td>{stats ? <Aep30Badge aep30={stats.aep30} /> : '—'}</td>}
                            <td><SaturationBar totalStakeWei={validator.totalStake || '0'} /></td>
                            <td>
                              <div className="dp2-stake-cell">
                                <span>{hasStake ? formatDmdFromWei(validator.myStake ?? 0) : '—'}</span>
                                <OrderedStakeTag pool={validator} />
                              </div>
                            </td>
                            {!isPrivacyMode && <td className="dp2-rewards-cell">{formatDmd(rewards30d)}</td>}
                            <td className="dp2-action-cell" onClick={(e) => e.stopPropagation()}>
                              <div className="dp2-action-group">
                                {(hasStake || isClaimable) && <UnstakeModal buttonText="Unstake" pool={validator} />}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={isPrivacyMode ? 5 : 9} style={{ textAlign: 'center', padding: '2rem' }}>
                          <span className="dp2-empty-text">You haven't staked with any validators yet</span>
                        </td>
                      </tr>
                    )}
                  </tbody>
                  {stakedValidators.length > 0 && (
                    <tfoot>
                      <tr className="dp2-tfoot-row">
                        <td colSpan={2}>
                          <span className="dp2-tfoot-count">
                            <i className="fas fa-chart-bar" aria-hidden="true"></i>
                            {' '}{stakedValidators.length} validator{stakedValidators.length !== 1 ? 's' : ''}
                          </span>
                        </td>
                        {!isPrivacyMode && <td></td>}
                        {!isPrivacyMode && <td></td>}
                        {!isPrivacyMode && <td></td>}
                        <td></td>
                        <td className="dp2-tfoot-total">
                          <span>Total Delegated:</span>{' '}
                          <strong>{isPrivacyMode ? '—' : formatDmdFromWei(myDelegatedStakeWei)}</strong>
                          {!isPrivacyMode && myPendingWithdrawWei.isGreaterThan(0) && (
                            <div className="dp2-tfoot-pending">
                              <span>Ordered:</span>{' '}
                              <strong>{formatDmdFromWei(myPendingWithdrawWei)}</strong>
                            </div>
                          )}
                        </td>
                        {!isPrivacyMode && (
                          <td className="dp2-tfoot-rewards">
                            <span>Total Rewards 30d:</span>{' '}
                            <strong className="dp2-tfoot-rewards-value">
                              {stakerRewardStats ? formatDmd(stakerRewardStats.total_rewards_30d) : '—'}
                            </strong>
                          </td>
                        )}
                        <td className="dp2-action-cell"></td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          </section>

          {/* Top Validators Section */}
          <section className="top-validators">
            <div className="container">
              <h2>Top Validators</h2>
              <div className="table-container">
                <table className="validators-table">
                  <thead>
                    <tr>
                      <th>Validator</th>
                      {!isPrivacyMode && <th>RpT30</th>}
                      {!isPrivacyMode && <th>APY</th>}
                      <th>Saturation</th>
                      <th>Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topValidators.map((validator) => {
                      const stats = topValidatorStatsMap[validator.stakingAddress.toLowerCase()];
                      return (
                        <tr
                          key={validator.stakingAddress}
                          className={`validators-table-row${validator.stakingAddress === userWallet.myAddr ? " current-user" : ""}`}
                          onClick={() => handleValidatorRowClick(validator.stakingAddress)}
                          style={{ cursor: 'pointer' }}
                        >
                          <td>
                            <ValidatorCell
                              address={validator.stakingAddress}
                              name={validatorNames[validator.stakingAddress.toLowerCase()]}
                              onCopy={copyStakingAddress}
                              subtext={validator.stakingAddress === userWallet.myAddr ? '(You)' : undefined}
                            />
                          </td>
                          {!isPrivacyMode && <td>{stats ? <Rpt30Cell rpt30={stats.rpt30} rpt30_delta={stats.rpt30_delta} /> : '—'}</td>}
                          {!isPrivacyMode && <td>{formatApy(stats?.estimated_apy)}</td>}
                          <td><SaturationBar totalStakeWei={validator.totalStake || '0'} /></td>
                          <td>{validator.score !== undefined && validator.score !== null ? formatCount(validator.score) : 'N/A'}</td>
                        </tr>
                      );
                    })}
                    {topValidators.length === 0 && (
                      <tr>
                        <td colSpan={isPrivacyMode ? 3 : 5} style={{ textAlign: 'center', padding: '2rem' }}>
                          No validator data available
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="validators-actions">
                <Link href="/validators" className="dp-view-all-link btn-primary">See the list <i className="fas fa-arrow-right"></i></Link>
              </div>
            </div>
          </section>
        </div>

        {/* Authenticated User View (With Validator) */}
        <div id="authenticated-validator-view" style={{display: hasValidator ? "block" : "none"}}>
          {/* User/Validator Information Section */}
          <section className="hero validator-info-section">
            <div className="cosmic-grid"></div>
            <div className="cosmic-elements">
              <div className="glow glow-1"></div>
              <div className="glow glow-2"></div>
            </div>
            <div className="container">
              <div className="validator-dashboard">
                <div className="validator-header">
                  <ProfileIdentityHeader
                    address={userWallet.myAddr}
                    activeName={walletDmdName}
                    wrapperClass="validator-identity"
                    statusBadge={
                      myValidatorStatus ? (
                        <span className={`status-badge ${myValidatorStatus.className}`}>
                          {myValidatorStatus.label}
                        </span>
                      ) : undefined
                    }
                  />
                  <Link href={`/dmd-names/${userWallet.myAddr}`} className="btn-primary btn-sm profile-dmd-names-btn">
                    My DMD Names
                  </Link>
                </div>
                
                <ValidatorOverview>
                  {/* Rewards Performance chart section */}
                  {!isPrivacyMode && (
                    <section className="vp-rewards-chart-section vp2-rewards-performance">
                  <div className="vp2-rewards-performance-header">
                    <div className="vp2-rewards-performance-title">
                      <h3>Rewards Performance</h3>
                      <InfoTooltip content={<div><p>Per-epoch reward per 1,000 DMD staked (approximated from epoch data).</p></div>}>
                        <i className="fas fa-info-circle info-icon" aria-hidden="true"></i>
                      </InfoTooltip>
                    </div>
                    <div className="vp2-rewards-performance-controls">
                      <div className="vp2-legend-pills" role="group" aria-label="Chart series">
                        <button
                          type="button"
                          className={`vp2-legend-pill${chartShowRpt ? ' vp2-legend-pill--active' : ''}`}
                          onClick={() => setChartShowRpt((v) => !v)}
                        >
                          <span className="vp2-legend-dot vp2-legend-dot--rpt" aria-hidden="true" />
                          RpT30
                        </button>
                        <button
                          type="button"
                          className={`vp2-legend-pill${chartShowPoolReward ? ' vp2-legend-pill--active' : ''}`}
                          onClick={() => setChartShowPoolReward((v) => !v)}
                        >
                          <span className="vp2-legend-dot vp2-legend-dot--pool" aria-hidden="true" />
                          Pool reward
                        </button>
                        <button
                          type="button"
                          className={`vp2-legend-pill${chartShowOwnerShare ? ' vp2-legend-pill--active' : ''}`}
                          onClick={() => setChartShowOwnerShare((v) => !v)}
                        >
                          <span className="vp2-legend-dot vp2-legend-dot--owner" aria-hidden="true" />
                          Owner share
                        </button>
                      </div>
                      <div className="vp2-range-pills" role="group" aria-label="Chart range">
                        {(['30d', '1y', 'all'] as RewardsRange[]).map((r) => (
                          <button
                            key={r}
                            type="button"
                            className={`vp2-range-pill${chartRange === r ? ' vp2-range-pill--active' : ''}`}
                            onClick={() => setChartRange(r)}
                          >
                            {r === '30d' ? '30D' : r === '1y' ? '1Y' : 'All'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <ComposedChart
                    data={validatorChartData}
                    xAxisKey="date"
                    elements={validatorChartElements}
                    config={{ height: 260, margin: { top: 10, right: 20, left: 10, bottom: 0 } }}
                    showLegend={false}
                    yAxisLabel="RpT per 1000 DMD"
                    showSecondaryYAxis
                    secondaryYAxisLabel="DMD"
                    isLoading={isLoadingEpochRewards}
                    emptyMessage="No epoch data available"
                      />
                    </section>
                  )}
                </ValidatorOverview>
              </div>
            </div>
          </section>

          {/* Staked With Section */}
          <section className="validators-staked">
            <div className="container">
              <div className="dp-section-header">
                <h2>Staked With</h2>
                {!isPrivacyMode && (
                  <button
                    onClick={() => setIsRewardsHistoryModalOpen(true)}
                    className="btn-secondary btn-sm dp2-rewards-history-btn"
                  >
                    <i className="fas fa-history" aria-hidden="true"></i>
                    History
                  </button>
                )}
              </div>
              <div className="table-container">
                <table className="validators-table">
                  <thead>
                    <tr>
                      <th>Status</th>
                      <th>Validator</th>
                      {!isPrivacyMode && <th>RpT30</th>}
                      {!isPrivacyMode && <th>APY</th>}
                      {!isPrivacyMode && <th>AEP30</th>}
                      <th>Saturation</th>
                      <th>My Stake</th>
                      {!isPrivacyMode && <th>Rewards 30d</th>}
                      <th className="dp2-action-cell"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {stakedValidators.length > 0 ? (
                      stakedValidators.map((validator) => {
                        const stats = stakerNodeStatsMap[validator.stakingAddress.toLowerCase()];
                        const rewards30d = perPoolRewards30d[validator.stakingAddress.toLowerCase()];
                        const hasStake = BigNumber(validator.myStake ?? 0).isGreaterThan(0);
                        const isClaimable = isOrderClaimable(validator, stakingEpoch);
                        const status = getPoolStatus(validator, !!abandonedPools[validator.stakingAddress.toLowerCase()]);
                        return (
                          <tr
                            key={validator.stakingAddress}
                            className="dp2-clickable-row"
                            onClick={() => openValidator(validator.stakingAddress)}
                          >
                            <td><span className={`status-badge ${status.className}`}>{status.label}</span></td>
                            <td>
                              <ValidatorCell
                                address={validator.stakingAddress}
                                name={validatorNames[validator.stakingAddress.toLowerCase()]}
                                onCopy={copyStakingAddress}
                              />
                            </td>
                            {!isPrivacyMode && <td>{stats ? <Rpt30Cell rpt30={stats.rpt30} rpt30_delta={stats.rpt30_delta} /> : '—'}</td>}
                            {!isPrivacyMode && <td>{formatApy(stats?.estimated_apy)}</td>}
                            {!isPrivacyMode && <td>{stats ? <Aep30Badge aep30={stats.aep30} /> : '—'}</td>}
                            <td><SaturationBar totalStakeWei={validator.totalStake || '0'} /></td>
                            <td>
                              <div className="dp2-stake-cell">
                                <span>{hasStake ? formatDmdFromWei(validator.myStake ?? 0) : '—'}</span>
                                <OrderedStakeTag pool={validator} />
                              </div>
                            </td>
                            {!isPrivacyMode && <td className="dp2-rewards-cell">{formatDmd(rewards30d)}</td>}
                            <td className="dp2-action-cell" onClick={(e) => e.stopPropagation()}>
                              <div className="dp2-action-group">
                                {(hasStake || isClaimable) && <UnstakeModal buttonText="Unstake" pool={validator} />}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={isPrivacyMode ? 5 : 9} style={{ textAlign: 'center', padding: '2rem' }}>
                          <span className="dp2-empty-text">You haven't staked with any validators yet</span>
                        </td>
                      </tr>
                    )}
                  </tbody>
                  {stakedValidators.length > 0 && (
                    <tfoot>
                      <tr className="dp2-tfoot-row">
                        <td colSpan={2}>
                          <span className="dp2-tfoot-count">
                            <i className="fas fa-chart-bar" aria-hidden="true"></i>
                            {' '}{stakedValidators.length} validator{stakedValidators.length !== 1 ? 's' : ''}
                          </span>
                        </td>
                        {!isPrivacyMode && <td></td>}
                        {!isPrivacyMode && <td></td>}
                        {!isPrivacyMode && <td></td>}
                        <td></td>
                        <td className="dp2-tfoot-total">
                          <span>Total Delegated:</span>{' '}
                          <strong>{isPrivacyMode ? '—' : formatDmdFromWei(myOutgoingDelegationsWei)}</strong>
                          {!isPrivacyMode && myPendingWithdrawWei.isGreaterThan(0) && (
                            <div className="dp2-tfoot-pending">
                              <span>Ordered:</span>{' '}
                              <strong>{formatDmdFromWei(myPendingWithdrawWei)}</strong>
                            </div>
                          )}
                        </td>
                        {!isPrivacyMode && (
                          <td className="dp2-tfoot-rewards">
                            <span>Total Rewards 30d:</span>{' '}
                            <strong className="dp2-tfoot-rewards-value">
                              {stakerRewardStats ? formatDmd(stakerRewardStats.total_rewards_30d) : '—'}
                            </strong>
                          </td>
                        )}
                        <td className="dp2-action-cell"></td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          </section>

          {/* Top Validators Section */}
          <section className="top-validators">
            <div className="container">
              <h2>Top Validators</h2>
              <div className="table-container">
                <table className="validators-table">
                  <thead>
                    <tr>
                      <th>Validator</th>
                      {!isPrivacyMode && <th>RpT30</th>}
                      {!isPrivacyMode && <th>APY</th>}
                      <th>Saturation</th>
                      <th>Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topValidators.map((validator) => {
                      const stats = topValidatorStatsMap[validator.stakingAddress.toLowerCase()];
                      return (
                        <tr
                          key={validator.stakingAddress}
                          className={`validators-table-row${validator.stakingAddress === userWallet.myAddr ? " current-user" : ""}`}
                          onClick={() => handleValidatorRowClick(validator.stakingAddress)}
                          style={{ cursor: 'pointer' }}
                        >
                          <td>
                            <ValidatorCell
                              address={validator.stakingAddress}
                              name={validatorNames[validator.stakingAddress.toLowerCase()]}
                              onCopy={copyStakingAddress}
                              subtext={validator.stakingAddress === userWallet.myAddr ? '(You)' : undefined}
                            />
                          </td>
                          {!isPrivacyMode && <td>{stats ? <Rpt30Cell rpt30={stats.rpt30} rpt30_delta={stats.rpt30_delta} /> : '—'}</td>}
                          {!isPrivacyMode && <td>{formatApy(stats?.estimated_apy)}</td>}
                          <td><SaturationBar totalStakeWei={validator.totalStake || '0'} /></td>
                          <td>{validator.score !== undefined && validator.score !== null ? formatCount(validator.score) : 'N/A'}</td>
                        </tr>
                      );
                    })}
                    {topValidators.length === 0 && (
                      <tr>
                        <td colSpan={isPrivacyMode ? 3 : 5} style={{ textAlign: 'center', padding: '2rem' }}>
                          No validator data available
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="validators-actions">
                <Link href="/validators" className="dp-view-all-link btn-primary">See the list <i className="fas fa-arrow-right"></i></Link>
              </div>
            </div>
          </section>
        </div>

        {/* Modals */}
        <StakeHistoryModal
          isOpen={isStakerHistoryModalOpen}
          onClose={() => setIsStakerHistoryModalOpen(false)}
          address={userWallet.myAddr}
          mode="staker"
        />
        <RewardsHistoryModal
          isOpen={isRewardsHistoryModalOpen}
          onClose={() => setIsRewardsHistoryModalOpen(false)}
          stakerAddress={userWallet.myAddr}
        />
    </div>
  );
}