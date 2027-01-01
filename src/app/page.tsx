import type { Metadata } from 'next';
import Home from '@/components/Home';

export const metadata: Metadata = {
  title: 'Diamond UI | DMD Staking, Validators & DAO',
  description: 'Explore DMD Diamond validators, stake DMD, track rewards, participate in DAO governance, and discover DMD Names with Diamond UI.',
};

export default function HomePage() {
  return <Home />;
}
