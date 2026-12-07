import { motion } from 'framer-motion';
import { useCurrency } from '../context/CurrencyContext';

interface CurrencyToggleProps {
  className?: string;
  variant?: 'dark' | 'light' | 'orange';
}

export default function CurrencyToggle({
  className = '',
  variant = 'dark',
}: CurrencyToggleProps) {
  const { currency, setCurrency } = useCurrency();

  const containerStyle =
    variant === 'orange'
      ? 'bg-black text-white border-[1.5px] border-black shadow-[2px_2px_0px_#FFF]'
      : variant === 'light'
      ? 'bg-black text-white border-[1.5px] border-black shadow-[2px_2px_0px_#0B0B0B]'
      : 'bg-black text-white border border-white/20 shadow-md';

  return (
    <div className={`flex justify-end items-center ${className}`}>
      <div
        className={`relative inline-flex items-center p-0.5 rounded-full backdrop-blur-md transition-transform duration-200 md:hover:scale-[1.03] ${containerStyle}`}
      >
        <button
          type="button"
          onClick={() => setCurrency('INR')}
          aria-label="Switch to INR pricing"
          className={`relative z-10 px-2.5 sm:px-3 py-1 min-h-[26px] sm:min-h-[28px] rounded-full text-[9.5px] sm:text-[10px] font-black uppercase tracking-wider flex items-center justify-center transition-colors duration-200 select-none cursor-pointer ${
            currency === 'INR'
              ? 'text-white'
              : 'text-white/75 hover:text-white'
          }`}
        >
          {currency === 'INR' && (
            <motion.div
              layoutId="activeCurrencyPill"
              className="absolute inset-0 bg-[#FF3131] rounded-full border border-white/20 z-0"
              transition={{ type: 'spring', stiffness: 500, damping: 35 }}
            />
          )}
          <span className="relative z-10 whitespace-nowrap">INR (₹)</span>
        </button>

        <button
          type="button"
          onClick={() => setCurrency('USD')}
          aria-label="Switch to USD pricing"
          className={`relative z-10 px-2.5 sm:px-3 py-1 min-h-[26px] sm:min-h-[28px] rounded-full text-[9.5px] sm:text-[10px] font-black uppercase tracking-wider flex items-center justify-center transition-colors duration-200 select-none cursor-pointer ${
            currency === 'USD'
              ? 'text-white'
              : 'text-white/75 hover:text-white'
          }`}
        >
          {currency === 'USD' && (
            <motion.div
              layoutId="activeCurrencyPill"
              className="absolute inset-0 bg-[#FF3131] rounded-full border border-white/20 z-0"
              transition={{ type: 'spring', stiffness: 500, damping: 35 }}
            />
          )}
          <span className="relative z-10 whitespace-nowrap">USD ($)</span>
        </button>
      </div>
    </div>
  );
}
