import { ReactNode, useState } from 'react';
import { motion } from 'framer-motion';
import { Maximize2, ArrowUpRight, Image as ImageIcon } from 'lucide-react';
import { ProductMockupAsset } from '../data/portfolioData';

interface ProductMockupsShowcaseProps {
  items: ProductMockupAsset[];
  onOpenModal: (item: ProductMockupAsset) => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  categoryNumber?: string;
  categoryTag?: string;
  actionButton?: ReactNode;
  onOrangeBg?: boolean;
}

function ProductMockupCard({
  item,
  index,
  onOpenModal,
  flexGrow,
  className = '',
}: {
  item: ProductMockupAsset;
  index: number;
  onOpenModal: (item: ProductMockupAsset) => void;
  flexGrow?: number;
  className?: string;
}) {
  const [isLoaded, setIsLoaded] = useState(false);

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.35, delay: index * 0.04 }}
      style={flexGrow ? { flexGrow, flexBasis: 0 } : undefined}
      onClick={() => onOpenModal(item)}
      className={`min-w-0 group relative bg-white rounded-2xl sm:rounded-[1.5rem] border-2 border-black shadow-[5px_5px_0px_#0B0B0B] hover:-translate-y-1 transition-all duration-300 overflow-hidden cursor-pointer flex flex-col ${className}`}
    >
      {/* Pure Uncropped Native-Aspect Image Surface — Zero black bars or distortion */}
      <div className="relative w-full overflow-hidden bg-white">
        {!isLoaded && (
          <div
            style={{ aspectRatio: `${item.width} / ${item.height}` }}
            className="w-full bg-neutral-100 animate-pulse flex items-center justify-center"
          >
            <ImageIcon size={24} className="text-black/20" />
          </div>
        )}

        <img
          src={item.src}
          alt={item.title}
          width={item.width}
          height={item.height}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setIsLoaded(true)}
          className={`w-full h-auto block transition-transform duration-300 group-hover:scale-[1.02] ${
            isLoaded ? 'opacity-100' : 'opacity-0 absolute inset-0'
          }`}
        />

        {/* Compact Expand Action Icon */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenModal(item);
          }}
          aria-label={`Expand ${item.title}`}
          title="Expand Mockup"
          className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-black/80 hover:bg-[#FF3131] text-white flex items-center justify-center border border-white/20 shadow-xs opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-all cursor-pointer"
        >
          <Maximize2 size={13} />
        </button>
      </div>

      {/* Crisp Fixed-Height Card Footer */}
      <div className="h-[46px] sm:h-[54px] px-2 sm:px-3.5 border-t-2 border-black bg-white flex items-center justify-between gap-1 sm:gap-2 shrink-0">
        <div className="min-w-0">
          <div className="text-[7.5px] sm:text-[9px] font-mono font-bold uppercase tracking-wider text-[#FF3131] truncate">
            {item.category}
          </div>
          <div className="text-[9.5px] sm:text-sm font-display font-black uppercase tracking-tight text-black truncate">
            {item.title}
          </div>
        </div>

        <span className="w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-black group-hover:bg-[#FF3131] text-white flex items-center justify-center shrink-0 transition-colors">
          <ArrowUpRight size={11} className="stroke-[3] sm:w-3 sm:h-3" />
        </span>
      </div>
    </motion.article>
  );
}

export default function ProductMockupsShowcase({
  items,
  onOpenModal,
  title,
  subtitle,
  categoryNumber = '03',
  categoryTag = '[PRODUCT MOCKUPS]',
  actionButton,
  onOrangeBg = false,
}: ProductMockupsShowcaseProps) {
  const portraitItems = items.filter((item) => item.height > item.width);
  const landscapeItems = items.filter((item) => item.width >= item.height);

  const mobilePortraitRow1 = portraitItems.slice(0, 2);
  const mobilePortraitRow2 = portraitItems.slice(2, 4);

  const tabletRow1 = items.slice(0, 2);
  const tabletRow2 = items.slice(2, 4);
  const tabletRow3 = items.slice(4, 6);
  const tabletRow4 = items.slice(6, 7);

  return (
    <div className="w-full">
      {/* Header Row matching Reels & Graphic Design typography */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6 sm:mb-8">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 mb-2.5">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 animate-pulse ${
                onOrangeBg ? 'bg-black' : 'bg-[#FF3131] shadow-[0_0_8px_#FF3131]'
              }`}
            />
            <span
              className={`text-xs sm:text-sm font-mono font-black uppercase tracking-wider ${
                onOrangeBg ? 'text-white' : 'text-[#FF3131]'
              }`}
            >
              {categoryNumber} / {categoryTag}
            </span>
          </div>

          <h2 className="text-2xl sm:text-4xl lg:text-[2.5rem] font-display font-black tracking-tight uppercase leading-[0.96] text-black mb-2.5">
            {title || (
              <>
                PRODUCT <br />
                <span className={onOrangeBg ? 'text-white' : 'text-[#FF3131]'}>
                  MOCKUPS.
                </span>
              </>
            )}
          </h2>

          <p className="text-xs sm:text-sm md:text-base font-extrabold text-black/85 uppercase tracking-wide leading-relaxed">
            {subtitle ||
              'CREATIVE PRODUCT VISUALISATIONS, MOCKUPS AND DESIGN CONCEPTS BUILT WITH REAL-WORLD MATERIALS AND PRECISION PRESENTATION.'}
          </p>
        </div>

        {actionButton && <div className="shrink-0">{actionButton}</div>}
      </div>

      {/* 1. MOBILE (<640px): 2x2 Side-by-Side Vertical Pairs + 3 Individual Full-Width Horizontal Bike Rows */}
      <div className="flex flex-col gap-3.5 sm:hidden">
        {mobilePortraitRow1.length > 0 && (
          <div className="flex items-stretch gap-3 w-full">
            {mobilePortraitRow1.map((item, idx) => (
              <ProductMockupCard
                key={item.id}
                item={item}
                index={idx}
                flexGrow={item.width / item.height}
                onOpenModal={onOpenModal}
              />
            ))}
          </div>
        )}

        {mobilePortraitRow2.length > 0 && (
          <div className="flex items-stretch gap-3 w-full">
            {mobilePortraitRow2.map((item, idx) => (
              <ProductMockupCard
                key={item.id}
                item={item}
                index={mobilePortraitRow1.length + idx}
                flexGrow={item.width / item.height}
                onOpenModal={onOpenModal}
              />
            ))}
          </div>
        )}

        {landscapeItems.map((item, idx) => (
          <ProductMockupCard
            key={item.id}
            item={item}
            index={portraitItems.length + idx}
            onOpenModal={onOpenModal}
          />
        ))}
      </div>

      {/* 2. TABLET (640px - 1023px): Balanced 2-up Justified Rows preserving exact native ratios */}
      <div className="hidden sm:flex lg:hidden flex-col gap-5">
        {[tabletRow1, tabletRow2, tabletRow3].map((row, rIdx) => (
          <div key={rIdx} className="flex items-stretch gap-5 w-full">
            {row.map((item, cIdx) => (
              <ProductMockupCard
                key={item.id}
                item={item}
                index={rIdx * 2 + cIdx}
                flexGrow={item.width / item.height}
                onOpenModal={onOpenModal}
              />
            ))}
          </div>
        ))}
        {tabletRow4.length > 0 && (
          <div className="flex justify-start w-full">
            <ProductMockupCard
              item={tabletRow4[0]}
              index={6}
              onOpenModal={onOpenModal}
              className="w-[calc(50%-10px)]"
            />
          </div>
        )}
      </div>

      {/* 3. DESKTOP / LAPTOP (1024px+): Editorial Justified Gallery (4 Portraits Row + 3 Landscapes Row) */}
      <div className="hidden lg:flex flex-col gap-5">
        {portraitItems.length > 0 && (
          <div className="flex items-stretch gap-5 w-full">
            {portraitItems.map((item, idx) => (
              <ProductMockupCard
                key={item.id}
                item={item}
                index={idx}
                flexGrow={item.width / item.height}
                onOpenModal={onOpenModal}
              />
            ))}
          </div>
        )}

        {landscapeItems.length > 0 && (
          <div className="flex items-stretch gap-5 w-full">
            {landscapeItems.map((item, idx) => (
              <ProductMockupCard
                key={item.id}
                item={item}
                index={portraitItems.length + idx}
                flexGrow={item.width / item.height}
                onOpenModal={onOpenModal}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
