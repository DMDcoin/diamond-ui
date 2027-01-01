import { useDaoContext, useStakingContext } from '@/contexts';
import { timestampToDateTime } from '@/utils/common';
import { formatCount, formatDecimal, formatDmd } from '@/utils/format';

export default function NetworkStatistics() {
  const { claimingContractBalance } = useDaoContext();
  const {
    keyGenRound,
    stakingEpoch,
    epochStartTime,
    epochStartBlock,
    activeValidators,
    validCandidates,
    minimumGasFee,
    reinsertPot,
    deltaPot,
  } = useStakingContext();

  const epochDetails = [
    { label: 'Key Gen. Round', value: formatCount(keyGenRound) },
    { label: 'Epoch Start Block', value: formatCount(epochStartBlock) },
    { label: 'Epoch Start Time', value: timestampToDateTime(epochStartTime) },
  ];

  const validatorDetails = [
    { label: 'Active Validators', value: formatCount(activeValidators) },
    { label: 'Eligible Candidates', value: formatCount(validCandidates) },
    { label: 'Min. Gas Fee', value: `${formatDecimal(minimumGasFee.dividedBy(10 ** 9))} Gwei` },
  ];

  const pots = [
    { label: 'Reinsert Pot', value: formatDmd(reinsertPot) },
    { label: 'Delta Pot', value: formatDmd(deltaPot) },
    { label: 'Claiming Pot', value: formatDmd(claimingContractBalance) },
  ];

  const renderDetails = (details: { label: string; value: string }[]) => (
    <dl className="home-stat-list">
      {details.map(({ label, value }) => (
        <div className="home-stat-row" key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <section className="home-statistics">
      <div className="container">
        <h2>Network Statistics</h2>
        <div className="home-stats-grid">
          <div className="home-stat-card home-epoch-card">
            <dl className="home-epoch">
              <dt>Current Epoch</dt>
              <dd>{formatCount(stakingEpoch)}</dd>
            </dl>
            {renderDetails(epochDetails)}
          </div>
          <div className="home-stat-card">
            {renderDetails(validatorDetails)}
          </div>
        </div>

        <h3>Network Pots</h3>
        <dl className="home-pots-grid">
          {pots.map(({ label, value }) => (
            <div className="home-stat-card home-pot-card" key={label}>
              <dt><i className="fas fa-layer-group" aria-hidden="true"></i> {label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
