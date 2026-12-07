import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ArrowUpRight } from 'lucide-react';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import GraphicDesignShowcase from '../components/GraphicDesignShowcase';
import ReelShowcase from '../components/ReelShowcase';

const reelVideos = [
  { id: 1, title: 'REEL 01', category: 'SHORT-FORM EDIT', src: '/videos/video3.mp4' },
  { id: 2, title: 'REEL 02', category: 'GROWTH CONTENT', src: '/videos/video7.mp4' },
  { id: 3, title: 'REEL 03', category: 'VIRAL CAMPAIGN', src: '/videos/video8.mp4' },
  { id: 4, title: 'REEL 04', category: 'HIGH RETENTION', src: '/videos/video9.mp4' },
  { id: 5, title: 'REEL 05', category: 'MOTION EDIT', src: '/videos/video12.mp4' },
];

const visualDesigns = [
  { id: 1, title: 'GRAPHIC 01', category: 'BRAND IDENTITY', src: '/images/image8.jpeg' },
  { id: 2, title: 'GRAPHIC 02', category: 'AI CAMPAIGN', src: '/images/image10.jpeg' },
  { id: 3, title: 'GRAPHIC 03', category: 'BRANDING POST', src: '/images/images3.png' },
  { id: 4, title: 'GRAPHIC 04', category: 'MARKETING ASSET', src: '/images/whatsapp_post.jpeg' },
  { id: 5, title: 'GRAPHIC 05', category: 'E-COMMERCE DESIGN', src: '/images/grindup_post1.png' },
];

function Modal({
  isOpen,
  onClose,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[100] flex flex-col bg-black/95 backdrop-blur-3xl cursor-default p-4 sm:p-8"
        >
          <div className="w-full flex justify-between items-center mb-4 max-w-5xl mx-auto">
            <button
              onClick={onClose}
              className="flex items-center gap-2 bg-[#FF3131] px-4 py-2 rounded-md text-white font-black tracking-widest text-xs uppercase shadow-lg hover:bg-[#D92323] transition-all cursor-pointer"
            >
              <ChevronLeft size={18} />
              <span>CLOSE PREVIEW</span>
            </button>
          </div>

          <div className="flex-1 w-full flex items-center justify-center relative max-w-5xl mx-auto overflow-hidden">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-full max-h-[80vh] flex items-center justify-center rounded-2xl overflow-hidden border-2 border-white/20 bg-black"
            >
              {children}
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function PortfolioPage() {
  const [selectedMedia, setSelectedMedia] = useState<{
    type: 'video' | 'image';
    src: string;
    title: string;
  } | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const openModal = (media: { type: 'video' | 'image'; src: string; title: string }) => {
    setSelectedMedia(media);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setTimeout(() => setSelectedMedia(null), 250);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="pt-20 sm:pt-24 pb-20 sm:pb-14 min-h-screen bg-white text-black overflow-x-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* SECTION 1: REELS & VIDEO */}
        <section className="mb-10 sm:mb-12">
          <ReelShowcase
            reels={reelVideos}
            onOpenModal={(video) => openModal({ ...video, type: 'video' })}
            title={
              <>
                REELS & <br />
                <span className="text-[#FF3131]">VIDEO.</span>
              </>
            }
            subtitle={
              <>
                AI-POWERED BRANDING, <span className="text-[#FF3131]">HIGH-RETENTION</span> SHORT-FORM CONTENT, AND CREATIVE DIRECTION FOR HIGH-GROWTH BRANDS.
              </>
            }
            categoryNumber="01"
            categoryTitle="SHORT-FORM REEL EDITS"
            categoryTag="[HIGH-RETENTION REELS]"
          />
        </section>

        <div className="w-full my-8 sm:my-10 flex items-center justify-center">
          <div className="w-full h-px bg-black/15" />
        </div>

        {/* SECTION 2: GRAPHIC DESIGN */}
        <section className="mb-10 sm:mb-14">
          <GraphicDesignShowcase
            items={visualDesigns}
            onOpenModal={(item) => openModal({ ...item, type: 'image' })}
            title={
              <>
                GRAPHIC <br />
                <span className="text-[#FF3131]">DESIGN.</span>
              </>
            }
            subtitle={
              <>
                HIGH-IMPACT BRAND ARTWORK, SOCIAL CREATIVES, AND CAMPAIGN POSTERS CRAFTED FOR VIRAL ATTRACTION.
              </>
            }
            categoryNumber="02"
            categoryTitle="CURATED ARTWORK"
            categoryTag="[PINS]"
          />
        </section>

        {/* Compact Footer CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="p-6 sm:p-10 rounded-3xl bg-[#0B0B0B] text-white border-2 border-black text-center relative overflow-hidden shadow-[8px_8px_0px_#FF3131]"
        >
          <div className="inline-block bg-[#FF3131] text-white px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest mb-3">
            WORK WITH FRAME2BYTE
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-black uppercase tracking-tight mb-3 leading-tight max-w-2xl mx-auto">
            READY TO BUILD SOMETHING <span className="text-[#FF3131]">LEGENDARY?</span>
          </h2>
          <p className="text-white/75 text-xs sm:text-sm max-w-xl mx-auto mb-6 font-bold leading-relaxed">
            Explore our studio services or run a diagnostic audit on your Instagram profile with Frame AI.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/contact"
              className="px-6 py-3 bg-[#FF3131] text-white rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-2 hover:bg-[#D92323] transition-colors shadow-[3px_3px_0px_#FFF]"
            >
              <span>LET'S TALK</span>
              <ArrowUpRight size={16} className="stroke-[3]" />
            </Link>
            <Link
              to="/services"
              className="px-6 py-3 bg-white text-black rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-2 hover:bg-neutral-100 transition-colors"
            >
              <span>VIEW SERVICES</span>
            </Link>
          </div>
        </motion.div>
      </div>

      {/* Modal Lightbox */}
      <Modal isOpen={isModalOpen} onClose={closeModal}>
        {selectedMedia?.type === 'video' ? (
          <video
            controls
            autoPlay
            playsInline
            {...({ 'webkit-playsinline': 'true' } as Record<string, string>)}
            preload="auto"
            className="max-w-full max-h-[80vh] rounded-xl object-contain shadow-2xl bg-black"
          >
            <source src={selectedMedia.src} type="video/mp4; codecs=avc1.42E01E, mp4a.40.2" />
            <source src={selectedMedia.src} type="video/mp4" />
          </video>
        ) : selectedMedia?.type === 'image' ? (
          <img
            src={selectedMedia.src}
            alt={selectedMedia.title}
            className="max-w-full max-h-[80vh] rounded-xl object-contain shadow-2xl"
          />
        ) : null}
      </Modal>
    </motion.div>
  );
}
