import { useMemo, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Palette,
  Video,
  Layers,
  Minus,
  Plus,
  Trash2,
  RotateCcw,
  Camera,
  Download,
  Share2,
  Pencil,
  X,
  Check,
  PackageOpen,
  AlertCircle,
} from 'lucide-react';
import {
  CategoryId,
  SERVICES_CATALOG,
  ServiceItem,
  formatAmount,
  getUnitPrice,
  getServiceBillingType,
  getServicePriceDisplay,
} from '../data/servicesData';
import { useCurrency } from '../context/CurrencyContext';
import {
  CapturePackagePayload,
  CapturedPackageItem,
  CapturePackageResult,
  ClientDetails,
  buildWhatsAppSummaryText,
  downloadPackageImage,
  generateMobilePackageQuotationImage,
  generatePackageQuotationImage,
} from '../utils/capturePackageImage';
import F2bMakeMobile from '../components/F2bMakeMobile';

interface MakeCategoryDef {
  id: CategoryId;
  label: string;
  shortDesc: string;
  icon: typeof Palette;
}

const MAKE_CATEGORIES: MakeCategoryDef[] = [
  {
    id: 'graphic-design',
    label: 'Graphic Design',
    shortDesc: 'Posts, carousels, campaign visuals & product creatives.',
    icon: Palette,
  },
  {
    id: 'reels-video',
    label: 'Video Editing',
    shortDesc: 'Short-form edits, AI reels & motion graphics.',
    icon: Video,
  },
  {
    id: 'creative-services',
    label: 'Additional Identity',
    shortDesc: 'Scripts, monthly planning & brand build-up.',
    icon: Layers,
  },
];

const CATEGORY_LABELS: Record<CategoryId, string> = {
  'graphic-design': 'Graphic Design',
  'reels-video': 'Video Editing',
  'creative-services': 'Additional Identity',
};

function createReferenceCode(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `F2B-${year}-${suffix}`;
}

export default function F2bMakePage() {
  const { currency, setCurrency } = useCurrency();

  // Start empty with no category selected on desktop so center invites selecting a category
  const [activeCategory, setActiveCategory] = useState<CategoryId | null>(null);
  // Dedicated mobile category state defaults to first category so services are immediately browsable
  const [mobileCategory, setMobileCategory] = useState<CategoryId>('graphic-design');
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Capture Package & temporary Client Details state (never persisted to storage/DB)
  const [isCapturing, setIsCapturing] = useState(false);
  const [captureResult, setCaptureResult] = useState<CapturePackageResult | null>(null);
  const [capturePayload, setCapturePayload] = useState<CapturePackagePayload | null>(null);
  const [captureVariant, setCaptureVariant] = useState<'desktop' | 'mobile'>('desktop');
  const [pendingCaptureVariant, setPendingCaptureVariant] = useState<'desktop' | 'mobile'>('desktop');
  const [showClientDetailsModal, setShowClientDetailsModal] = useState(false);
  const [clientDetails, setClientDetails] = useState<ClientDetails>({
    name: '',
    instagramUsername: '',
    email: '',
    whatsappNumber: '',
  });
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [downloadToast, setDownloadToast] = useState<string | null>(null);
  const [showManualSaveView, setShowManualSaveView] = useState(false);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (captureResult?.blob) {
      const url = URL.createObjectURL(captureResult.blob);
      setPreviewObjectUrl(url);
      return () => {
        URL.revokeObjectURL(url);
      };
    }
    setPreviewObjectUrl(null);
    return undefined;
  }, [captureResult]);

  useEffect(() => {
    if (!downloadToast) return undefined;
    const timer = window.setTimeout(() => {
      setDownloadToast(null);
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [downloadToast]);

  useEffect(() => {
    if (
      captureResult ||
      showResetConfirm ||
      isMobileDrawerOpen ||
      showClientDetailsModal ||
      showManualSaveView
    ) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [
    captureResult,
    showResetConfirm,
    isMobileDrawerOpen,
    showClientDetailsModal,
    showManualSaveView,
  ]);

  const activeCategoryInfo = useMemo(
    () => MAKE_CATEGORIES.find((c) => c.id === activeCategory) ?? null,
    [activeCategory]
  );

  const visibleServices = useMemo(() => {
    if (!activeCategory) return [];
    return SERVICES_CATALOG.filter((s) => s.categoryId === activeCategory);
  }, [activeCategory]);

  const mobileVisibleServices = useMemo(
    () => SERVICES_CATALOG.filter((s) => s.categoryId === mobileCategory),
    [mobileCategory]
  );

  const selectedItems = useMemo<CapturedPackageItem[]>(() => {
    const items: CapturedPackageItem[] = [];
    for (const service of SERVICES_CATALOG) {
      const qty = Math.max(0, Math.floor(quantities[service.id] ?? 0));
      if (qty <= 0) continue;
      const unitPrice = getUnitPrice(service, currency);
      items.push({
        id: service.id,
        name: service.name,
        categoryTitle: CATEGORY_LABELS[service.categoryId],
        billingType: getServiceBillingType(service),
        quantity: qty,
        unitPrice,
        lineTotal: unitPrice * qty,
        isRange: service.isRange,
        isVariable: service.isVariable,
        suffix: currency === 'USD' ? service.suffixUsd : service.suffixInr,
      });
    }
    return items;
  }, [quantities, currency]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryId, number> = {
      'graphic-design': 0,
      'reels-video': 0,
      'creative-services': 0,
    };
    for (const service of SERVICES_CATALOG) {
      const qty = Math.max(0, Math.floor(quantities[service.id] ?? 0));
      if (qty > 0) {
        counts[service.categoryId] += qty;
      }
    }
    return counts;
  }, [quantities]);

  const totals = useMemo(() => {
    let monthlyTotal = 0;
    let oneTimeTotal = 0;
    let hasVariablePricing = false;
    let totalUnits = 0;

    for (const item of selectedItems) {
      totalUnits += item.quantity;
      if (item.billingType === 'one-time') {
        oneTimeTotal += item.lineTotal;
      } else {
        monthlyTotal += item.lineTotal;
      }
      if (item.isVariable || item.isRange) {
        hasVariablePricing = true;
      }
    }

    return {
      monthlyTotal,
      oneTimeTotal,
      finalTotal: monthlyTotal + oneTimeTotal,
      hasVariablePricing,
      totalUnits,
    };
  }, [selectedItems]);

  const monthlyItems = useMemo(
    () => selectedItems.filter((i) => i.billingType === 'monthly'),
    [selectedItems]
  );

  const oneTimeItems = useMemo(
    () => selectedItems.filter((i) => i.billingType === 'one-time'),
    [selectedItems]
  );

  const updateQuantity = (serviceId: string, delta: number) => {
    setQuantities((prev) => {
      const current = prev[serviceId] ?? 0;
      const next = Math.max(0, current + delta);
      if (next === 0) {
        const updated = { ...prev };
        delete updated[serviceId];
        return updated;
      }
      return { ...prev, [serviceId]: next };
    });
  };

  const removeService = (serviceId: string) => {
    setQuantities((prev) => {
      const updated = { ...prev };
      delete updated[serviceId];
      return updated;
    });
  };

  const handleConfirmReset = () => {
    setQuantities({});
    setClientDetails({
      name: '',
      instagramUsername: '',
      email: '',
      whatsappNumber: '',
    });
    setShowResetConfirm(false);
    setShowClientDetailsModal(false);
    setShowManualSaveView(false);
    setIsMobileDrawerOpen(false);
    setCaptureResult(null);
    setCapturePayload(null);
    setCaptureError(null);
    setShareFeedback(null);
    setDownloadToast(null);
  };

  const openClientDetailsModal = (variant: 'desktop' | 'mobile' = 'desktop') => {
    if (selectedItems.length === 0 || isCapturing) return;
    setCaptureError(null);
    setShareFeedback(null);
    setPendingCaptureVariant(variant);
    setShowClientDetailsModal(true);
  };

  const handleGeneratePackage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (selectedItems.length === 0 || isCapturing) return;

    const variant = pendingCaptureVariant;
    setIsCapturing(true);
    setCaptureError(null);
    setShareFeedback(null);

    const payload: CapturePackagePayload = {
      items: selectedItems,
      currency,
      monthlyTotal: totals.monthlyTotal,
      oneTimeTotal: totals.oneTimeTotal,
      finalTotal: totals.finalTotal,
      hasVariablePricing: totals.hasVariablePricing,
      referenceCode: createReferenceCode(),
      generatedDate: new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      clientDetails: {
        name: clientDetails.name?.trim() || '',
        instagramUsername: clientDetails.instagramUsername?.trim() || '',
        email: clientDetails.email?.trim() || '',
        whatsappNumber: clientDetails.whatsappNumber?.trim() || '',
      },
    };

    try {
      const result =
        variant === 'mobile'
          ? await generateMobilePackageQuotationImage(payload)
          : await generatePackageQuotationImage(payload);
      setCaptureVariant(variant);
      setCapturePayload(payload);
      setCaptureResult(result);
      setShowClientDetailsModal(false);
    } catch {
      setCaptureError('Could not generate quotation image. Please try again.');
    } finally {
      setIsCapturing(false);
    }
  };

  const handleDownloadImage = async () => {
    if (!captureResult) return;
    setShareFeedback(null);
    const outcome = await downloadPackageImage(captureResult);

    if (outcome.status === 'downloaded' || outcome.status === 'shared') {
      setDownloadToast('Your package image has been downloaded successfully!');
      return;
    }

    if (outcome.status === 'cancelled') {
      return;
    }

    // Fallback when direct download isn't supported in the current browser
    setShareFeedback(outcome.message);
    setShowManualSaveView(true);
  };

  const handleShareWhatsApp = async () => {
    if (!captureResult || !capturePayload) return;
    const summaryText = buildWhatsAppSummaryText(capturePayload);
    const file =
      typeof File === 'function'
        ? new File([captureResult.blob], captureResult.filename, {
            type: 'image/png',
          })
        : null;

    // Prefer native Web Share API with image file when supported
    if (
      file &&
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share({
          title: `Frame2Byte Package — ${capturePayload.referenceCode}`,
          text: summaryText,
          files: [file],
        });
        setShareFeedback('Shared successfully.');
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }

    // Fallback: Download image using mobile-safe Blob URL + open WhatsApp text summary
    const dlOutcome = await downloadPackageImage(captureResult);
    if (dlOutcome.status === 'downloaded' || dlOutcome.status === 'shared') {
      setDownloadToast('Your package image has been downloaded successfully!');
      setShareFeedback(
        'Direct image sharing is not supported in this browser — attach the downloaded PNG in WhatsApp.'
      );
    } else if (dlOutcome.status === 'fallback') {
      setShareFeedback(dlOutcome.message);
    }

    const waUrl = `https://wa.me/?text=${encodeURIComponent(summaryText)}`;
    const anchor = document.createElement('a');
    anchor.href = waUrl;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const renderPriceLine = (service: ServiceItem) => {
    const { primary, suffix } = getServicePriceDisplay(service, currency);
    return (
      <div className="flex items-baseline gap-1.5 flex-wrap">
        <span className="font-mono font-bold text-base lg:text-lg text-[#0B0B0B] tabular-nums">
          {primary}
        </span>
        {suffix && (
          <span className="text-[11px] font-mono font-medium text-black/50">
            {suffix}
          </span>
        )}
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="pt-14 sm:pt-16 md:pt-20 pb-0 md:pb-8 min-h-screen bg-white text-[#0B0B0B]"
    >
      {/* Dedicated Mobile Experience (< 768px) — Shares state, catalog, pricing & capture logic */}
      <F2bMakeMobile
        categories={MAKE_CATEGORIES}
        activeCategory={mobileCategory}
        onSelectCategory={setMobileCategory}
        visibleServices={mobileVisibleServices}
        quantities={quantities}
        categoryCounts={categoryCounts}
        selectedItems={selectedItems}
        totals={totals}
        currency={currency}
        onCurrencyChange={setCurrency}
        onUpdateQuantity={updateQuantity}
        onRemoveService={removeService}
        onRequestReset={() => setShowResetConfirm(true)}
        onCapturePackage={() => openClientDetailsModal('mobile')}
        isCapturing={isCapturing}
        captureError={captureError}
        isDrawerOpen={isMobileDrawerOpen}
        onSetDrawerOpen={setIsMobileDrawerOpen}
      />

      {/* Desktop & Tablet (768px+) Three-Panel Package Builder Dashboard */}
      <div className="hidden md:block max-w-[1440px] mx-auto px-4 lg:px-6 xl:px-8 pt-2">
        <div className="flex items-start gap-4 lg:gap-5 xl:gap-6 min-h-[calc(100vh-6.75rem)]">
          {/* ================= A. LEFT PANEL — FIXED CATEGORY NAVIGATION ================= */}
          <aside className="sticky top-[4.75rem] w-[185px] lg:w-[224px] xl:w-[244px] shrink-0 bg-[#0B0B0B] text-white rounded-2xl p-3.5 lg:p-4 flex flex-col justify-between min-h-[calc(100vh-7rem)] shadow-[0_8px_30px_rgba(11,11,11,0.08)]">
            <div>
              {/* Brand lockup inside rail */}
              <div className="px-2 pt-1 pb-4 mb-3 border-b border-white/10">
                <div className="flex items-center gap-1.5 font-display font-black text-base lg:text-lg tracking-tight uppercase">
                  <span className="bg-[#FF3131] text-white px-1.5 py-0.5 rounded text-[10px] font-black leading-none">
                    F2B
                  </span>
                  <span>
                    F2B<span className="text-[#FF3131]">.</span>MAKE
                  </span>
                </div>
                <p className="text-[10.5px] font-medium text-white/50 mt-1.5 leading-snug">
                  Live package builder
                </p>
              </div>

              {/* Category selector label */}
              <div className="px-2 mb-2 text-[10px] font-mono font-bold uppercase tracking-widest text-white/40">
                Categories
              </div>

              {/* Three vertical categories */}
              <nav aria-label="Service categories" className="space-y-1.5">
                {MAKE_CATEGORIES.map((category) => {
                  const Icon = category.icon;
                  const isActive = activeCategory === category.id;
                  const count = categoryCounts[category.id];
                  return (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => setActiveCategory(category.id)}
                      className={`w-full text-left px-2.5 lg:px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 transition-all duration-150 cursor-pointer ${
                        isActive
                          ? 'bg-[#FF3131] text-white shadow-sm'
                          : 'text-white/75 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2 lg:gap-2.5 min-w-0">
                        <Icon
                          size={15}
                          className={`shrink-0 ${
                            isActive ? 'text-white' : 'text-white/60'
                          }`}
                        />
                        <span className="text-xs lg:text-[13px] font-semibold leading-tight truncate">
                          {category.label}
                        </span>
                      </span>

                      {count > 0 && (
                        <span
                          className={`min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-mono font-bold flex items-center justify-center shrink-0 tabular-nums ${
                            isActive
                              ? 'bg-[#0B0B0B] text-white'
                              : 'bg-[#FF3131] text-white'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Bottom Utility Controls */}
            <div className="pt-4 mt-4 border-t border-white/10 space-y-3">
              {/* Compact Currency Switch */}
              <div className="flex items-center bg-white/10 p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() => setCurrency('INR')}
                  className={`flex-1 py-1.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    currency === 'INR'
                      ? 'bg-white text-[#0B0B0B]'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  INR (₹)
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency('USD')}
                  className={`flex-1 py-1.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    currency === 'USD'
                      ? 'bg-white text-[#0B0B0B]'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  USD ($)
                </button>
              </div>

              {/* Reset Option */}
              <button
                type="button"
                disabled={selectedItems.length === 0}
                onClick={() => setShowResetConfirm(true)}
                className="w-full py-2 px-2.5 rounded-lg text-[11px] font-semibold text-white/65 hover:text-white hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>Reset Package</span>
              </button>
            </div>
          </aside>

          {/* ================= B. CENTRE PANEL — SERVICE SELECTION ================= */}
          <section className="flex-1 min-w-0 py-1">
            <AnimatePresence mode="wait">
              {!activeCategoryInfo ? (
                <motion.div
                  key="empty-category"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="min-h-[calc(100vh-8rem)] flex flex-col items-center justify-center text-center px-6 py-12 bg-neutral-50/80 border border-black/[0.07] rounded-2xl"
                >
                  <div className="w-12 h-12 rounded-2xl bg-[#FF3131]/10 text-[#FF3131] flex items-center justify-center mb-4">
                    <Layers size={22} />
                  </div>
                  <h1 className="text-xl lg:text-2xl font-display font-black uppercase tracking-tight text-[#0B0B0B] mb-2">
                    Build a Custom Package
                  </h1>
                  <p className="text-xs lg:text-sm font-medium text-black/60 max-w-sm leading-relaxed mb-7">
                    Select a service category on the left to add deliverables, adjust quantities, and preview live pricing.
                  </p>

                  {/* Minimal quick-select shortcuts */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 w-full max-w-lg">
                    {MAKE_CATEGORIES.map((category) => {
                      const Icon = category.icon;
                      return (
                        <button
                          key={category.id}
                          type="button"
                          onClick={() => setActiveCategory(category.id)}
                          className="p-3.5 rounded-xl bg-white border border-black/10 hover:border-[#FF3131] text-left transition-colors cursor-pointer group"
                        >
                          <Icon
                            size={16}
                            className="text-[#FF3131] mb-2"
                          />
                          <div className="text-xs font-bold text-[#0B0B0B] group-hover:text-[#FF3131] transition-colors">
                            {category.label}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key={activeCategoryInfo.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-4"
                >
                  {/* Clean Center Workspace Header */}
                  <div className="pb-4 border-b border-black/[0.08] flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <div className="text-[10.5px] font-mono font-bold uppercase tracking-widest text-[#FF3131] mb-1">
                        {visibleServices.length} Services Available
                      </div>
                      <h1 className="text-xl lg:text-[26px] font-display font-black uppercase tracking-tight text-[#0B0B0B] leading-none">
                        {activeCategoryInfo.label}
                      </h1>
                      <p className="text-xs lg:text-[13px] font-medium text-black/55 mt-1.5">
                        {activeCategoryInfo.shortDesc}
                      </p>
                    </div>
                  </div>

                  {/* Minimal Service Selection Rows */}
                  <div className="space-y-2.5">
                    {visibleServices.map((service) => {
                      const qty = quantities[service.id] ?? 0;
                      const isSelected = qty > 0;
                      const billingType = getServiceBillingType(service);
                      const unitPrice = getUnitPrice(service, currency);

                      return (
                        <div
                          key={service.id}
                          className={`rounded-xl px-4 py-3.5 lg:px-5 lg:py-4 border transition-all duration-150 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                            isSelected
                              ? 'bg-white border-[#FF3131] shadow-[0_2px_12px_rgba(255,49,49,0.08)]'
                              : 'bg-neutral-50/90 border-black/[0.07] hover:border-black/20 hover:bg-white'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap mb-0.5">
                              <h2 className="text-sm lg:text-[15px] font-bold text-[#0B0B0B] leading-snug">
                                {service.name}
                              </h2>
                              <span
                                className={`text-[10px] font-mono font-bold uppercase tracking-wider ${
                                  billingType === 'one-time'
                                    ? 'text-[#FF3131]'
                                    : 'text-black/45'
                                }`}
                              >
                                {billingType === 'one-time' ? 'One-time' : 'Monthly'}
                              </span>
                            </div>

                            <p className="text-[11.5px] lg:text-xs font-medium text-black/55 line-clamp-1 mb-1.5">
                              {service.shortDesc}
                            </p>

                            <div className="flex items-center gap-3 flex-wrap">
                              {renderPriceLine(service)}
                              {isSelected && (
                                <span className="text-[11px] font-mono font-bold text-[#FF3131] tabular-nums">
                                  = {formatAmount(unitPrice * qty, currency)}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Independent Quantity Selector */}
                          <div className="flex items-center gap-1.5 shrink-0 self-start lg:self-center bg-white border border-black/15 rounded-xl p-1">
                            <button
                              type="button"
                              onClick={() => updateQuantity(service.id, -1)}
                              disabled={qty === 0}
                              aria-label={`Decrease quantity for ${service.name}`}
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#0B0B0B] hover:bg-neutral-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            >
                              <Minus size={14} className="stroke-[2.5]" />
                            </button>

                            <span
                              aria-live="polite"
                              className={`w-8 text-center font-mono font-bold text-sm tabular-nums select-none ${
                                isSelected ? 'text-[#FF3131]' : 'text-[#0B0B0B]'
                              }`}
                            >
                              {qty}
                            </span>

                            <button
                              type="button"
                              onClick={() => updateQuantity(service.id, 1)}
                              aria-label={`Increase quantity for ${service.name}`}
                              className="w-8 h-8 rounded-lg bg-[#0B0B0B] hover:bg-[#FF3131] text-white flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Plus size={14} className="stroke-[2.5]" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* ================= C. RIGHT PANEL — FIXED PACKAGE SUMMARY ================= */}
          <aside className="sticky top-[4.75rem] w-[250px] lg:w-[295px] xl:w-[332px] shrink-0 flex flex-col max-h-[calc(100vh-6rem)] bg-white border border-black/10 rounded-2xl overflow-hidden shadow-[0_6px_28px_rgba(11,11,11,0.06)]">
            {/* Summary Header */}
            <div className="px-4 lg:px-5 py-3.5 border-b border-black/[0.08] flex items-center justify-between gap-2 shrink-0">
              <div>
                <h2 className="text-sm lg:text-[15px] font-display font-black uppercase tracking-tight text-[#0B0B0B]">
                  YOUR PACKAGE
                </h2>
                <p className="text-[10.5px] font-mono font-medium text-black/50 tabular-nums">
                  {totals.totalUnits === 0
                    ? '0 items selected'
                    : `${selectedItems.length} ${
                        selectedItems.length === 1 ? 'service' : 'services'
                      } · ${totals.totalUnits} ${
                        totals.totalUnits === 1 ? 'unit' : 'units'
                      }`}
                </p>
              </div>

              {selectedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowResetConfirm(true)}
                  className="text-[10.5px] font-semibold text-black/50 hover:text-[#FF3131] transition-colors cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            {/* Selected Services List */}
            <div className="flex-1 overflow-y-auto px-4 lg:px-5 py-3 space-y-2.5 min-h-[160px]">
              {selectedItems.length === 0 ? (
                <div className="h-full min-h-[150px] flex flex-col items-center justify-center text-center py-8">
                  <PackageOpen size={24} className="text-black/25 mb-2.5" />
                  <p className="text-xs font-semibold text-black/60 mb-0.5">
                    No services selected
                  </p>
                  <p className="text-[11px] text-black/45 max-w-[180px] leading-snug">
                    Add items from any category to see your live estimate.
                  </p>
                </div>
              ) : (
                <>
                  {/* Monthly Recurring Items */}
                  {monthlyItems.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[9.5px] font-mono font-bold uppercase tracking-widest text-black/45">
                        Monthly Recurring
                      </div>
                      <AnimatePresence initial={false}>
                        {monthlyItems.map((item) => (
                          <motion.div
                            key={item.id}
                            layout
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.16 }}
                            className="p-2.5 rounded-xl bg-neutral-50 border border-black/[0.06]"
                          >
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#0B0B0B] leading-tight truncate">
                                  {item.name}
                                </div>
                                <div className="text-[10px] font-mono text-black/45 tabular-nums mt-0.5">
                                  {item.quantity} × {formatAmount(item.unitPrice, currency)}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeService(item.id)}
                                aria-label={`Remove ${item.name}`}
                                className="text-[#FF3131] hover:text-[#D92323] p-0.5 transition-colors cursor-pointer shrink-0"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                            <div className="flex items-center justify-between pt-1.5 border-t border-black/[0.06]">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => updateQuantity(item.id, -1)}
                                  aria-label={`Decrease ${item.name}`}
                                  className="w-5 h-5 rounded bg-white border border-black/15 flex items-center justify-center hover:border-[#0B0B0B] cursor-pointer"
                                >
                                  <Minus size={10} />
                                </button>
                                <span className="w-5 text-center font-mono text-[11px] font-bold tabular-nums">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateQuantity(item.id, 1)}
                                  aria-label={`Increase ${item.name}`}
                                  className="w-5 h-5 rounded bg-[#0B0B0B] text-white flex items-center justify-center hover:bg-[#FF3131] cursor-pointer"
                                >
                                  <Plus size={10} />
                                </button>
                              </div>
                              <span className="font-mono font-bold text-xs text-[#0B0B0B] tabular-nums">
                                {formatAmount(item.lineTotal, currency)}
                              </span>
                            </div>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  )}

                  {/* One-Time Charges Items (Explicitly Separated) */}
                  {oneTimeItems.length > 0 && (
                    <div className="space-y-2 pt-1.5">
                      <div className="text-[9.5px] font-mono font-bold uppercase tracking-widest text-[#FF3131]">
                        One-Time Services
                      </div>
                      <AnimatePresence initial={false}>
                        {oneTimeItems.map((item) => (
                          <motion.div
                            key={item.id}
                            layout
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.16 }}
                            className="p-2.5 rounded-xl bg-[#FF3131]/[0.05] border border-[#FF3131]/25"
                          >
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#0B0B0B] leading-tight truncate">
                                  {item.name}
                                </div>
                                <div className="text-[10px] font-mono text-black/50 tabular-nums mt-0.5">
                                  {item.quantity} × {formatAmount(item.unitPrice, currency)} · One-time
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeService(item.id)}
                                aria-label={`Remove ${item.name}`}
                                className="text-[#FF3131] hover:text-[#D92323] p-0.5 transition-colors cursor-pointer shrink-0"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                            <div className="flex items-center justify-between pt-1.5 border-t border-[#FF3131]/15">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => updateQuantity(item.id, -1)}
                                  aria-label={`Decrease ${item.name}`}
                                  className="w-5 h-5 rounded bg-white border border-black/15 flex items-center justify-center hover:border-[#0B0B0B] cursor-pointer"
                                >
                                  <Minus size={10} />
                                </button>
                                <span className="w-5 text-center font-mono text-[11px] font-bold tabular-nums">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateQuantity(item.id, 1)}
                                  aria-label={`Increase ${item.name}`}
                                  className="w-5 h-5 rounded bg-[#0B0B0B] text-white flex items-center justify-center hover:bg-[#FF3131] cursor-pointer"
                                >
                                  <Plus size={10} />
                                </button>
                              </div>
                              <span className="font-mono font-bold text-xs text-[#0B0B0B] tabular-nums">
                                {formatAmount(item.lineTotal, currency)}
                              </span>
                            </div>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Bottom Obsidian Totals & Capture Package Action */}
            <div className="bg-[#0B0B0B] text-white p-4 lg:p-5 shrink-0 space-y-3">
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-white/75">
                  <span>Monthly Subtotal</span>
                  <span className="font-mono font-bold text-white tabular-nums">
                    {formatAmount(totals.monthlyTotal, currency)}
                    <span className="text-[10px] text-white/50 font-normal">/mo</span>
                  </span>
                </div>

                {totals.oneTimeTotal > 0 && (
                  <div className="flex items-center justify-between text-[#FF3131]">
                    <span>One-Time Charges</span>
                    <span className="font-mono font-bold text-white tabular-nums">
                      {formatAmount(totals.oneTimeTotal, currency)}
                    </span>
                  </div>
                )}

                <div className="pt-2 mt-2 border-t border-white/15 flex items-baseline justify-between gap-2">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-white/75">
                    Estimated Total
                  </span>
                  <span className="font-mono font-black text-xl lg:text-2xl text-white tabular-nums leading-none">
                    {formatAmount(totals.finalTotal, currency)}
                  </span>
                </div>

                {totals.hasVariablePricing && (
                  <p className="text-[10px] text-white/50 leading-snug pt-0.5">
                    Includes starting-rate or range-based services.
                  </p>
                )}
              </div>

              {captureError && (
                <div className="text-[10.5px] font-medium text-[#FF3131] flex items-center gap-1.5">
                  <AlertCircle size={13} className="shrink-0" />
                  <span>{captureError}</span>
                </div>
              )}

              <button
                type="button"
                disabled={selectedItems.length === 0 || isCapturing}
                onClick={() => openClientDetailsModal('desktop')}
                className="w-full py-3 px-4 rounded-xl bg-[#FF3131] hover:bg-white hover:text-[#0B0B0B] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-[#FF3131] disabled:hover:text-white text-white font-display font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Camera size={14} className="stroke-[2.5]" />
                <span>{isCapturing ? 'GENERATING...' : 'CAPTURE PACKAGE'}</span>
              </button>
            </div>
          </aside>
        </div>
      </div>

      {/* ================= RESET CONFIRMATION MODAL (In-App, No window.confirm) ================= */}
      <AnimatePresence>
        {showResetConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowResetConfirm(false)}
            className="fixed inset-0 z-[110] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white text-[#0B0B0B] rounded-2xl border border-black/15 p-6 shadow-2xl"
            >
              <h3 className="text-lg font-display font-black uppercase tracking-tight mb-1.5">
                Reset Package?
              </h3>
              <p className="text-xs font-medium text-black/65 leading-relaxed mb-5">
                This will clear all selected services and quantities from your current F2B.Make session. Other parts of the website won&apos;t be affected.
              </p>
              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowResetConfirm(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-black/70 hover:bg-neutral-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="px-4 py-2 rounded-lg bg-[#FF3131] hover:bg-[#0B0B0B] text-white text-xs font-display font-black uppercase tracking-wider transition-colors cursor-pointer"
                >
                  Clear All
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================= CLIENT DETAILS MODAL (All Fields Optional, Temporary State) ================= */}
      <AnimatePresence>
        {showClientDetailsModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!isCapturing) setShowClientDetailsModal(false);
            }}
            className="fixed inset-0 z-[114] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleGeneratePackage}
              className="w-full max-w-md bg-white text-[#0B0B0B] rounded-2xl border border-black/15 shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-4 bg-[#0B0B0B] text-white flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-display font-black uppercase tracking-tight">
                    CLIENT DETAILS
                  </h3>
                  <p className="text-[11px] font-medium text-white/60 mt-0.5">
                    Optional — empty fields are omitted from your package image.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!isCapturing) setShowClientDetailsModal(false);
                  }}
                  aria-label="Close client details"
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-[#FF3131] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="p-5 space-y-3.5">
                <div>
                  <label
                    htmlFor="f2b-client-name"
                    className="block text-[10.5px] font-mono font-bold uppercase tracking-wider text-black/65 mb-1.5"
                  >
                    Name
                  </label>
                  <input
                    id="f2b-client-name"
                    type="text"
                    value={clientDetails.name ?? ''}
                    onChange={(e) =>
                      setClientDetails((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="e.g. Aarav Mehta"
                    autoComplete="name"
                    className="w-full h-11 px-3.5 rounded-xl bg-neutral-50 border border-black/15 text-sm font-medium text-[#0B0B0B] placeholder:text-black/35 focus:outline-none focus:bg-white focus:border-[#FF3131] transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="f2b-client-instagram"
                    className="block text-[10.5px] font-mono font-bold uppercase tracking-wider text-black/65 mb-1.5"
                  >
                    Instagram Username
                  </label>
                  <input
                    id="f2b-client-instagram"
                    type="text"
                    value={clientDetails.instagramUsername ?? ''}
                    onChange={(e) =>
                      setClientDetails((prev) => ({
                        ...prev,
                        instagramUsername: e.target.value,
                      }))
                    }
                    placeholder="e.g. @yourbrand"
                    autoComplete="off"
                    className="w-full h-11 px-3.5 rounded-xl bg-neutral-50 border border-black/15 text-sm font-medium text-[#0B0B0B] placeholder:text-black/35 focus:outline-none focus:bg-white focus:border-[#FF3131] transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="f2b-client-email"
                    className="block text-[10.5px] font-mono font-bold uppercase tracking-wider text-black/65 mb-1.5"
                  >
                    Email Address
                  </label>
                  <input
                    id="f2b-client-email"
                    type="email"
                    value={clientDetails.email ?? ''}
                    onChange={(e) =>
                      setClientDetails((prev) => ({ ...prev, email: e.target.value }))
                    }
                    placeholder="e.g. hello@yourbrand.com"
                    autoComplete="email"
                    className="w-full h-11 px-3.5 rounded-xl bg-neutral-50 border border-black/15 text-sm font-medium text-[#0B0B0B] placeholder:text-black/35 focus:outline-none focus:bg-white focus:border-[#FF3131] transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="f2b-client-whatsapp"
                    className="block text-[10.5px] font-mono font-bold uppercase tracking-wider text-black/65 mb-1.5"
                  >
                    WhatsApp Number
                  </label>
                  <input
                    id="f2b-client-whatsapp"
                    type="tel"
                    value={clientDetails.whatsappNumber ?? ''}
                    onChange={(e) =>
                      setClientDetails((prev) => ({
                        ...prev,
                        whatsappNumber: e.target.value,
                      }))
                    }
                    placeholder="e.g. +91 98765 43210"
                    autoComplete="tel"
                    className="w-full h-11 px-3.5 rounded-xl bg-neutral-50 border border-black/15 text-sm font-medium text-[#0B0B0B] placeholder:text-black/35 focus:outline-none focus:bg-white focus:border-[#FF3131] transition-colors"
                  />
                </div>

                {captureError && (
                  <div className="p-2.5 rounded-xl bg-[#FF3131]/10 border border-[#FF3131]/30 text-[11px] font-semibold text-[#0B0B0B] flex items-center gap-2">
                    <AlertCircle size={14} className="text-[#FF3131] shrink-0" />
                    <span>{captureError}</span>
                  </div>
                )}

                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    disabled={isCapturing}
                    onClick={() => setShowClientDetailsModal(false)}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-black/70 hover:bg-neutral-100 disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCapturing}
                    className="px-5 py-2.5 rounded-xl bg-[#FF3131] hover:bg-[#0B0B0B] disabled:opacity-50 text-white font-display font-black text-xs uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Camera size={14} className="stroke-[2.5]" />
                    <span>{isCapturing ? 'Generating...' : 'Generate Package'}</span>
                  </button>
                </div>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================= CAPTURE PACKAGE PREVIEW MODAL ================= */}
      <AnimatePresence>
        {captureResult && capturePayload && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setShowManualSaveView(false);
              setCaptureResult(null);
            }}
            className="fixed inset-0 z-[115] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl overflow-hidden shadow-2xl flex flex-col border border-black/15"
            >
              {/* Modal Header */}
              <div className="px-5 py-3.5 bg-[#0B0B0B] text-white flex items-center justify-between shrink-0 gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-display font-black uppercase tracking-tight">
                    Package Quotation Ready
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] font-mono text-white/55">
                    <span>
                      {capturePayload.referenceCode} · {capturePayload.generatedDate}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingCaptureVariant(captureVariant);
                        setShowManualSaveView(false);
                        setCaptureResult(null);
                        setShowClientDetailsModal(true);
                      }}
                      className="text-[#FF3131] hover:underline font-bold cursor-pointer"
                    >
                      Edit details
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowManualSaveView(false);
                    setCaptureResult(null);
                  }}
                  aria-label="Close preview"
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-[#FF3131] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X size={15} />
                </button>
              </div>

              {/* Generated Quotation Image Preview */}
              <div className="flex-1 overflow-y-auto bg-neutral-100 p-4 sm:p-6 flex items-start justify-center">
                <img
                  src={previewObjectUrl || captureResult.dataUrl}
                  alt={`Frame2Byte package quotation ${capturePayload.referenceCode}`}
                  className={`w-full h-auto rounded-xl shadow-lg border border-black/10 ${
                    captureVariant === 'mobile' ? 'max-w-[320px] sm:max-w-[360px]' : 'max-w-[540px]'
                  }`}
                />
              </div>

              {/* Action Bar */}
              <div className="p-4 sm:p-5 bg-white border-t border-black/10 shrink-0 space-y-3">
                {shareFeedback && (
                  <div className="px-3 py-2 rounded-lg bg-neutral-100 text-[11px] font-medium text-[#0B0B0B] flex items-start gap-2">
                    <Check size={14} className="text-[#FF3131] shrink-0 mt-0.5" />
                    <span>{shareFeedback}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-2.5">
                  <button
                    type="button"
                    onClick={handleDownloadImage}
                    className="py-3 sm:py-2.5 px-3 rounded-xl bg-[#0B0B0B] hover:bg-[#FF3131] text-white font-display font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Download size={14} />
                    <span>Download Image</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleShareWhatsApp}
                    className="py-3 sm:py-2.5 px-3 rounded-xl bg-[#FF3131] hover:bg-[#0B0B0B] text-white font-display font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Share2 size={14} />
                    <span>Share on WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowManualSaveView(false);
                      setCaptureResult(null);
                    }}
                    className="py-3 sm:py-2.5 px-3 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-[#0B0B0B] font-display font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Pencil size={13} />
                    <span>Edit Package</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================= MANUAL SAVE FALLBACK VIEW (When Direct Download Is Unsupported) ================= */}
      <AnimatePresence>
        {showManualSaveView && captureResult && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowManualSaveView(false)}
            className="fixed inset-0 z-[130] bg-black/92 backdrop-blur-sm flex flex-col p-4"
          >
            <div className="flex items-center justify-between gap-3 pb-3 text-white shrink-0">
              <p className="text-xs font-semibold text-white/85">
                Press and hold the image below to save it to your device.
              </p>
              <button
                type="button"
                onClick={() => setShowManualSaveView(false)}
                aria-label="Close save view"
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-[#FF3131] text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex-1 overflow-y-auto flex items-start justify-center"
            >
              <img
                src={previewObjectUrl || captureResult.dataUrl}
                alt="Press and hold to save Frame2Byte package image"
                className="max-w-full h-auto rounded-xl shadow-2xl"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================= DOWNLOAD CONFIRMATION TOAST ================= */}
      <AnimatePresence>
        {downloadToast && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[140] w-[calc(100%-2rem)] max-w-md px-4 py-3 rounded-xl bg-[#0B0B0B] text-white border border-[#FF3131]/60 shadow-[0_12px_32px_rgba(0,0,0,0.35)] flex items-center gap-2.5"
          >
            <span className="w-6 h-6 rounded-full bg-[#FF3131] text-white flex items-center justify-center shrink-0">
              <Check size={13} className="stroke-[3]" />
            </span>
            <span className="text-xs font-semibold leading-snug">
              {downloadToast}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
