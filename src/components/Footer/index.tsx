"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import copy from "copy-to-clipboard";
import { toast } from "react-toastify";
import { useTheme } from "@/hooks";
import { useWeb3Context } from "@/contexts/Web3";
import PrivacyModeIndicator from '@/components/PrivacyModeIndicator';
import RpcConfigurationModal from "@/components/Modals/RPCConfiguration";

const FOOTER_COLUMNS = [
  {
    title: "Communities",
    links: [
      { label: "Discord", href: "https://discord.com/invite/MwqZ2CYcB4" },
      { label: "Telegram", href: "https://t.me/DMDcoin" },
    ],
  },
  {
    title: "Social Media",
    links: [
      { label: "Facebook", href: "https://www.facebook.com/dmdcoin/" },
      { label: "Twitter", href: "https://twitter.com/dmdcoin" },
      { label: "LinkedIn", href: "https://www.linkedin.com/company/dmd-diamond/" },
    ],
  },
  {
    title: "More about DMD Diamond",
    links: [
      { label: "Website", href: "https://bit.diamonds/" },
      { label: "Blog", href: "https://bit.diamonds/blog/" },
      { label: "Medium", href: "https://dmd-diamond.medium.com/" },
      { label: "Bitcointalk", href: "https://bitcointalk.org/index.php?topic=580725.msg64407626#msg64407626" },
    ],
  },
];

export default function Footer() {
  const theme = useTheme();
  const { web3, web3Initialized } = useWeb3Context();
  const [open, setOpen] = useState(false);

  const currentEndpoint = useMemo(() => {
    const provider: any = web3?.currentProvider as any;
    const url: string = provider?.host || provider?.connection?.url || provider?.rpcUrl || '';
    return url;
  }, [web3]);

  const shortUrl = useMemo(() => {
    const url = currentEndpoint || '';
    if (!url) return 'Wallet Provider';
    if (url.length <= 32) return url;
    try {
      const u = new URL(url);
      const host = u.host;
      return host.length > 32 ? host.slice(0, 29) + '...' : host;
    } catch {
      return url.slice(0, 29) + '...';
    }
  }, [currentEndpoint]);

  const copyEndpoint = () => {
    copy(currentEndpoint);
    toast.success("Copied to clipboard");
  };

  return (
    <footer>
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <Image
              className="logo-img"
              src={theme === 'light' ? '/logos/dmd-logo-dark.png' : '/logos/dmd-logo.png'}
              alt="DMD Diamond Logo"
              width={116}
              height={56}
            />
            <p>&copy; {new Date().getFullYear()} DMD Diamond. All rights reserved.</p>
            <div className="footer-controls">
              <div className="footer-rpc">
                <button type="button" onClick={() => setOpen(true)} title={currentEndpoint}>
                  <span className={`footer-rpc-dot${web3Initialized ? ' connected' : ''}`} aria-hidden="true"></span>
                  <span className="footer-rpc-url">RPC: {shortUrl}</span>
                </button>
                {currentEndpoint && (
                  <button type="button" onClick={copyEndpoint} title="Copy to clipboard" aria-label="Copy to clipboard">
                    <i className="far fa-copy" aria-hidden="true"></i>
                  </button>
                )}
              </div>
              <PrivacyModeIndicator />
            </div>
          </div>
          <div className="footer-cols">
            {FOOTER_COLUMNS.map((column) => (
              <div className="footer-col" key={column.title}>
                <h3>{column.title}</h3>
                <ul>
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <a href={link.href} target="_blank" rel="noopener noreferrer">
                        {link.label} <i className="fas fa-external-link-alt" aria-hidden="true"></i>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
      <RpcConfigurationModal isOpen={open} onClose={() => setOpen(false)} />
    </footer>
  );
}
