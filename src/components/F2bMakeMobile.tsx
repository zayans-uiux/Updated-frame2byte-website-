import { useMemo } from 'react';
import { motion, AnimatePresence, PanInfo } from 'framer-motion';
import {
  Minus,
  Plus,
  ChevronUp,
  ChevronDown,
  Trash2,
  Camera,
  RotateCcw,
  PackageOpen,
  AlertCircle,
} from 'lucide-react';
import {
  CategoryId,
  Currency,
  ServiceItem,
  formatAmount,
  getUnitPrice,
  getServiceBillingType,
  getServicePriceDisplay,
} from '../data/servicesData';
import { CapturedPackageItem } from '../utils/capturePackageImage';

export interface MobileCategoryDef {
  id: CategoryId;
  label: string;
}

interface F2bMakeMobileProps {
  categories: MobileCategoryDef[];
  activeCategory: CategoryId;
  onSelectCategory: (id: CategoryId) => void;
  visibleServices: ServiceItem[];
  quantities: Record<string, number>;
  categoryCounts: Record<CategoryId, number>;
  selectedItems: CapturedPackageItem[];
  totals: {
    monthlyTotal: number;
    oneTimeTotal: number;
    finalTotal: number;
    hasVariablePricing: boolean;
    totalUnits: number;
  };
  currency: Currency;
  onCurrencyChange: (currency: Currency) => void;
  onUpdateQuantity: (serviceId: string, delta: number) => void;
  onRemoveService: (serviceId: string) => void;
  onRequestReset: () => void;
  onCapturePackage: () => void;
  isCapturing: boolean;
  captureError: string | null;
  isDrawerOpen: boolean;
  onSetDrawerOpen: (open: boolean) => void;
}

export default function F2bMakeMobile({
  categories,
  activeCategory,
  onSelectCategory,
  visibleServices,
  quantities,
  categoryCounts,
  selectedItems,
  totals,
  currency,
  onCurrencyChange,
  onUpdateQuantity,
  onRemoveService,
  onRequestReset,
  onCapturePackage,
  isCapturing,
  captureError,
  isDrawerOpen,
  onSetDrawerOpen,
}: F2bMakeMobileProps) {
  // Group selected items by category preserving canonical category order
  const groupedSelectedItems = useMemo(() => {
    const ordered: { title: string; items: CapturedPackageItem[] }[] = [];
    for (const cat of categories) {
      const catItems = selectedItems.filter((item) => item.categoryTitle === cat.label);
      if (catItems.length > 0) {
        ordered.push({ title: cat.label, items: catItems });
      }
    }
    return ordered;
  }, [categories, selectedItems]);

  const handleCollapsedPanEnd = (
    _: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.y <= -24 || info.velocity.y <= -180) {
      onSetDrawerOpen(true);
    }
  };

  const handleExpandedPanEnd = (
    _: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.y >= 42 || info.velocity.y >= 220) {
      onSetDrawerOpen(false);
    }
  };

  const serviceCountLabel =
    selectedItems.length === 1
      ? '1 service'
      : `${selectedItems.length} services`;

  return (
    <div className="md:hidden bg-white text-[#0B0B0B] min-h-[calc(100vh-4rem)] pb-40">
      {/* 1. Minimal Mobile Header: F2B.Make on Left + Compact Currency Toggle on Right */}
      <div className="px-4 pt-3 pb-3 flex items-center justify-between gap-3">
        <h1 className="font-display font-black text-[26px] tracking-tight leading-none text-[#0B0B0B]">
          F2B<span className="text-[#FF3131]">.</span>Make
        </h1>

        <div
          role="group"
          aria-label="Currency selector"
          className="inline-flex items-center p-0.5 rounded-full bg-neutral-100 border border-black/[0.08] shrink-0"
        >
          {(['INR', 'USD'] as Currency[]).map((code) => {
            const isActive = currency === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => onCurrencyChange(code)}
                aria-pressed={isActive}
                className={`relative px-3 h-8 rounded-full text-[11px] font-mono font-bold tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                  isActive ? 'text-white' : 'text-[#0B0B0B]/65'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobileMakeCurrencyActive"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-[#0B0B0B]"
                  />
                )}
                <span className="relative z-10">{code}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Sticky Horizontally Scrollable Category Header Bar */}
      <div className="sticky top-[56px] z-30 bg-white/95 backdrop-blur-md border-b border-black/[0.08]">
        <div
          role="tablist"
          aria-label="Service categories"
          className="flex items-center gap-2.5 overflow-x-auto no-scrollbar px-4 py-3"
        >
          {categories.map((cat) => {
            const isActive = activeCategory === cat.id;
            const count = categoryCounts[cat.id];
            return (
              <button
                key={cat.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => onSelectCategory(cat.id)}
                className={`relative shrink-0 h-12 px-5 rounded-2xl text-[14px] font-display font-bold tracking-tight whitespace-nowrap flex items-center gap-2 border-2 border-[#FF3131] transition-colors cursor-pointer ${
                  isActive
                    ? 'text-white shadow-[0_3px_12px_rgba(255,49,49,0.2)]'
                    : 'bg-white text-[#0B0B0B] active:bg-[#FF3131]/[0.06]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobileMakeActiveCategory"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    className="absolute inset-0 rounded-[14px] bg-[#0B0B0B]"
                  />
                )}
                <span className="relative z-10">{cat.label}</span>
                {count > 0 && (
                  <span className="relative z-10 min-w-[20px] h-[20px] px-1.5 rounded-full text-[10.5px] font-mono font-bold tabular-nums flex items-center justify-center bg-[#FF3131] text-white">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Service Selection Cards — Compact, Minimal, Thumb-Friendly */}
      <div className="px-4 pt-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeCategory}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="space-y-2.5"
          >
            {visibleServices.map((service) => {
              const qty = quantities[service.id] ?? 0;
              const isSelected = qty > 0;
              const billingType = getServiceBillingType(service);
              const { primary, suffix } = getServicePriceDisplay(service, currency);
              const unitPrice = getUnitPrice(service, currency);

              return (
                <div
                  key={service.id}
                  className={`rounded-2xl px-4 py-3.5 border transition-colors duration-150 flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-white border-[#FF3131] shadow-[0_2px_14px_rgba(255,49,49,0.08)]'
                      : 'bg-[#F7F7F5] border-black/[0.06]'
                  }`}
                >
                  {/* Service Title + Unit Price */}
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[15px] font-bold text-[#0B0B0B] leading-snug">
                      {service.name}
                    </h2>

                    <div className="flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5 mt-1">
                      <span className="font-mono font-bold text-[15px] text-[#0B0B0B] tabular-nums">
                        {primary}
                      </span>
                      {suffix && (
                        <span className="text-[11px] font-mono text-black/50">
                          {suffix}
                        </span>
                      )}
                      {billingType === 'one-time' && (
                        <span className="text-[10.5px] font-mono font-bold text-[#FF3131]">
                          · One-time
                        </span>
                      )}
                    </div>

                    {isSelected && (
                      <div className="text-[11px] font-mono font-bold text-[#FF3131] tabular-nums mt-0.5">
                        {qty} × {formatAmount(unitPrice, currency)} ={' '}
                        {formatAmount(unitPrice * qty, currency)}
                      </div>
                    )}
                  </div>

                  {/* Compact Touch-Friendly Quantity Stepper */}
                  <div className="flex items-center gap-0.5 shrink-0 bg-white border border-black/[0.1] rounded-xl p-0.5">
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(service.id, -1)}
                      disabled={qty === 0}
                      aria-label={`Decrease quantity for ${service.name}`}
                      className="w-10 h-10 rounded-[10px] flex items-center justify-center text-[#0B0B0B] active:bg-neutral-100 disabled:opacity-25 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <Minus size={15} className="stroke-[2.5]" />
                    </button>

                    <span
                      aria-live="polite"
                      className={`w-7 text-center font-mono font-bold text-[14px] tabular-nums select-none ${
                        isSelected ? 'text-[#FF3131]' : 'text-[#0B0B0B]'
                      }`}
                    >
                      {qty}
                    </span>

                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(service.id, 1)}
                      aria-label={`Increase quantity for ${service.name}`}
                      className={`w-10 h-10 rounded-[10px] flex items-center justify-center text-white active:scale-95 transition-all cursor-pointer ${
                        isSelected ? 'bg-[#FF3131]' : 'bg-[#0B0B0B]'
                      }`}
                    >
                      <Plus size={15} className="stroke-[2.5]" />
                    </button>
                  </div>
                </div>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* 4. Backdrop when Package Drawer is Expanded (leaves BottomNav uncovered below) */}
      <AnimatePresence>
        {isDrawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => onSetDrawerOpen(false)}
            style={{ bottom: 'calc(66px + env(safe-area-inset-bottom, 0px))' }}
            className="fixed inset-x-0 top-0 z-[54] bg-black/45 backdrop-blur-[2px]"
          />
        )}
      </AnimatePresence>

      {/* 5. Fixed Bottom Package Drawer — Immediately ABOVE the existing BottomNav */}
      <AnimatePresence mode="wait">
        {!isDrawerOpen ? (
          /* COLLAPSED COMPACT FLOATING BAR */
          <motion.div
            key="collapsed-package-bar"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onPanEnd={handleCollapsedPanEnd}
            style={{ bottom: 'calc(66px + env(safe-area-inset-bottom, 0px))' }}
            className="fixed inset-x-0 z-[55] px-2.5 pb-1.5 touch-none pointer-events-none"
          >
            <button
              type="button"
              onClick={() => onSetDrawerOpen(true)}
              aria-expanded={false}
              aria-label="View your package"
              className="pointer-events-auto touch-none w-full min-h-[56px] px-4 py-2.5 rounded-2xl bg-[#0B0B0B] text-white shadow-[0_8px_24px_rgba(11,11,11,0.22)] border border-white/10 flex items-center justify-between gap-3 active:scale-[0.99] transition-transform cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                  <ChevronUp size={16} className="text-[#FF3131] stroke-[2.75]" />
                </span>
                <div className="text-left min-w-0">
                  <div className="font-display font-black text-[12px] tracking-wider uppercase leading-none text-white">
                    VIEW YOUR PACKAGE
                  </div>
                  <div className="text-[11px] font-mono text-white/65 tabular-nums mt-1 leading-none">
                    {serviceCountLabel}
                  </div>
                </div>
              </div>

              <div className="font-mono font-black text-[17px] tabular-nums text-white shrink-0">
                {formatAmount(totals.finalTotal, currency)}
              </div>
            </button>
          </motion.div>
        ) : (
          /* EXPANDED BOTTOM-SHEET PACKAGE PANEL */
          <motion.section
            key="expanded-package-sheet"
            initial={{ y: '100%', opacity: 0.92 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.92 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34, mass: 0.85 }}
            aria-label="Your selected package"
            style={{
              bottom: 'calc(66px + env(safe-area-inset-bottom, 0px))',
              maxHeight: 'calc(100dvh - 134px - env(safe-area-inset-bottom, 0px))',
            }}
            className="fixed inset-x-0 z-[55] bg-white text-[#0B0B0B] rounded-t-3xl border-t border-x border-black/10 shadow-[0_-14px_42px_rgba(11,11,11,0.22)] flex flex-col overflow-hidden"
          >
            {/* Swipe Handle & Sheet Header */}
            <motion.div
              onPanEnd={handleExpandedPanEnd}
              className="shrink-0 pt-2 pb-3 px-4 border-b border-black/[0.08] touch-none select-none bg-white"
            >
              <button
                type="button"
                onClick={() => onSetDrawerOpen(false)}
                aria-label="Collapse package drawer"
                className="w-full flex justify-center py-1 mb-1 cursor-pointer"
              >
                <span className="w-10 h-1 rounded-full bg-black/20" />
              </button>

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-display font-black text-[17px] uppercase tracking-tight text-[#0B0B0B] leading-none">
                    YOUR PACKAGE
                  </h2>
                  <p className="text-[11px] font-mono text-black/50 tabular-nums mt-1 leading-none">
                    {serviceCountLabel} · {totals.totalUnits}{' '}
                    {totals.totalUnits === 1 ? 'unit' : 'units'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedItems.length > 0 && (
                    <button
                      type="button"
                      onClick={onRequestReset}
                      className="h-9 px-2.5 rounded-lg text-[11px] font-semibold text-black/60 hover:text-[#FF3131] active:bg-neutral-100 flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <RotateCcw size={13} />
                      <span>Reset</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onSetDrawerOpen(false)}
                    aria-label="Collapse package"
                    className="w-10 h-10 rounded-full bg-neutral-100 active:bg-neutral-200 flex items-center justify-center text-[#0B0B0B] transition-colors cursor-pointer"
                  >
                    <ChevronDown size={18} className="stroke-[2.5]" />
                  </button>
                </div>
              </div>
            </motion.div>

            {/* Scrollable Selected Services Grouped by Category */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 space-y-5 min-h-[120px]">
              {selectedItems.length === 0 ? (
                <div className="py-10 flex flex-col items-center justify-center text-center">
                  <PackageOpen size={28} className="text-black/25 mb-2.5" />
                  <p className="text-sm font-bold text-[#0B0B0B] mb-1">
                    Your package is empty
                  </p>
                  <p className="text-xs text-black/55 max-w-[220px] leading-relaxed">
                    Tap + on any service to add it and view your live estimate here.
                  </p>
                </div>
              ) : (
                groupedSelectedItems.map((group) => (
                  <div key={group.title} className="space-y-2">
                    <div className="text-[10.5px] font-mono font-bold uppercase tracking-widest text-[#FF3131]">
                      {group.title}
                    </div>

                    <div className="divide-y divide-black/[0.07] rounded-2xl bg-[#F7F7F5] border border-black/[0.06] px-3.5">
                      {group.items.map((item) => (
                        <div key={item.id} className="py-3 space-y-2">
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="min-w-0">
                              <div className="text-[13.5px] font-bold text-[#0B0B0B] leading-snug">
                                {item.name}
                              </div>
                              <div className="text-[11px] font-mono text-black/55 tabular-nums mt-0.5">
                                {item.quantity} × {formatAmount(item.unitPrice, currency)}
                                {item.billingType === 'one-time' && (
                                  <span className="text-[#FF3131] font-bold">
                                    {' '}
                                    · One-time
                                  </span>
                                )}
                              </div>
                            </div>

                            <span className="font-mono font-bold text-[14px] text-[#0B0B0B] tabular-nums shrink-0">
                              {formatAmount(item.lineTotal, currency)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between">
                            <div className="inline-flex items-center gap-0.5 bg-white border border-black/[0.1] rounded-lg p-0.5">
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(item.id, -1)}
                                aria-label={`Decrease ${item.name}`}
                                className="w-8 h-8 rounded-md flex items-center justify-center text-[#0B0B0B] active:bg-neutral-100 cursor-pointer"
                              >
                                <Minus size={13} className="stroke-[2.5]" />
                              </button>
                              <span className="w-6 text-center font-mono text-xs font-bold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(item.id, 1)}
                                aria-label={`Increase ${item.name}`}
                                className="w-8 h-8 rounded-md bg-[#0B0B0B] text-white flex items-center justify-center active:bg-[#FF3131] cursor-pointer"
                              >
                                <Plus size={13} className="stroke-[2.5]" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => onRemoveService(item.id)}
                              aria-label={`Remove ${item.name}`}
                              className="h-8 px-2.5 rounded-lg text-[11px] font-bold text-[#FF3131] bg-[#FF3131]/[0.08] border border-[#FF3131]/30 hover:bg-[#FF3131] hover:text-white active:bg-[#FF3131] active:text-white flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Trash2 size={13} />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Pinned Totals & Capture Package CTA */}
            <div className="shrink-0 bg-[#0B0B0B] text-white px-4 pt-3.5 pb-4 space-y-3">
              <div className="space-y-1.5 text-[12.5px]">
                <div className="flex items-center justify-between text-white/75">
                  <span>Monthly Subtotal</span>
                  <span className="font-mono font-bold text-white tabular-nums">
                    {formatAmount(totals.monthlyTotal, currency)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span
                    className={
                      totals.oneTimeTotal > 0 ? 'text-[#FF3131] font-medium' : 'text-white/60'
                    }
                  >
                    One-time Charges
                  </span>
                  <span className="font-mono font-bold text-white tabular-nums">
                    {formatAmount(totals.oneTimeTotal, currency)}
                  </span>
                </div>

                <div className="pt-2 mt-1.5 border-t border-white/15 flex items-baseline justify-between gap-2">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/80">
                    ESTIMATED TOTAL
                  </span>
                  <span className="font-mono font-black text-[22px] text-white tabular-nums leading-none">
                    {formatAmount(totals.finalTotal, currency)}
                  </span>
                </div>

                {totals.hasVariablePricing && (
                  <p className="text-[10.5px] text-white/55 leading-snug">
                    Includes starting-rate or range-based services.
                  </p>
                )}
              </div>

              {captureError && (
                <div className="text-[11px] font-medium text-[#FF3131] flex items-center gap-1.5">
                  <AlertCircle size={13} className="shrink-0" />
                  <span>{captureError}</span>
                </div>
              )}

              <button
                type="button"
                disabled={selectedItems.length === 0 || isCapturing}
                onClick={onCapturePackage}
                className="w-full h-12 rounded-xl bg-[#FF3131] active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed text-white font-display font-black text-[12.5px] uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Camera size={15} className="stroke-[2.5]" />
                <span>{isCapturing ? 'GENERATING...' : 'CAPTURE PACKAGE'}</span>
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
