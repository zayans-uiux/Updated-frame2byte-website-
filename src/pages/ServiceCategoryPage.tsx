import { motion } from 'framer-motion';
import { ArrowLeft, ArrowUpRight, Check, Layers, Palette, Sparkles, Video } from 'lucide-react';
import { Link } from 'react-router-dom';
import CurrencyToggle from '../components/CurrencyToggle';
import AnimatedPrice from '../components/AnimatedPrice';
import {
  CategoryId,
  SERVICE_CATEGORIES,
  SERVICES_CATALOG,
  getServicePriceDisplay,
} from '../data/servicesData';

interface ServiceCategoryPageProps {
  categoryId: CategoryId;
}

function getCategoryMeta(categoryId: CategoryId) {
  switch (categoryId) {
    case 'graphic-design':
      return {
        kicker: '01 · STANDALONE SERVICES',
        headingPrefix: 'GRAPHIC',
        headingAccent: 'DESIGN',
        subtitle:
          'Standalone social creatives, multi-slide carousels, campaign visuals, and AI-assisted product design built for high clarity.',
        icon: <Palette size={18} className="text-[#FF3131]" />,
      };
    case 'reels-video':
      return {
        kicker: '02 · STANDALONE SERVICES',
        headingPrefix: 'REELS &',
        headingAccent: 'VIDEO',
        subtitle:
          'Short-form editing tiers, AI reel production, sound design, and custom motion graphics engineered for audience retention.',
        icon: <Video size={18} className="text-[#FF3131]" />,
      };
    case 'creative-services':
    default:
      return {
        kicker: '03 · CREATIVE SERVICES',
        headingPrefix: 'ADDITIONAL',
        headingAccent: 'IDENTITY',
        subtitle:
          'Retention-driven script writing, monthly content roadmaps, and foundational brand build-up systems.',
        icon: <Layers size={18} className="text-[#FF3131]" />,
      };
  }
}

export default function ServiceCategoryPage({ categoryId }: ServiceCategoryPageProps) {
  const categoryInfo = SERVICE_CATEGORIES.find((c) => c.id === categoryId);
  const meta = getCategoryMeta(categoryId);
  const services = SERVICES_CATALOG.filter((s) => s.categoryId === categoryId).sort(
    (a, b) => a.priceInr - b.priceInr
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="pt-[72px] sm:pt-[78px] pb-28 sm:pb-16 min-h-screen bg-[#FF3131] text-black overflow-x-hidden"
    >
      {/* Top-Left Compact Back Button */}
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 mb-3 sm:mb-4">
        <Link
          to="/services"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white hover:bg-black hover:text-white text-black border-[1.5px] border-black rounded-lg font-display font-black text-[9.5px] sm:text-[10px] uppercase tracking-wider shadow-[2px_2px_0px_#0B0B0B] transition-all"
        >
          <ArrowLeft size={11} className="stroke-[3]" />
          <span>BACK TO SERVICES</span>
        </Link>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Heading + Subtitle on Left, Smaller INR/USD Toggle Aligned Bottom-Right */}
        <header className="pb-5 mb-7 border-b-2 border-black/15 flex flex-col md:flex-row md:items-end justify-between gap-3 md:gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 bg-black text-white px-2.5 py-0.5 rounded-full text-[10px] font-mono font-black tracking-widest uppercase mb-2">
              <span>{meta.kicker}</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-[44px] font-display font-black tracking-tight uppercase leading-[0.95] text-black mb-2">
              {meta.headingPrefix}{' '}
              <span className="text-white drop-shadow-[0_3px_6px_rgba(0,0,0,0.3)]">
                {meta.headingAccent}
              </span>
            </h1>

            <p className="text-xs sm:text-sm font-bold text-black/85 leading-relaxed max-w-xl">
              {meta.subtitle || categoryInfo?.description}
            </p>
          </div>

          <div className="self-end shrink-0">
            <CurrencyToggle variant="orange" />
          </div>
        </header>

        {/* Individual Service Cards Grid (Sorted Ascending by INR Starting Price) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch mb-10">
          {services.map((service, idx) => {
            const inrDisplay = getServicePriceDisplay(service, 'INR');
            const usdDisplay = getServicePriceDisplay(service, 'USD');

            return (
              <motion.article
                key={service.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className="bg-white text-black border-2 border-black rounded-2xl p-5 sm:p-6 shadow-[5px_5px_0px_#0B0B0B] hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="w-9 h-9 rounded-lg bg-black text-[#FF3131] flex items-center justify-center shrink-0">
                      {service.isAiAssisted ? <Sparkles size={16} /> : meta.icon}
                    </div>
                    <span className="font-mono font-black text-[11px] text-black/45 tabular-nums">
                      0{idx + 1}
                    </span>
                  </div>

                  <h2 className="text-lg sm:text-xl font-display font-black uppercase tracking-tight text-black leading-snug mb-2">
                    {service.name}
                  </h2>

                  <div className="mb-3">
                    <AnimatedPrice
                      inrPrice={inrDisplay.primary}
                      usdPrice={usdDisplay.primary}
                      period={service.suffixInr}
                      className="text-2xl sm:text-3xl font-display font-black tabular-nums text-[#FF3131]"
                    />
                  </div>

                  <p className="text-xs sm:text-[13px] font-semibold text-black/75 leading-relaxed">
                    {service.shortDesc}
                  </p>
                </div>

                <div className="mt-4 pt-3.5 border-t border-black/10 flex flex-col gap-4">
                  <div>
                    <div className="text-[10px] font-mono font-black uppercase tracking-widest text-black/55 mb-2">
                      {service.includesLabel}
                    </div>
                    <ul className="space-y-1.5">
                      {service.includes.map((point, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-2 text-xs font-bold text-black/90 leading-snug"
                        >
                          <Check size={13} className="stroke-[3] text-[#FF3131] shrink-0 mt-0.5" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    to="/contact"
                    className="w-full py-2.5 px-4 bg-black hover:bg-[#FF3131] text-white rounded-xl font-display font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors shadow-[3px_3px_0px_rgba(0,0,0,0.2)]"
                  >
                    <span>ENQUIRE NOW</span>
                    <ArrowUpRight size={14} className="stroke-[3]" />
                  </Link>
                </div>
              </motion.article>
            );
          })}
        </div>

        {/* Bottom Contact / Enquiry CTA */}
        <div className="bg-[#0B0B0B] text-white border-2 border-black rounded-2xl p-6 sm:p-8 shadow-[6px_6px_0px_#FFF] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-display font-black uppercase tracking-tight">
              READY TO START YOUR{' '}
              <span className="text-[#FF3131]">PROJECT?</span>
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-white/70 mt-1">
              Reach out with your creative requirements and we&apos;ll lock in your turnaround timeline.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto shrink-0">
            <Link
              to="/services"
              className="px-4 py-3 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl font-display font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors"
            >
              <ArrowLeft size={14} />
              <span>SERVICES</span>
            </Link>
            <Link
              to="/contact"
              className="flex-1 sm:flex-initial px-6 py-3 bg-[#FF3131] hover:bg-[#D92323] text-white rounded-xl font-display font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[3px_3px_0px_#FFF] transition-colors"
            >
              <span>LET&apos;S TALK</span>
              <ArrowUpRight size={15} className="stroke-[3]" />
            </Link>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
