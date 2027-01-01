import Image from 'next/image';
import { useTheme } from '@/hooks';

const PARTNERS: { name: string; href: string; logo: string; logoLight?: string }[] = [
  { name: 'Biconomy', href: 'https://www.biconomy.com/exchange/DMD_ETH', logo: '/images/partners/logo_biconomy.svg' },
  { name: 'Dex-Trade', href: 'https://dex-trade.com/spot/trading/DMDETH', logo: '/images/partners/logo_dextrade.svg', logoLight: '/images/partners/logo_dextrade_light.svg' },
  { name: 'NonKYC', href: 'https://nonkyc.io/market/DMD_USDT', logo: '/images/partners/logo_nonkyc.png', logoLight: '/images/partners/logo_nonkyc_light.png' },
  { name: 'Azbit', href: 'https://azbit.com/exchange/DMD_ETH', logo: '/images/partners/logo_azbit.svg', logoLight: '/images/partners/logo_azbit_light.svg' },
  { name: 'BiFinance', href: 'https://www.bifinance.com/en_us/trade?symbol=DMD/ETH', logo: '/images/partners/logo_bifinance.png', logoLight: '/images/partners/logo_bifinance_light.png' },
  { name: 'BlockServ', href: 'http://blockserv.at/', logo: '/images/partners/logo_blockserv.png' },
  { name: 'PerfectNet', href: 'https://www.perfectnet.at/', logo: '/images/partners/logo_perfectnet.svg' },
];

export default function Partners() {
  const theme = useTheme();

  return (
    <section className="home-partners">
      <div className="container">
        <ul className="home-partners-list">
          {PARTNERS.map((partner) => (
            <li key={partner.name}>
              <a href={partner.href} target="_blank" rel="noopener noreferrer">
                <Image src={theme === 'light' && partner.logoLight ? partner.logoLight : partner.logo} height="100" width="250" alt={partner.name} />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
