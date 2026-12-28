import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import AIBusinessAudit from '../components/AIBusinessAudit';

export default function FrameAiPage() {
  const [mobileResultsVisible, setMobileResultsVisible] = useState(false);
  const [desktopResultsVisible, setDesktopResultsVisible] = useState(false);

  useEffect(() => {
    const handleMobileToggle = (event: Event) => {
      const custom = event as CustomEvent<{ visible?: boolean }>;
      setMobileResultsVisible(Boolean(custom.detail?.visible));
    };
    const handleDesktopToggle = (event: Event) => {
      const custom = event as CustomEvent<{ visible?: boolean }>;
      setDesktopResultsVisible(Boolean(custom.detail?.visible));
    };
    window.addEventListener('frameai:mobile-results-visible', handleMobileToggle);
    window.addEventListener('frameai:desktop-results-visible', handleDesktopToggle);
    return () => {
      window.removeEventListener('frameai:mobile-results-visible', handleMobileToggle);
      window.removeEventListener('frameai:desktop-results-visible', handleDesktopToggle);
    };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={`${
        mobileResultsVisible ? 'pt-3 md:pt-20' : 'pt-14 md:pt-20'
      } ${
        desktopResultsVisible ? 'lg:pt-[64px] lg:pb-3 lg:h-screen lg:overflow-hidden' : ''
      } pb-20 md:pb-4 min-h-screen bg-[#090909] text-white flex flex-col`}
    >
      <AIBusinessAudit theme="orange" isStandalone />
    </motion.div>
  );
}
