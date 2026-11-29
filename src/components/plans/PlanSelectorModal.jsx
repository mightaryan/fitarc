import React, { useState, useMemo } from 'react';
import {
  X,
  Flame,
  Zap,
  Shield,
  Activity,
  Sparkles,
  CheckCircle2,
  Target,
  Award,
  Home,
  Dumbbell,
  Sun,
  MapPin,
  CreditCard,
  Smartphone,
  Lock,
  Tag,
  Crown,
  AlertTriangle,
  ExternalLink,
  QrCode,
} from 'lucide-react';
import { TARGET_AREAS, WORKOUT_LOCATIONS } from '../../data/transformationPlans';
import { useApp } from '../../context/AppContext';

export function PlanSelectorModal({ isOpen, onClose }) {
  const {
    user,
    managedPlans,
    siteSettings,
    hasPaidPlan,
    upgradeModalReason,
    setUpgradeModalReason,
    publicIntegrations,
    createPaymentOrderApi,
    verifyPaymentApi,
    openAuthModal,
  } = useApp();

  const [selectedArea, setSelectedArea] = useState(user.activePlan?.targetArea || 'belly_fat');
  const [selectedLocation, setSelectedLocation] = useState(user.activePlan?.workoutLocation || 'home');
  const [step, setStep] = useState('configure'); // 'configure' | 'checkout'
  const [paymentMethod, setPaymentMethod] = useState('razorpay');
  const [promoInput, setPromoInput] = useState('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [upiOrder, setUpiOrder] = useState(null);
  const [utrInput, setUtrInput] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [checkoutSuccess, setCheckoutSuccess] = useState(null);

  const activeCatalogPlans = useMemo(
    () => (managedPlans || []).filter((p) => p.active !== false),
    [managedPlans]
  );

  const currentPlan = useMemo(() => {
    return (
      activeCatalogPlans.find((p) => p.targetArea === selectedArea && p.durationDays === 30) ||
      activeCatalogPlans.find((p) => p.targetArea === selectedArea) ||
      activeCatalogPlans[0]
    );
  }, [activeCatalogPlans, selectedArea]);

  const enabledGateways = useMemo(() => {
    const pay = publicIntegrations?.payments || {};
    const list = [];
    if (pay.razorpay?.enabled) list.push({ id: 'razorpay', label: 'Razorpay', sub: 'UPI / Cards / NetBanking', icon: CreditCard });
    if (pay.stripe?.enabled) list.push({ id: 'stripe', label: 'Stripe', sub: 'Cards / Apple Pay', icon: CreditCard });
    if (pay.cashfree?.enabled) list.push({ id: 'cashfree', label: 'Cashfree', sub: 'Indian PG Instant', icon: Smartphone });
    if (pay.upiDirect?.enabled) list.push({ id: 'upiDirect', label: 'Direct UPI', sub: pay.upiDirect.upiId || 'GPay / PhonePe', icon: QrCode });
    return list;
  }, [publicIntegrations]);

  if (!isOpen) return null;

  const activeProvider = enabledGateways.some((g) => g.id === paymentMethod)
    ? paymentMethod
    : enabledGateways[0]?.id || '';

  const gateway = siteSettings?.paymentGateway || {};
  const validPromo = (gateway.promoCode || 'THATSFITESS20').toUpperCase();
  const discountPercent = promoApplied ? Number(gateway.promoDiscountPercent || 20) : 0;
  const yearlyPrice = Number(currentPlan?.yearlyPriceINR ?? currentPlan?.priceINR ?? 249);
  const yearlyMrp = Number(currentPlan?.yearlyMrpINR ?? currentPlan?.mrpINR ?? 999);
  const finalAmount = Math.max(0, Math.round(yearlyPrice * (1 - discountPercent / 100)));

  const handleClose = () => {
    setStep('configure');
    setUpiOrder(null);
    setUtrInput('');
    setCheckoutError('');
    setUpgradeModalReason?.(null);
    onClose();
  };

  const handleApplyPromo = (e) => {
    e.preventDefault();
    if (promoInput.trim().toUpperCase() === validPromo) {
      setPromoApplied(true);
    }
  };

  const loadRazorpaySdk = () =>
    new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const activePlanPayload = {
    ...(currentPlan || { id: 'all-access-30', title: 'ThatsFitess All-Access Protocol', durationDays: 30 }),
    workoutLocation: selectedLocation,
  };

  const handleCompletePurchase = async () => {
    setCheckoutError('');
    if (!user?.isLoggedIn) {
      setCheckoutError('Verify your Phone & Email OTP first so your ₹249/yr pass binds securely to your Vault account.');
      return;
    }
    if (!activeProvider) {
      setCheckoutError('No live payment gateway is configured yet. Admin must enable keys inside /admin -> API & Payment Keys.');
      return;
    }

    setIsProcessing(true);
    try {
      const res = await createPaymentOrderApi?.({
        provider: activeProvider,
        promoCode: promoApplied ? validPromo : '',
      });

      if (!res?.ok) {
        setIsProcessing(false);
        setCheckoutError(res?.error || 'Could not initiate payment order.');
        return;
      }

      if (activeProvider === 'upiDirect') {
        setIsProcessing(false);
        setUpiOrder(res.order);
        return;
      }

      if (activeProvider === 'stripe') {
        if (res.order?.checkoutUrl) {
          window.location.href = res.order.checkoutUrl;
          return;
        }
        setIsProcessing(false);
        setCheckoutError('Stripe checkout URL missing from session response.');
        return;
      }

      if (activeProvider === 'razorpay') {
        const sdkOk = await loadRazorpaySdk();
        if (!sdkOk || !window.Razorpay) {
          setIsProcessing(false);
          setCheckoutError('Could not load Razorpay Checkout SDK. Check internet connection or try Direct UPI.');
          return;
        }
        const rzp = new window.Razorpay({
          key: res.order.keyId,
          amount: res.order.amountPaise,
          currency: res.order.currency || 'INR',
          name: siteSettings?.brandName || 'ThatsFitess',
          description: 'All-Access Yearly Plan (₹249/yr)',
          order_id: res.order.orderId,
          prefill: {
            name: user.name || '',
            email: user.email || '',
            contact: user.phone || '',
          },
          handler: async (rzpResp) => {
            const ver = await verifyPaymentApi?.({
              provider: 'razorpay',
              razorpay_order_id: rzpResp.razorpay_order_id,
              razorpay_payment_id: rzpResp.razorpay_payment_id,
              razorpay_signature: rzpResp.razorpay_signature,
              amountINR: res.finalAmountINR,
              discountPercent,
              planId: activePlanPayload.id,
              planTitle: activePlanPayload.title,
              activePlan: activePlanPayload,
            });
            setIsProcessing(false);
            if (!ver?.ok) {
              setCheckoutError(ver?.error || 'Payment signature verification failed.');
              return;
            }
            setCheckoutSuccess(
              `All-Access Yearly Pass activated (₹${res.finalAmountINR}/yr) — Every feature is now unlocked!`
            );
            setTimeout(() => {
              setCheckoutSuccess(null);
              handleClose();
            }, 1300);
          },
          modal: {
            ondismiss: () => setIsProcessing(false),
          },
        });
        rzp.open();
        return;
      }

      setIsProcessing(false);
      setCheckoutError('Please use Razorpay, Stripe, or Direct UPI to complete checkout.');
    } catch {
      setIsProcessing(false);
      setCheckoutError('Network error initializing checkout. Please try again.');
    }
  };

  const handleSubmitUtr = async (e) => {
    e.preventDefault();
    setCheckoutError('');
    const cleanUtr = utrInput.trim();
    if (cleanUtr.length < 8) {
      setCheckoutError('Enter a valid 12-digit UPI UTR / Transaction ID.');
      return;
    }
    setIsProcessing(true);
    const ver = await verifyPaymentApi?.({
      provider: 'upiDirect',
      utrReference: cleanUtr,
      amountINR: upiOrder?.amountINR || finalAmount,
      discountPercent,
      planId: activePlanPayload.id,
      planTitle: activePlanPayload.title,
      activePlan: activePlanPayload,
    });
    setIsProcessing(false);
    if (!ver?.ok) {
      setCheckoutError(ver?.error || 'Could not submit UTR reference.');
      return;
    }
    setUpiOrder(null);
    setUtrInput('');
    setCheckoutSuccess(
      `UPI Reference (${cleanUtr}) submitted! Status is Pending Admin approval in Payments Ledger.`
    );
    setTimeout(() => {
      setCheckoutSuccess(null);
      handleClose();
    }, 2000);
  };

  const getAreaIcon = (id) => {
    switch (id) {
      case 'belly_fat': return <Flame className="w-3.5 h-3.5 text-amber-400" />;
      case 'hiit_600': return <Zap className="w-3.5 h-3.5 text-rose-400" />;
      case 'calisthenics': return <Award className="w-3.5 h-3.5 text-amber-400" />;
      case 'thigh_fat': return <Target className="w-3.5 h-3.5 text-emerald-400" />;
      case 'back_fat': return <Shield className="w-3.5 h-3.5 text-sky-400" />;
      case 'overall_fat': return <Activity className="w-3.5 h-3.5 text-rose-400" />;
      case 'yoga_mobility': return <Sparkles className="w-3.5 h-3.5 text-amber-300" />;
      default: return <Target className="w-3.5 h-3.5 text-amber-400" />;
    }
  };

  const getLocationIcon = (id) => {
    switch (id) {
      case 'home': return <Home className="w-3.5 h-3.5 text-amber-400" />;
      case 'gym': return <Dumbbell className="w-3.5 h-3.5 text-sky-400" />;
      case 'calisthenics': return <Award className="w-3.5 h-3.5 text-emerald-400" />;
      case 'yoga': return <Sun className="w-3.5 h-3.5 text-amber-300" />;
      default: return <MapPin className="w-3.5 h-3.5 text-amber-400" />;
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-xl animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl max-h-[92vh] glass-panel-glow rounded-t-3xl sm:rounded-3xl border border-amber-500/30 text-slate-100 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between p-4 sm:p-5 bg-obsidian-900/95 backdrop-blur-md border-b border-amber-500/15">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 shadow-gold-glow-sm">
              {step === 'checkout' ? <CreditCard className="w-5 h-5" /> : <Crown className="w-5 h-5" />}
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                {step === 'checkout'
                  ? 'Secure Checkout · 1-Year Pass'
                  : 'Simple 2-Mode Access'}
              </span>
              <h2 className="text-base sm:text-xl font-black text-white tracking-tight">
                {step === 'checkout'
                  ? 'Activate All-Access Plan (₹249/yr)'
                  : 'Free Mode or Paid All-Access'}
              </h2>
            </div>
          </div>

          <button
            onClick={handleClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition"
            aria-label="Close plans"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          {checkoutSuccess && (
            <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{checkoutSuccess}</span>
            </div>
          )}

          {upgradeModalReason && step === 'configure' && (
            <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-amber-300 shrink-0" />
              <div>
                <span className="font-bold block text-white">{upgradeModalReason}</span>
                <span className="text-[11px] text-amber-200/80">
                  Switch from Free Mode to our single ₹249/year Paid Plan to unlock everything.
                </span>
              </div>
            </div>
          )}

          {step === 'configure' ? (
            <>
              {/* STRICT 2-MODE SELECTOR: FREE MODE vs 1 YEARLY PAID PLAN (₹249/yr) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* MODE 1: FREE */}
                <div
                  className={`p-4 rounded-2xl border flex flex-col justify-between space-y-3 ${
                    !hasPaidPlan
                      ? 'bg-emerald-950/20 border-emerald-500/45 shadow-lg'
                      : 'bg-obsidian-900/75 border-white/10'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black uppercase tracking-wider text-emerald-300">
                        Free Mode
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-slate-200">
                        {!hasPaidPlan ? 'Active' : '₹0 Forever'}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-black text-white">₹0</span>
                      <span className="text-xs text-slate-400">/ forever</span>
                    </div>
                    <ul className="space-y-1.5 text-[11px] text-slate-300">
                      <li className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Beginner &amp; Intermediate Exercises</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Body-Part Timers &amp; Voice Cues</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Food Diary, Water, Steps &amp; Weight Logs</span>
                      </li>
                      <li className="flex items-start gap-1.5 text-slate-500">
                        <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                        <span>Advanced Programs &amp; AI Plans Locked</span>
                      </li>
                    </ul>
                  </div>

                  {hasPaidPlan ? (
                    <button
                      type="button"
                      onClick={() => {
                        downgradeToFreePlan?.();
                        handleClose();
                      }}
                      className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 transition"
                    >
                      Switch to Free Mode
                    </button>
                  ) : (
                    <div className="w-full py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-center text-xs font-bold text-emerald-300">
                      Current Mode
                    </div>
                  )}
                </div>

                {/* MODE 2: PAID ALL-ACCESS (ONLY 1 PLAN — ₹249/YEAR) */}
                <div
                  className={`p-4 rounded-2xl border flex flex-col justify-between space-y-3 relative ${
                    hasPaidPlan
                      ? 'bg-amber-500/15 border-amber-400 shadow-gold-glow-sm'
                      : 'bg-gradient-to-br from-amber-500/15 via-obsidian-900 to-black border-amber-400/60 shadow-gold-glow-sm'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" /> Paid All-Access
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-black uppercase">
                        1 Year · All Unlocked
                      </span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-black text-white">
                        ₹{yearlyPrice.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs font-bold text-amber-300">/ year</span>
                      {yearlyMrp > yearlyPrice && (
                        <span className="text-xs text-slate-500 line-through">
                          ₹{yearlyMrp.toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                    <ul className="space-y-1.5 text-[11px] text-slate-200">
                      <li className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span>Every Advanced &amp; Pro Exercise Unlocked</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span>Unlimited AI Exercise &amp; Custom Plan Builder</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span>All 210+ Health Blog Pro Action Guides</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span>AI Meal Photo Scanner &amp; Priority Support</span>
                      </li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => setStep('checkout')}
                    className="w-full py-2.5 rounded-xl gold-btn text-xs font-black flex items-center justify-center gap-1.5 shadow-gold-glow-sm active:scale-95 transition"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>
                      {hasPaidPlan
                        ? 'Update Active Routine'
                        : `Unlock Everything · ₹${yearlyPrice}/yr →`}
                    </span>
                  </button>
                </div>
              </div>

              {/* Optional Personal Starting Focus & Location */}
              <div className="p-3.5 rounded-2xl bg-black/45 border border-white/10 space-y-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block mb-1.5">
                    Choose Starting Focus (Included inside Paid Pass)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {TARGET_AREAS.map((area) => (
                      <button
                        key={area.id}
                        type="button"
                        onClick={() => setSelectedArea(area.id)}
                        className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition flex items-center gap-1.5 ${
                          selectedArea === area.id
                            ? 'bg-amber-500/20 border-amber-400 text-white'
                            : 'bg-obsidian-900 border-white/10 text-slate-300'
                        }`}
                      >
                        {getAreaIcon(area.id)}
                        <span>{area.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block mb-1.5">
                    Training Environment
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {WORKOUT_LOCATIONS.map((loc) => (
                      <button
                        key={loc.id}
                        type="button"
                        onClick={() => setSelectedLocation(loc.id)}
                        className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition flex items-center gap-1.5 ${
                          selectedLocation === loc.id
                            ? 'bg-amber-500/20 border-amber-400 text-white'
                            : 'bg-obsidian-900 border-white/10 text-slate-300'
                        }`}
                      >
                        {getLocationIcon(loc.id)}
                        <span className="truncate">{loc.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-black/50 border border-amber-500/25 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                    Yearly Subscription · All Features Unlocked
                  </span>
                  <h3 className="text-base font-extrabold text-white">
                    {currentPlan?.title || 'ThatsFitess All-Access Pass'}
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Unlocks every Advanced workout, AI exercise &amp; 1-year Pro access
                  </span>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-xl font-black text-amber-300">
                    ₹{finalAmount.toLocaleString('en-IN')}/yr
                  </span>
                  {promoApplied && (
                    <span className="block text-[10px] text-emerald-400 font-bold">
                      {discountPercent}% Off Applied
                    </span>
                  )}
                </div>
              </div>

              <form onSubmit={handleApplyPromo} className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-4 h-4 text-amber-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder={`Promo code (Try ${validPromo})`}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl glass-input text-xs text-white uppercase font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-bold hover:bg-amber-500/30 transition"
                >
                  {promoApplied ? 'Applied ✓' : 'Apply'}
                </button>
              </form>

              {checkoutError && (
                <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-xs font-semibold text-rose-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{checkoutError}</span>
                </div>
              )}

              {!user?.isLoggedIn && (
                <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-slate-200">
                    <strong className="text-amber-300 block mb-0.5">Verify Your Account First</strong>
                    Sign in with compulsory Phone + Email OTP so your ₹249/yr subscription stays securely linked.
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      openAuthModal?.('auth');
                    }}
                    className="px-3.5 py-2 rounded-xl gold-btn text-xs font-black shrink-0"
                  >
                    Verify OTP →
                  </button>
                </div>
              )}

              <div className="space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">
                  Select Live Payment Method:
                </span>
                {enabledGateways.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-black/50 border border-white/10 text-xs text-slate-300">
                    No active payment API is enabled yet. Owner can enter Razorpay, Stripe, Cashfree, or UPI API keys inside <strong className="text-amber-300">/admin → API &amp; Payment Keys</strong>.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {enabledGateways.map((m) => {
                      const Icon = m.icon;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setPaymentMethod(m.id);
                            setUpiOrder(null);
                            setCheckoutError('');
                          }}
                          className={`p-3 rounded-2xl border text-left transition flex flex-col gap-1 ${
                            activeProvider === m.id
                              ? 'bg-amber-500/20 border-amber-400 text-white'
                              : 'bg-obsidian-850 border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <Icon className="w-4 h-4 text-amber-400" />
                          <span className="text-xs font-bold">{m.label}</span>
                          <span className="text-[10px] text-slate-400 truncate">{m.sub}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {upiOrder && activeProvider === 'upiDirect' && (
                  <form
                    onSubmit={handleSubmitUtr}
                    className="p-4 rounded-2xl bg-black/60 border border-amber-500/35 space-y-3 mt-2"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">
                          Direct UPI Payment Order
                        </span>
                        <span className="text-xs font-bold text-white">
                          Pay ₹{upiOrder.amountINR} to <span className="font-mono text-amber-300">{upiOrder.upiId}</span>
                        </span>
                      </div>
                      <a
                        href={upiOrder.upiUri}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-bold hover:bg-amber-500/30"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open UPI App
                      </a>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={utrInput}
                        onChange={(e) => setUtrInput(e.target.value)}
                        placeholder="Enter 12-digit UPI UTR / Ref ID after payment"
                        className="flex-1 px-3.5 py-2.5 rounded-xl glass-input text-xs text-white font-mono"
                        required
                      />
                      <button
                        type="submit"
                        disabled={isProcessing}
                        className="gold-btn px-4 py-2.5 rounded-xl text-xs font-black disabled:opacity-60"
                      >
                        {isProcessing ? 'Submitting...' : 'Submit UTR for Approval'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 z-20 p-4 bg-obsidian-900/95 backdrop-blur-md border-t border-amber-500/20 flex items-center justify-between gap-3">
          {step === 'checkout' ? (
            <>
              <button
                onClick={() => {
                  setUpiOrder(null);
                  setCheckoutError('');
                  setStep('configure');
                }}
                className="px-4 py-2.5 rounded-xl border border-white/10 text-xs sm:text-sm font-semibold text-slate-300 hover:bg-white/5 transition"
              >
                ← Back
              </button>
              {!upiOrder && (
                <button
                  onClick={handleCompletePurchase}
                  disabled={isProcessing || !user?.isLoggedIn || !activeProvider}
                  className="gold-btn px-6 py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 shadow-gold-glow active:scale-95 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {isProcessing
                      ? 'Creating Payment Order...'
                      : `Pay ₹${finalAmount.toLocaleString('en-IN')}/yr & Unlock All`}
                  </span>
                </button>
              )}
            </>
          ) : (
            <>
              <button
                onClick={handleClose}
                className="px-4 py-2.5 rounded-xl border border-white/10 text-xs sm:text-sm font-semibold text-slate-300 hover:bg-white/5 transition"
              >
                Stay Free
              </button>
              <button
                onClick={() => setStep('checkout')}
                className="gold-btn px-6 py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 shadow-gold-glow active:scale-95"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  Unlock Everything · ₹{yearlyPrice.toLocaleString('en-IN')}/yr
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
export default PlanSelectorModal;
