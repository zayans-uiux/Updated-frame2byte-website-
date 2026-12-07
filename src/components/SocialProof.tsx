import { motion } from 'framer-motion';
import { Eye, TrendingUp, Rocket, Users } from 'lucide-react';

const stats = [
  { icon: <Eye className="text-[#FF3131]" size={18} />, value: '3.4M+', label: 'Views Generated' },
  { icon: <TrendingUp className="text-[#FF3131]" size={18} />, value: '35+', label: 'Happy Clients' },
  { icon: <Rocket className="text-[#FF3131]" size={18} />, value: '100+', label: 'Projects Completed' },
  { icon: <Users className="text-[#FF3131]" size={18} />, value: '723K+', label: 'Accounts Reached' },
];

export default function SocialProof() {
  return (
    <section
      id="social-proof"
      className="py-6 sm:py-8 bg-[#0B0B0B] text-white border-y border-white/10 relative z-20 scroll-mt-16"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-white/10">
          {stats.map((stat, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.06 }}
              className={`py-4 px-3 sm:px-5 flex flex-col items-center text-center ${
                i % 2 === 0 ? '' : 'max-md:border-l max-md:border-white/10'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <div className="p-1.5 rounded-md bg-white/10">
                  {stat.icon}
                </div>
                <div className="text-2xl sm:text-3xl lg:text-4xl font-display font-black tracking-tight tabular-nums text-white">
                  <span className="text-[#FF3131]">{stat.value.slice(0, -1)}</span>
                  {stat.value.slice(-1)}
                </div>
              </div>
              <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-white/65">
                {stat.label}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
