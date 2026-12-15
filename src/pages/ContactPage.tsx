import { motion } from 'framer-motion';
import CTA from '../components/CTA';

export default function ContactPage() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="pt-16 sm:pt-20 pb-24 md:pb-10 min-h-screen bg-[#FF3131] text-black flex flex-col justify-center overflow-x-hidden"
    >
      <CTA theme="orange" />
    </motion.div>
  );
}
