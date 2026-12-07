import { motion } from 'framer-motion';
import { ArrowUpRight, Star } from 'lucide-react';

const testimonials = [
  {
    quote:
      'Frame2Byte completely transformed our social media presence. Their reels brought us 3x more footfall in the first month!',
    author: 'Café De Ollas',
    role: 'Restaurant & Lifestyle Brand',
    avatar: 'CD',
    badge: '3X FOOTFALL',
  },
  {
    quote:
      'The quality of video editing and storytelling is unmatched. They understand hooks, retention, and viral pacing like pros.',
    author: 'Sakaza Schezwan',
    role: 'FMCG Brand',
    avatar: 'SS',
    badge: '85%+ RETENTION',
  },
  {
    quote:
      'Fast turnarounds, incredible graphic design, and a team that genuinely cares about your brand growth. Highly recommended!',
    author: 'Oottupura Cafe',
    role: 'Culinary & Dining',
    avatar: 'OC',
    badge: '2.6M+ VIEWS',
  },
];

export function ClientTestimonials() {
  return (
    <section className="py-10 sm:py-12 bg-[#FF3131] text-black border-b-2 border-black relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 pb-4 border-b border-black/15">
          <div>
            <div className="inline-block bg-black text-white px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-widest uppercase mb-2">
              KIND WORDS
            </div>
            <h2 className="text-2xl sm:text-4xl lg:text-[42px] font-display font-black tracking-tight uppercase leading-[0.95] text-black">
              OUR CLIENTS{' '}
              <span className="text-white drop-shadow-[0_3px_6px_rgba(0,0,0,0.3)]">
                SAY IT BEST.
              </span>
            </h2>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4 sm:gap-5">
          {testimonials.map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.06 }}
              className="bg-white p-5 rounded-2xl border-2 border-black shadow-[5px_5px_0px_#0B0B0B] flex flex-col justify-between relative"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-0.5">
                  {[...Array(5)].map((_, s) => (
                    <Star
                      key={s}
                      size={13}
                      className="fill-[#FF3131] text-[#FF3131]"
                    />
                  ))}
                </div>
                <span className="bg-black text-white px-2 py-0.5 rounded-full text-[9px] font-mono font-black tracking-wider uppercase">
                  {item.badge}
                </span>
              </div>

              <p className="text-xs font-bold text-black/85 leading-relaxed mb-4 italic">
                "{item.quote}"
              </p>

              <div className="flex items-center gap-2.5 pt-3 border-t border-black/10">
                <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center font-bold text-xs">
                  {item.avatar}
                </div>
                <div>
                  <h4 className="font-display font-black text-xs uppercase text-black">
                    {item.author}
                  </h4>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-black/60">
                    {item.role}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function AboutFounder() {
  return (
    <section
      id="about"
      className="py-10 sm:py-12 bg-[#FF3131] text-black border-b-2 border-black relative overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-[#0B0B0B] text-white border-2 border-black rounded-2xl p-6 sm:p-8 shadow-[6px_6px_0px_#FFF] grid lg:grid-cols-12 gap-6 sm:gap-8 items-center">
          <div className="lg:col-span-4 relative">
            <div className="relative rounded-2xl overflow-hidden border-2 border-white/20 max-w-[280px] mx-auto lg:mx-0">
              <img
                src="/images/zayanintro.jpg"
                alt="Zayan Shaikh"
                loading="lazy"
                decoding="async"
                className="w-full h-auto object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          <div className="lg:col-span-8 text-left">
            <div className="inline-block bg-[#FF3131] text-white px-3 py-0.5 rounded-full text-[10px] font-black tracking-widest uppercase mb-3">
              ABOUT THE FOUNDER
            </div>

            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-display font-black tracking-tight uppercase leading-[0.98] mb-3">
              CREATIVE THINKING.{' '}
              <span className="text-[#FF3131]">DATA-DRIVEN RESULTS.</span>
            </h2>

            <div className="space-y-2.5 text-xs sm:text-sm font-semibold text-white/75 leading-relaxed mb-5">
              <p>
                Hi, I’m Zayan Shaikh, founder of Frame2Byte — pursuing AI & Data Science after completing my Diploma in IT.
              </p>
              <p>
                Over the past year, Frame2Byte has partnered with 30+ international creators, restaurants, and brands, generating millions of views and converting creative attention into real customer growth.
              </p>
            </div>

            <a
              href="https://www.linkedin.com/in/zayan-shaikh-61413b3ab/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FF3131] text-white rounded-xl font-extrabold text-xs uppercase tracking-wider hover:bg-[#D92323] transition-colors shadow-[3px_3px_0px_#FFF]"
            >
              <span>CONNECT ON LINKEDIN</span>
              <ArrowUpRight size={15} className="stroke-[3]" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function About() {
  return (
    <>
      <ClientTestimonials />
      <AboutFounder />
    </>
  );
}
