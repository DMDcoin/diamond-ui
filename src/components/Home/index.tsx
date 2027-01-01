'use client';

import '@/app/page.css';
import '@/app/validators/Validators.css';
import '@/app/profile/Profile.css';
import '@/app/dao/dao.css';
import '@/app/styles/proposal-status.css';
import '@/components/DMDNames/DmdNames.css';
import './Home.css';
import Link from 'next/link';
import FAQ from '@/components/FAQ';
import { homeFaqData } from '@/components/FAQ/faqData';
import { useWalletConnect } from '@/contexts/WalletConnect';
import { useWeb3Context } from '@/contexts/Web3';
import ExploreTabs from './ExploreTabs';
import NetworkStatistics from './NetworkStatistics';
import Partners from './Partners';

export default function Home() {
  const { userWallet, retryWalletConnection } = useWeb3Context();
  const { open: openWalletModal, isConnected } = useWalletConnect();

  const isWalletReady = isConnected && !!userWallet.myAddr;

  const handleWalletConnect = () => {
    if (isConnected) {
      retryWalletConnection();
      return;
    }
    openWalletModal();
  };

  return (
    <div className="home-page">
      <section className="hero">
        <div className="cosmic-grid"></div>
        <div className="cosmic-elements">
          <div className="glow glow-1"></div>
          <div className="glow glow-2"></div>
        </div>
        <div className="container">
          <div className="hero-content">
            <h1>Your workspace for the DMD network</h1>
            <p>
              Diamond UI is the interface for DMD Diamond staking and governance. Compare validators, manage your stake and rewards, participate in the DAO, and explore DMD Names.
            </p>
            <div className="hero-buttons">
              <Link href="/validators" className="btn-primary">Explore Validators <i className="fas fa-arrow-right" aria-hidden="true"></i></Link>
              {isWalletReady ? (
                <Link href="/profile" className="cta-button"><i className="fas fa-user" aria-hidden="true"></i> Open My Profile</Link>
              ) : (
                <button type="button" className="cta-button" onClick={handleWalletConnect}><i className="fas fa-wallet" aria-hidden="true"></i> Connect Wallet</button>
              )}
            </div>
          </div>
          <div className="hero-visual">
            <div className="diamond-custom diamond-custom-1"></div>
            <div className="diamond-custom diamond-custom-2"></div>
            <div className="diamond-custom diamond-custom-3"></div>
            <div className="glow-custom glow-custom-1"></div>
            <div className="glow-custom glow-custom-2"></div>
          </div>
        </div>
      </section>

      <section className="home-explore">
        <div className="container">
          <h2>Explore Diamond UI</h2>
          <ExploreTabs isWalletReady={isWalletReady} onConnectWallet={handleWalletConnect} />
        </div>
      </section>

      <NetworkStatistics />
      <Partners />

      <section className="faq">
        <div className="container">
          <h2>Frequently Asked Questions</h2>
          <FAQ items={homeFaqData} />
          <div className="faq-actions">
            <Link href="/faqs" className="btn-primary">See all FAQs <i className="fas fa-arrow-right"></i></Link>
          </div>
        </div>
      </section>
    </div>
  );
}
