import React, { useEffect, useMemo, useState } from 'react';
import BigNumber from 'bignumber.js';
import { toast } from 'react-toastify';
import { Aep30Ring } from '@/components/Aep30Badge';
import InfoTooltip from '@/components/InfoTooltip';
import BonusScoreHistoryModal from '@/components/Modals/BonusScoreHistory/BonusScoreHistoryModal';
import NodeRewardsHistoryModal from '@/components/Modals/NodeRewardsHistory/NodeRewardsHistoryModal';
import RemoveValidatorModal from '@/components/Modals/RemoveValidator/RemoveValidatorModal';
import StakeModal from '@/components/Modals/Stake/StakeModal';
import StakeHistoryModal from '@/components/Modals/StakeHistory/StakeHistoryModal';
import UnstakeModal from '@/components/Modals/Unstake/UnstakeModal';
import UpdatePoolOperatorModal from '@/components/Modals/UpdatePoolOperator/UpdatePoolOperatorModal';
import { useIsPrivacyMode } from '@/contexts';
import { useDaoContext } from '@/contexts/DAO';
import { useStakingContext } from '@/contexts/Staking';
import { useWeb3Context } from '@/contexts/Web3';
import { getCachedNodeRewardStats } from '@/lib/rewardStatsCache';
import type { NodeRewardStats } from '@/types/rewards';
import { truncateAddress } from '@/utils/common';
import { formatApy, formatCount, formatDmd, formatDmdFromWei, formatPercent, formatRpt30 } from '@/utils/format';

interface ValidatorOverviewProps {
  preview?: boolean;
  children?: React.ReactNode;
}

export default function ValidatorOverview({ preview = false, children }: ValidatorOverviewProps) {
  const { userWallet } = useWeb3Context();
  const { myPool, delegatorMinStake } = useStakingContext();
  const { allDaoProposals } = useDaoContext();
  const isPrivacyMode = useIsPrivacyMode();
  const [isBonusHistoryModalOpen, setIsBonusHistoryModalOpen] = useState(false);
  const [isValidatorStakeHistoryModalOpen, setIsValidatorStakeHistoryModalOpen] = useState(false);
  const [isDelegatedStakeHistoryModalOpen, setIsDelegatedStakeHistoryModalOpen] = useState(false);
  const [validatorRewardStats, setValidatorRewardStats] = useState<NodeRewardStats | null>(null);
  const [isLoadingValidatorStats, setIsLoadingValidatorStats] = useState(false);
  const [isValidatorRewardsHistoryModalOpen, setIsValidatorRewardsHistoryModalOpen] = useState(false);

  const hasValidator = Boolean(myPool);

  const myProposalsCreated = useMemo(() => {
    if (!allDaoProposals || !userWallet.myAddr) return 0;
    try {
      return allDaoProposals.filter(p => (p.proposer || '').toLowerCase() === userWallet.myAddr.toLowerCase()).length;
    } catch {
      return 0;
    }
  }, [allDaoProposals, userWallet.myAddr]);

  useEffect(() => {
    if (!hasValidator || !myPool?.stakingAddress || isPrivacyMode) return;
    setIsLoadingValidatorStats(true);
    getCachedNodeRewardStats(myPool.stakingAddress)
      .then(data => { if (data) setValidatorRewardStats(data); })
      .catch(() => {})
      .finally(() => setIsLoadingValidatorStats(false));
  }, [hasValidator, myPool?.stakingAddress, isPrivacyMode]);

  const rpt30DeltaPct = useMemo(() => {
    if (validatorRewardStats?.rpt30_delta == null || validatorRewardStats?.rpt30_prev30 == null) {
      return null;
    }
    const prev = validatorRewardStats.rpt30_prev30;
    if (prev === 0) return null;
    return (validatorRewardStats.rpt30_delta / prev) * 100;
  }, [validatorRewardStats]);

  const monthlyRewards30d = useMemo(() => {
    if (!validatorRewardStats) return null;
    const ownStakeDmd = BigNumber(myPool?.myStake || 0).dividedBy(1e18).toNumber();
    const ownStakeReward = (validatorRewardStats.rpt30 * ownStakeDmd) / 1000;
    return validatorRewardStats.vos30 + ownStakeReward;
  }, [validatorRewardStats, myPool?.myStake]);

  const totalStakeWei = BigNumber(myPool?.totalStake || 0);
  const myValidatorStakeWei = BigNumber(myPool?.myStake || 0);
  const delegatedStakeWei = BigNumber.max(totalStakeWei.minus(myValidatorStakeWei), 0);

  const ownStakePct = totalStakeWei.isGreaterThan(0)
    ? myValidatorStakeWei.multipliedBy(100).dividedBy(totalStakeWei)
    : new BigNumber(0);
  const delegatedStakePct = totalStakeWei.isGreaterThan(0)
    ? delegatedStakeWei.multipliedBy(100).dividedBy(totalStakeWei)
    : new BigNumber(0);

  return (
    <>
      <div className="combined-stake-card">
        <div className="stake-card-header">
          <h3>Validator Pool Overview <InfoTooltip content={<div><p>Summary of your total stake, combining your own validator stake and all delegations received.</p></div>}><i className="fas fa-info-circle info-icon" aria-hidden="true"></i></InfoTooltip></h3>
          <div className="total-stake-value highlight">
            {formatDmdFromWei(myPool?.totalStake || 0)}
          </div>
        </div>

        <div className="stake-breakdown">
          <div className="stake-item">
            <div className="stake-item-header">
              <span className="stake-label">My validator stake <InfoTooltip content={<div><p>The amount of DMD you've personally staked as a validator in your own pool.</p></div>}><i className="fas fa-info-circle info-icon" aria-hidden="true"></i></InfoTooltip></span>
              <span className="stake-value highlight">{formatDmdFromWei(myValidatorStakeWei)}</span>
            </div>
            <div className="stake-actions">
              {
                myPool && (
                  <>
                    {(myPool.isActive || myPool.isToBeElected || myPool.isPendingValidator) &&
                      BigNumber(myPool.totalStake ?? 0).isLessThan(BigNumber(50000).multipliedBy(10 ** 18)) &&
                      BigNumber(50000).multipliedBy(10 ** 18).minus(BigNumber(myPool.totalStake ?? 0)).isGreaterThanOrEqualTo(delegatorMinStake) && (
                        <StakeModal buttonText="Stake" pool={myPool} />
                      )}
                    <UnstakeModal buttonText="Unstake" pool={myPool} />
                    {!isPrivacyMode && (
                      <button onClick={() => setIsValidatorStakeHistoryModalOpen(true)}  className="btn-secondary btn-sm">History</button>
                    )}
                    {myPool && (
                      <RemoveValidatorModal buttonText="Remove pool" pool={myPool} />
                    )}
                  </>
                )
              }
            </div>
          </div>

          <div className="stake-item">
            <div className="stake-item-header">
              <span className="stake-label">Delegated stake to my pool <InfoTooltip content={<div><p>The amount of DMD delegated to your pool by other users (excluding your own stake).</p></div>}><i className="fas fa-info-circle info-icon" aria-hidden="true"></i></InfoTooltip></span>
              <span className="stake-value highlight">{formatDmdFromWei(delegatedStakeWei)}</span>
            </div>
            {!isPrivacyMode && (
              <button onClick={() => setIsDelegatedStakeHistoryModalOpen(true)}  className="btn-secondary btn-sm">History</button>
            )}
          </div>
        </div>

        <div className="stake-distribution-section">
          <div className="distribution-header">
            <span className="distribution-label">Stake Distribution <InfoTooltip content={<div><p>Visual breakdown showing the ratio between your own stake and delegated stake in your validator pool.</p></div>}><i className="fas fa-info-circle info-icon" aria-hidden="true"></i></InfoTooltip></span>
          </div>
          <div className="stake-distribution">
            <div className="stake-bar">
                <div
                  className="own-stake"
                  title={`${formatPercent(ownStakePct)} own stake`}
                  style={{ width: `${ownStakePct.toFixed(4)}%` }}
                />
                <div
                  className="delegated-stake"
                  title={`${formatPercent(delegatedStakePct)} delegated`}
                  style={{ width: `${delegatedStakePct.toFixed(4)}%` }}
                />
            </div>
            <div className="stake-labels">
              <span className="own-stake-label">{formatPercent(ownStakePct)} own stake</span>
              <span className="delegated-stake-label">{formatPercent(delegatedStakePct)} delegated</span>
            </div>
          </div>
        </div>
      </div>

      {!isPrivacyMode && (
        <section className="vp-performance-section vp2-performance-section">
          <h2 className="vp2-section-title">
            Performance Analytics
            <InfoTooltip content={<div><p>Key reward and participation metrics for your validator over the last 30 days.</p></div>}>
              <i className="fas fa-info-circle info-icon" aria-hidden="true"></i>
            </InfoTooltip>
          </h2>
          <div className="vp2-analytics-grid">
            <div className="stat-card vp2-analytics-card">
              <div className="stat-label">RpT30 <InfoTooltip content={<div><p>Historical staking rewards earned per 1000 DMD staked with this validator during the last 30 days. This value excludes the validator owner reward share and represents delegator-focused profitability.</p></div>}><i className="fas fa-info-circle info-icon" aria-hidden="true"></i></InfoTooltip></div>
              <div className="stat-value highlight vp2-analytics-value">
                {isLoadingValidatorStats ? '...' : formatRpt30(validatorRewardStats?.rpt30)}
              </div>
              <div className="vp2-analytics-sub">per 1000 / 30d</div>
              {rpt30DeltaPct != null && (
                <div className={`vp2-analytics-delta ${rpt30DeltaPct >= 0 ? 'vp2-delta-up' : 'vp2-delta-down'}`}>
                  {rpt30DeltaPct >= 0 ? '↑' : '↓'}{' '}
                  {rpt30DeltaPct >= 0 ? '+' : ''}
                  {formatPercent(Math.abs(rpt30DeltaPct))} vs previous 30d
                </div>
              )}
              <div className="vp2-analytics-footer">Historical delegator profitability</div>
            </div>
            <div className="stat-card vp2-analytics-card">
              <div className="stat-label">APY <InfoTooltip content={<div><p>Historical annualized return based on delegator rewards earned during the last 30 days. This value excludes the validator owner reward share and does not guarantee future rewards.</p></div>}><i className="fas fa-info-circle info-icon" aria-hidden="true"></i></InfoTooltip></div>
              <div className="stat-value highlight vp2-analytics-value">
                {isLoadingValidatorStats ? '...' : formatApy(validatorRewardStats?.estimated_apy)}
              </div>
              <div className="vp2-analytics-sub">estimated APY</div>
              <div className="vp2-analytics-footer">Based on last 30d rewards</div>
            </div>
            <div className="stat-card vp2-analytics-card vp2-analytics-card--donut">
              <div className="stat-label">AEP30 <InfoTooltip content={<div><p>Percentage of epochs during the last 30 days where this validator was part of the active validator set.</p></div>}><i className="fas fa-info-circle info-icon" aria-hidden="true"></i></InfoTooltip></div>
              <div className="vp2-donut-wrap">
                <Aep30Ring
                  aep30={validatorRewardStats?.aep30 ?? null}
                  isLoading={isLoadingValidatorStats}
                />
              </div>
              <div className="vp2-analytics-sub">
                {validatorRewardStats
                  ? `${validatorRewardStats.active_epoch_count} / ${validatorRewardStats.total_epochs_in_window} active epochs`
                  : 'active epochs'}
              </div>
              <div className="vp2-analytics-footer">Participation during last 30d</div>
            </div>
            <div className="stat-card vp2-analytics-card">
              <div className="stat-label">VOS30 <InfoTooltip content={<div><p>Total validator owner rewards earned during the last 30 days from the 20% validator owner share.</p></div>}><i className="fas fa-info-circle info-icon" aria-hidden="true"></i></InfoTooltip></div>
              <div className="stat-value highlight vp2-analytics-value">
                {isLoadingValidatorStats ? '...' : formatDmd(validatorRewardStats?.vos30)}
              </div>
              <div className="vp2-analytics-sub">validator owner rewards</div>
              <div className="vp2-analytics-footer">Last 30d (20% owner share)</div>
            </div>
          </div>
        </section>
      )}

      {children}

      <section className="vp2-validator-statistics">
        <h2 className="vp2-section-title">
          Validator Statistics
          <InfoTooltip content={<div><p>Operational and reward statistics for your validator pool.</p></div>}>
            <i className="fas fa-info-circle info-icon" aria-hidden="true"></i>
          </InfoTooltip>
        </h2>
        <div className="vp2-stats-grid">
          <div className="stat-card">
            <div className="stat-label">Pool rewards <InfoTooltip content={<div><p>Total rewards generated by this validator pool during the last 30 days. Rewards are split between the validator owner (20%) and all stakers (80%).</p></div>}><i className="fas fa-info-circle info-icon" aria-hidden="true"></i></InfoTooltip></div>
            <div className="stat-value highlight">
              {isPrivacyMode ? '—' : isLoadingValidatorStats ? '...' : formatDmd(monthlyRewards30d)}
            </div>
            {!isPrivacyMode && (
              <button onClick={() => setIsValidatorRewardsHistoryModalOpen(true)} className="btn-secondary btn-sm">History</button>
            )}
          </div>

          <div className="stat-card">
            <div className="stat-label">Node operator shared reward <InfoTooltip content={<div><p>The portion of the validator's 20% reward that is shared with a separate node operator.</p> <p>Useful when a node owner delegates technical operation to someone else but keeps ownership and voting rights. Configurable per pool (from 0.01% to 20%).</p></div>}><i className="fas fa-info-circle info-icon" aria-hidden="true"></i></InfoTooltip></div>
            <div className="stat-value highlight">{formatPercent(myPool?.poolOperatorShare ? BigNumber(myPool.poolOperatorShare).dividedBy(100) : null)}</div>
            <div className="stat-note copy-address-container vp2-operator-address" title={myPool?.poolOperator || undefined}>
              {myPool?.poolOperator ? truncateAddress(myPool.poolOperator) : '—'}
            </div>
            {myPool && <UpdatePoolOperatorModal buttonText="Edit" pool={myPool} />}
          </div>

          <div className="stat-card">
            <div className="stat-label">Voting power <InfoTooltip content={<div><p>Voting power is the share of total DAO stake that your validator pool represents (your own stake + delegated stake).</p></div>}><i className="fas fa-info-circle info-icon" aria-hidden="true"></i></InfoTooltip></div>
            <div className="stat-value highlight">{myPool?.votingPower && myPool.votingPower.toString() !== 'NaN' ? formatPercent(myPool.votingPower) : '0.00%'}</div>
            <div className="stat-note">Proposals created: {myProposalsCreated}</div>
            {!preview && !isPrivacyMode && (
              <button onClick={() => toast.info('Coming soon!')} className="btn-secondary btn-sm">History</button>
            )}
          </div>

          <div className="stat-card">
            <div className="stat-label">Score <InfoTooltip
              placement="bottom"
              content={
                <div>
                  <p>The Bonus Score measures your validator's performance and uptime.</p>
                  <ul>
                    <li>Staying online and ready increases your score.</li>
                    <li>Downtime, missed key operations, or unavailability decrease it.</li>
                  </ul>
                  <p>Your selection chance for the next epoch is based on Stake × Bonus Score.</p>
                  <p>Scores range from 1 to 1000.</p>
                </div>
              }
            >
              <i className="fas fa-info-circle info-icon" aria-hidden="true"></i>
            </InfoTooltip></div>
            <div className="stat-value highlight">{formatCount(myPool?.score)}</div>
            <div className="cr-count">Connectivity reports: {myPool?.connectivityReport ?? '—'}<InfoTooltip content={<div><p>Number of detected connectivity issues for this validator.</p></div>}><i className="fas fa-info-circle info-icon" aria-hidden="true"></i></InfoTooltip></div>
            {!isPrivacyMode && (
              <button onClick={() => setIsBonusHistoryModalOpen(true)} className="btn-secondary btn-sm">History</button>
            )}
          </div>
        </div>
      </section>

      <BonusScoreHistoryModal
        isOpen={isBonusHistoryModalOpen}
        onClose={() => setIsBonusHistoryModalOpen(false)}
        validatorAddress={userWallet.myAddr}
      />
      <StakeHistoryModal
        isOpen={isValidatorStakeHistoryModalOpen}
        onClose={() => setIsValidatorStakeHistoryModalOpen(false)}
        address={myPool?.stakingAddress || userWallet.myAddr}
        mode="node"
        delegatorFilter={false}
      />
      <StakeHistoryModal
        isOpen={isDelegatedStakeHistoryModalOpen}
        onClose={() => setIsDelegatedStakeHistoryModalOpen(false)}
        address={myPool?.stakingAddress || userWallet.myAddr}
        mode="node"
        delegatorFilter={true}
      />
      <NodeRewardsHistoryModal
        isOpen={isValidatorRewardsHistoryModalOpen}
        onClose={() => setIsValidatorRewardsHistoryModalOpen(false)}
        validatorAddress={myPool?.stakingAddress || userWallet.myAddr}
      />
    </>
  );
}
