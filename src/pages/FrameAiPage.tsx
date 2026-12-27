import { motion } from 'framer-motion';
import AIBusinessAudit from '../components/AIBusinessAudit';

export default function FrameAiPage() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="pt-16 sm:pt-20 pb-20 sm:pb-4 min-h-screen bg-[#FF3131] text-black flex flex-col"
    >
      <AIBusinessAudit theme="orange" isStandalone />
    </motion.div>
  );
}
