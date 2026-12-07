import { motion } from 'framer-motion';
import Hero from '../components/Hero';
import SocialProof from '../components/SocialProof';
import StudioTransition from '../components/StudioTransition';
import Services from '../components/Services';
import Portfolio from '../components/Portfolio';
import AIBusinessAudit from '../components/AIBusinessAudit';
import { ClientTestimonials, AboutFounder } from '../components/About';
import CTA from '../components/CTA';

export default function Home() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
    >
      {/* 1. HOME / HERO — ORANGE (Mobile) */}
      <Hero />
      <SocialProof />
      {/* 2. ONE STUDIO — WHITE */}
      <StudioTransition />
      {/* 3. STANDALONE SERVICES — ORANGE */}
      <Services />
      {/* 4. REELS, SHORTS & GRAPHIC DESIGN — WHITE */}
      <Portfolio />
      {/* 5. OUR CLIENTS SAY IT BEST — ORANGE (Moved directly before Frame.AI) */}
      <ClientTestimonials />
      {/* 6. FRAME.AI — WHITE */}
      <AIBusinessAudit theme="white" />
      {/* 7. ABOUT ME — ORANGE */}
      <AboutFounder />
      {/* 8. LET'S BUILD / CONTACT — WHITE */}
      <CTA theme="white" />
    </motion.div>
  );
}
