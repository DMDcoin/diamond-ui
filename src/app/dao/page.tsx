"use client";

import "./dao.css";
import { useFadeInAnimation } from "@/hooks/useFadeInAnimation";
import { useDaoContext } from '@/contexts/DAO';
import DaoGovernance from '@/components/Dao';

export default function DaoPage() {
  useFadeInAnimation();

  const daoContext = useDaoContext();

  return (
    <div className="dao-page">
      {/* Hero */}
      <section className="governance-hero">
        <div className="cosmic-grid" />
        <div className="cosmic-elements">
          <div className="diamond diamond-1" />
          <div className="diamond diamond-2" />
          <div className="diamond diamond-3" />
          <div className="glow glow-1" />
          <div className="glow glow-2" />
        </div>
        <div className="container">
          <div className="governance-hero-content">
            <h1 className="fade-in">Governance</h1>
            <div className="phase-indicator">
              <div className="phase-badge">
                <i className="fas fa-hourglass-half" /> Current Phase: {daoContext?.daoPhase?.phase === '0' ? 'Proposal' : 'Voting'}
              </div>
              <div className="phase-progress">
                <div className={`phase-step ${daoContext?.daoPhase?.phase === '0' ? 'active' : ''}`}>
                  <div className="step-dot" />
                  <span>Proposal</span>
                </div>
                <div className="phase-connector" />
                <div className={`phase-step ${daoContext?.daoPhase?.phase !== '0' ? 'active' : ''}`}>
                  <div className="step-dot" />
                  <span>Voting</span>
                </div>
                {/* <div className="phase-connector" />
                <div className="phase-step">
                  <div className="step-dot" />
                  <span>Execution</span>
                </div> */}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="container">
      </div>

      <DaoGovernance />
    </div>
  );
}
