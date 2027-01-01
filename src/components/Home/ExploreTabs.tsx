import { useRef, useState } from 'react';
import Link from 'next/link';
import DaoGovernance from '@/components/Dao';
import DmdNamesDirectory from '@/components/DMDNames/DmdNamesDirectory';
import Validators from '@/components/Validators';
import ProfilePreview from './ProfilePreview';

const TABS = [
  { id: 'validators', label: 'Validators' },
  { id: 'profile', label: 'My Stake & Rewards' },
  { id: 'dao', label: 'DAO' },
  { id: 'names', label: 'DMD Names' },
] as const;

type TabId = (typeof TABS)[number]['id'];

interface ExploreTabsProps {
  isWalletReady: boolean;
  onConnectWallet: () => void;
}

export default function ExploreTabs({ isWalletReady, onConnectWallet }: ExploreTabsProps) {
  const [activeTab, setActiveTab] = useState<TabId>('validators');
  const [openedTabs, setOpenedTabs] = useState<TabId[]>(['validators']);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const openTab = (id: TabId) => {
    setActiveTab(id);
    setOpenedTabs((tabs) => (tabs.includes(id) ? tabs : [...tabs, id]));
  };

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    const nextIndex = {
      ArrowRight: (index + 1) % TABS.length,
      ArrowLeft: (index - 1 + TABS.length) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    }[event.key];
    if (nextIndex === undefined) return;

    event.preventDefault();
    openTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const getPanelProps = (id: TabId) => ({
    id: `home-panel-${id}`,
    className: 'home-preview',
    role: 'tabpanel',
    'aria-labelledby': `home-tab-${id}`,
    hidden: activeTab !== id,
  });

  return (
    <>
      <div className="home-tabs" role="tablist" aria-label="Explore Diamond UI">
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={(element) => { tabRefs.current[index] = element; }}
            type="button"
            role="tab"
            id={`home-tab-${tab.id}`}
            className={`home-tab${activeTab === tab.id ? ' active' : ''}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`home-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => openTab(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div {...getPanelProps('validators')}>
        <div className="home-preview-card validators-page">
          <h3>Validators</h3>
          <p>Compare validators and find a pool for your DMD.</p>
          <Validators preview />
        </div>
        <div className="home-preview-action">
          <Link href="/validators" className="home-link">Explore Validators <i className="fas fa-arrow-right" aria-hidden="true"></i></Link>
        </div>
      </div>

      <div {...getPanelProps('profile')}>
        {isWalletReady ? (
          <>
            {openedTabs.includes('profile') && <ProfilePreview />}
            <div className="home-preview-action">
              <Link href="/profile" className="home-link">Open My Profile <i className="fas fa-arrow-right" aria-hidden="true"></i></Link>
            </div>
          </>
        ) : (
          <div className="home-preview-card home-preview-empty">
            <i className="fas fa-wallet" aria-hidden="true"></i>
            <button type="button" className="btn-primary" onClick={onConnectWallet}>Connect Wallet to View Profile</button>
          </div>
        )}
      </div>

      <div {...getPanelProps('dao')}>
        {openedTabs.includes('dao') && (
          <div className="dao-page">
            <DaoGovernance preview />
          </div>
        )}
        <div className="home-preview-action">
          <Link href="/dao" className="home-link">Explore DAO <i className="fas fa-arrow-right" aria-hidden="true"></i></Link>
        </div>
      </div>

      <div {...getPanelProps('names')}>
        <div className="home-preview-card">
          <h3>DMD Names</h3>
          <p>Find and explore names on the DMD network.</p>
          {openedTabs.includes('names') && <DmdNamesDirectory preview />}
        </div>
        <div className="home-preview-action">
          <Link href="/names" className="home-link">Explore DMD Names <i className="fas fa-arrow-right" aria-hidden="true"></i></Link>
        </div>
      </div>
    </>
  );
}
