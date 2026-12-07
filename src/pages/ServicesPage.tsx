import { motion } from 'framer-motion';
import { Palette, Video, Layers, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';

const servicePillars = [
  {
    num: '01',
    title: 'GRAPHIC DESIGN',
    desc: 'Single posts, carousels, storytelling sequences, brand marketing creatives, and AI product design.',
    startingInr: 'From ₹699',
    to: '/services/graphic-design',
    icon: <Palette size={18} className="text-[#FF3131]" />,
  },
  {
    num: '02',
    title: 'REELS',
    desc: 'Basic to premium short-form edits, AI reel creation, sound design, and advanced motion graphics.',
    startingInr: 'From ₹999',
    to: '/services/reels',
    icon: <Video size={18} className="text-[#FF3131]" />,
  },
  {
    num: '03',
    title: 'ADDITIONAL IDENTITY',
    desc: 'Structured script writing, monthly content planning calendars, and complete brand build-up direction.',
    startingInr: 'From ₹799',
    to: '/services/additional-identity',
    icon: <Layers size={18} className="text-[#FF3131]" />,
  },
];

export default function ServicesPage() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="pt-24 sm:pt-28 pb-28 sm:pb-16 min-h-screen bg-[#FF3131] text-black flex flex-col justify-center"
    >
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6">
        {/* Overview Header (Always INR on Overview) */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 pb-4 border-b border-black/15">
          <div className="max-w-lg">
            <div className="inline-block bg-black text-white px-2.5 py-0.5 rounded-full text-[9.5px] font-black tracking-widest uppercase mb-2">
              WHAT WE DO
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-[32px] font-display font-black tracking-tight uppercase leading-[1.02] text-black">
              FRAME2BYTE{' '}
              <span className="text-white drop-shadow-[0_3px_6px_rgba(0,0,0,0.3)]">
                STANDALONE SERVICES
              </span>
            </h1>
          </div>
        </div>

        {/* 3 Service Boxes */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {servicePillars.map((service, i) => (
            <motion.div
              key={service.num}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
            >
              <Link
                to={service.to}
                className="h-full bg-white p-5 sm:p-6 rounded-2xl border-2 border-black shadow-[5px_5px_0px_#0B0B0B] flex flex-col justify-between hover:-translate-y-1 transition-all duration-200 group cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono font-black text-xs text-black/55 tabular-nums">
                      {service.num} · {service.startingInr}
                    </span>
                    <div className="w-9 h-9 rounded-lg bg-black flex items-center justify-center">
                      {service.icon}
                    </div>
                  </div>

                  <h2 className="text-lg sm:text-xl font-display font-black text-black uppercase tracking-tight mb-1.5">
                    {service.title}
                  </h2>

                  <p className="text-xs sm:text-[13px] font-semibold text-black/75 leading-relaxed mb-5">
                    {service.desc}
                  </p>
                </div>

                <div className="pt-3 border-t border-black/10 flex items-center justify-between text-[11px] font-black uppercase tracking-widest text-black group-hover:text-[#FF3131] transition-colors">
                  <span>CLICK HERE →</span>
                  <ArrowUpRight size={14} className="stroke-[3]" />
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
