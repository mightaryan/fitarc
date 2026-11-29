import React, { useEffect, useState } from 'react';
import {
  KeyRound,
  CreditCard,
  Mail,
  Smartphone,
  ShieldCheck,
  Save,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  Send,
  QrCode,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';

function SecretInput({ label, value, configured, onChange, placeholder }) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1">
        <label className="text-[10px] font-bold uppercase text-slate-400">{label}</label>
        <span
          className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
            configured
              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
              : 'bg-white/5 border-white/10 text-slate-400'
          }`}
        >
          {configured ? 'Key Saved' : 'Empty'}
        </span>
      </div>
      <div className="relative">
        <input
          type={visible ? 'text' : 'password'}
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={configured ? 'Leave masked to keep existing secret or paste new key' : placeholder}
          className="w-full pr-9 pl-3 py-2 rounded-xl glass-input text-xs text-white font-mono placeholder-slate-500"
          autoComplete="off"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-300 transition"
          aria-label={visible ? 'Hide key' : 'Show key'}
        >
          {visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );
}

export function AdminIntegrationsModule({ onFlash }) {
  const { adminIntegrations, adminUpdateIntegrations, adminTestOtpDelivery } = useApp();

  const [form, setForm] = useState(adminIntegrations || {});
  const [subTab, setSubTab] = useState('payments'); // 'payments' | 'otp'
  const [saving, setSaving] = useState(false);
  const [testPhone, setTestPhone] = useState('');
  const [testEmail, setTestEmail] = useState('');
  const [testingOtp, setTestingOtp] = useState(false);
  const [testResult, setTestResult] = useState(null);

  useEffect(() => {
    if (adminIntegrations) {
      setForm(adminIntegrations);
    }
  }, [adminIntegrations]);

  const payments = form?.payments || {};
  const otpEmail = form?.otpDelivery?.email || {};
  const otpSms = form?.otpDelivery?.sms || {};

  const updateGateway = (provider, field, value) => {
    setForm((prev) => ({
      ...(prev || {}),
      payments: {
        ...(prev?.payments || {}),
        [provider]: {
          ...(prev?.payments?.[provider] || {}),
          [field]: value,
        },
      },
    }));
  };

  const updateOtpChannel = (channel, field, value) => {
    setForm((prev) => ({
      ...(prev || {}),
      otpDelivery: {
        ...(prev?.otpDelivery || {}),
        [channel]: {
          ...(prev?.otpDelivery?.[channel] || {}),
          [field]: value,
        },
      },
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const res = await adminUpdateIntegrations?.(form);
    setSaving(false);
    if (res?.ok) {
      onFlash?.('API & Payment Gateway keys encrypted and saved to server vault.');
    } else {
      onFlash?.(res?.error || 'Could not update integrations.');
    }
  };

  const handleTestOtp = async (e) => {
    e.preventDefault();
    setTestingOtp(true);
    setTestResult(null);
    const res = await adminTestOtpDelivery?.({ phone: testPhone, email: testEmail });
    setTestingOtp(false);
    setTestResult(res);
    if (res?.ok) {
      onFlash?.('Test OTP dispatched to Phone & Email successfully!');
    }
  };

  const enabledGatewaysCount = ['razorpay', 'stripe', 'cashfree', 'phonepe', 'upiDirect'].filter(
    (id) => payments?.[id]?.enabled
  ).length;

  const dualOtpReady =
    Boolean(otpEmail.enabled && otpEmail.apiKeyConfigured) &&
    Boolean(otpSms.enabled && otpSms.apiKeyConfigured);

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <div className="p-5 rounded-3xl bg-gradient-to-br from-amber-500/15 via-obsidian-900 to-obsidian-950 border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 block">
            API-Only Gateway Vault
          </span>
          <h3 className="text-lg font-extrabold text-white flex items-center gap-2 mt-0.5">
            <KeyRound className="w-5 h-5 text-amber-400" />
            Payment Methods &amp; OTP Delivery APIs
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Paste only your provider API keys here — backend order creation, signature verification, and dual Email + Phone OTP delivery activate automatically. Secrets remain server-side and masked.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0 text-[11px] font-bold">
          <span className="px-3 py-1.5 rounded-xl bg-black/50 border border-white/10 text-amber-300">
            {enabledGatewaysCount} Payment Gateway{enabledGatewaysCount === 1 ? '' : 's'} Enabled
          </span>
          <span
            className={`px-3 py-1.5 rounded-xl border ${
              dualOtpReady
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
            }`}
          >
            {dualOtpReady ? 'Dual OTP Live' : 'OTP Keys Needed'}
          </span>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex gap-2 p-1 rounded-2xl bg-obsidian-900 border border-white/10 w-fit">
        <button
          type="button"
          onClick={() => setSubTab('payments')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
            subTab === 'payments'
              ? 'bg-amber-500 text-black'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <CreditCard className="w-3.5 h-3.5" />
          <span>Payment APIs ({enabledGatewaysCount})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('otp')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
            subTab === 'otp'
              ? 'bg-amber-500 text-black'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Phone &amp; Email OTP APIs</span>
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        {subTab === 'payments' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* RAZORPAY */}
            <div className="p-5 rounded-3xl bg-obsidian-900 border border-white/10 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-extrabold text-white">Razorpay Checkout</h4>
                  <p className="text-[11px] text-slate-400">UPI, Cards, NetBanking, Wallets (INR)</p>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(payments.razorpay?.enabled)}
                    onChange={(e) => updateGateway('razorpay', 'enabled', e.target.checked)}
                    className="w-4 h-4 accent-amber-500"
                  />
                  <span>Enable</span>
                </label>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1">
                    <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Key ID (Public)</label>
                    <input
                      type="text"
                      value={payments.razorpay?.keyId || ''}
                      onChange={(e) => updateGateway('razorpay', 'keyId', e.target.value)}
                      placeholder="rzp_live_... or rzp_test_..."
                      className="w-full px-3 py-2 rounded-xl glass-input text-white font-mono"
                    />
                  </div>
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-300 mt-5 shrink-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(payments.razorpay?.testMode)}
                      onChange={(e) => updateGateway('razorpay', 'testMode', e.target.checked)}
                      className="w-3.5 h-3.5 accent-amber-500"
                    />
                    <span>Test Mode</span>
                  </label>
                </div>
                <SecretInput
                  label="Key Secret"
                  value={payments.razorpay?.keySecret || ''}
                  configured={Boolean(payments.razorpay?.secretConfigured)}
                  onChange={(val) => updateGateway('razorpay', 'keySecret', val)}
                  placeholder="Enter Razorpay Key Secret"
                />
                <SecretInput
                  label="Webhook Secret (Optional)"
                  value={payments.razorpay?.webhookSecret || ''}
                  configured={Boolean(payments.razorpay?.webhookSecret && !String(payments.razorpay.webhookSecret).includes('•')) || Boolean(payments.razorpay?.webhookSecret)}
                  onChange={(val) => updateGateway('razorpay', 'webhookSecret', val)}
                  placeholder="whsec_..."
                />
              </div>
            </div>

            {/* STRIPE */}
            <div className="p-5 rounded-3xl bg-obsidian-900 border border-white/10 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-extrabold text-white">Stripe Global Checkout</h4>
                  <p className="text-[11px] text-slate-400">International Cards, Apple Pay, Google Pay</p>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(payments.stripe?.enabled)}
                    onChange={(e) => updateGateway('stripe', 'enabled', e.target.checked)}
                    className="w-4 h-4 accent-amber-500"
                  />
                  <span>Enable</span>
                </label>
              </div>
              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Publishable Key</label>
                  <input
                    type="text"
                    value={payments.stripe?.publishableKey || ''}
                    onChange={(e) => updateGateway('stripe', 'publishableKey', e.target.value)}
                    placeholder="pk_live_... or pk_test_..."
                    className="w-full px-3 py-2 rounded-xl glass-input text-white font-mono"
                  />
                </div>
                <SecretInput
                  label="Secret Key"
                  value={payments.stripe?.secretKey || ''}
                  configured={Boolean(payments.stripe?.secretConfigured)}
                  onChange={(val) => updateGateway('stripe', 'secretKey', val)}
                  placeholder="sk_live_... or sk_test_..."
                />
                <SecretInput
                  label="Webhook Signing Secret"
                  value={payments.stripe?.webhookSecret || ''}
                  configured={Boolean(payments.stripe?.webhookSecret)}
                  onChange={(val) => updateGateway('stripe', 'webhookSecret', val)}
                  placeholder="whsec_..."
                />
              </div>
            </div>

            {/* CASHFREE */}
            <div className="p-5 rounded-3xl bg-obsidian-900 border border-white/10 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-extrabold text-white">Cashfree Payment Gateway</h4>
                  <p className="text-[11px] text-slate-400">Indian PG Orders API</p>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(payments.cashfree?.enabled)}
                    onChange={(e) => updateGateway('cashfree', 'enabled', e.target.checked)}
                    className="w-4 h-4 accent-amber-500"
                  />
                  <span>Enable</span>
                </label>
              </div>
              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">App ID &amp; Mode</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={payments.cashfree?.appId || ''}
                      onChange={(e) => updateGateway('cashfree', 'appId', e.target.value)}
                      placeholder="Cashfree x-client-id"
                      className="flex-1 px-3 py-2 rounded-xl glass-input text-white font-mono"
                    />
                    <select
                      value={payments.cashfree?.mode || 'sandbox'}
                      onChange={(e) => updateGateway('cashfree', 'mode', e.target.value)}
                      className="px-3 py-2 rounded-xl glass-input text-white"
                    >
                      <option value="sandbox" className="bg-obsidian-950">Sandbox</option>
                      <option value="production" className="bg-obsidian-950">Production</option>
                    </select>
                  </div>
                </div>
                <SecretInput
                  label="Secret Key (x-client-secret)"
                  value={payments.cashfree?.secretKey || ''}
                  configured={Boolean(payments.cashfree?.secretConfigured)}
                  onChange={(val) => updateGateway('cashfree', 'secretKey', val)}
                  placeholder="Enter Cashfree Secret Key"
                />
              </div>
            </div>

            {/* PHONEPE */}
            <div className="p-5 rounded-3xl bg-obsidian-900 border border-white/10 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-extrabold text-white">PhonePe PG Gateway</h4>
                  <p className="text-[11px] text-slate-400">PhonePe Merchant Pay API</p>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(payments.phonepe?.enabled)}
                    onChange={(e) => updateGateway('phonepe', 'enabled', e.target.checked)}
                    className="w-4 h-4 accent-amber-500"
                  />
                  <span>Enable</span>
                </label>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Merchant ID</label>
                    <input
                      type="text"
                      value={payments.phonepe?.merchantId || ''}
                      onChange={(e) => updateGateway('phonepe', 'merchantId', e.target.value)}
                      placeholder="MERCHANTUAT or Live ID"
                      className="w-full px-3 py-2 rounded-xl glass-input text-white font-mono"
                    />
                  </div>
                  <div className="w-24">
                    <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Salt Index</label>
                    <input
                      type="text"
                      value={payments.phonepe?.saltIndex || '1'}
                      onChange={(e) => updateGateway('phonepe', 'saltIndex', e.target.value)}
                      placeholder="1"
                      className="w-full px-3 py-2 rounded-xl glass-input text-white font-mono"
                    />
                  </div>
                </div>
                <SecretInput
                  label="Salt Key"
                  value={payments.phonepe?.saltKey || ''}
                  configured={Boolean(payments.phonepe?.secretConfigured)}
                  onChange={(val) => updateGateway('phonepe', 'saltKey', val)}
                  placeholder="Enter PhonePe Salt Key"
                />
              </div>
            </div>

            {/* UPI DIRECT VPA */}
            <div className="lg:col-span-2 p-5 rounded-3xl bg-obsidian-900 border border-white/10 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 text-amber-400" />
                    Direct UPI VPA (Zero Fee)
                  </h4>
                  <p className="text-[11px] text-slate-400">Accepts GPay / PhonePe / Paytm with UTR verification in Admin Payments</p>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(payments.upiDirect?.enabled)}
                    onChange={(e) => updateGateway('upiDirect', 'enabled', e.target.checked)}
                    className="w-4 h-4 accent-amber-500"
                  />
                  <span>Enable</span>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Merchant UPI VPA ID</label>
                  <input
                    type="text"
                    value={payments.upiDirect?.upiId || ''}
                    onChange={(e) => updateGateway('upiDirect', 'upiId', e.target.value)}
                    placeholder="thatsfitess.pay@okhdfcbank"
                    className="w-full px-3 py-2 rounded-xl glass-input text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Merchant Display Name</label>
                  <input
                    type="text"
                    value={payments.upiDirect?.merchantName || ''}
                    onChange={(e) => updateGateway('upiDirect', 'merchantName', e.target.value)}
                    placeholder="ThatsFitess"
                    className="w-full px-3 py-2 rounded-xl glass-input text-white"
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* EMAIL OTP */}
            <div className="p-5 rounded-3xl bg-obsidian-900 border border-white/10 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <Mail className="w-4 h-4 text-amber-400" />
                  Email OTP Provider
                </h4>
                <label className="flex items-center gap-2 text-xs font-bold text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(otpEmail.enabled)}
                    onChange={(e) => updateOtpChannel('email', 'enabled', e.target.checked)}
                    className="w-4 h-4 accent-amber-500"
                  />
                  <span>Enable</span>
                </label>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Provider</label>
                <select
                  value={otpEmail.provider || 'resend'}
                  onChange={(e) => updateOtpChannel('email', 'provider', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl glass-input text-white"
                >
                  <option value="resend" className="bg-obsidian-950">Resend (api.resend.com)</option>
                  <option value="sendgrid" className="bg-obsidian-950">SendGrid (api.sendgrid.com)</option>
                  <option value="brevo" className="bg-obsidian-950">Brevo (api.brevo.com)</option>
                  <option value="webhook" className="bg-obsidian-950">Custom REST Webhook</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">From Email</label>
                  <input
                    type="text"
                    value={otpEmail.fromEmail || ''}
                    onChange={(e) => updateOtpChannel('email', 'fromEmail', e.target.value)}
                    placeholder="security@thatsfitess.app"
                    className="w-full px-3 py-2 rounded-xl glass-input text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">From Name</label>
                  <input
                    type="text"
                    value={otpEmail.fromName || ''}
                    onChange={(e) => updateOtpChannel('email', 'fromName', e.target.value)}
                    placeholder="ThatsFitess Security"
                    className="w-full px-3 py-2 rounded-xl glass-input text-white"
                  />
                </div>
              </div>

              {otpEmail.provider === 'webhook' && (
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Email Webhook URL</label>
                  <input
                    type="url"
                    value={otpEmail.webhookUrl || ''}
                    onChange={(e) => updateOtpChannel('email', 'webhookUrl', e.target.value)}
                    placeholder="https://your-server.com/send-email-otp"
                    className="w-full px-3 py-2 rounded-xl glass-input text-white font-mono"
                  />
                </div>
              )}

              <SecretInput
                label={otpEmail.provider === 'webhook' ? 'Webhook Bearer Secret (Optional)' : 'Email Provider API Key'}
                value={otpEmail.apiKey || ''}
                configured={Boolean(otpEmail.apiKeyConfigured)}
                onChange={(val) => updateOtpChannel('email', 'apiKey', val)}
                placeholder="Paste provider API key"
              />
            </div>

            {/* SMS OTP */}
            <div className="p-5 rounded-3xl bg-obsidian-900 border border-white/10 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-amber-400" />
                  Phone SMS OTP Provider
                </h4>
                <label className="flex items-center gap-2 text-xs font-bold text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(otpSms.enabled)}
                    onChange={(e) => updateOtpChannel('sms', 'enabled', e.target.checked)}
                    className="w-4 h-4 accent-amber-500"
                  />
                  <span>Enable</span>
                </label>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">SMS Gateway</label>
                <select
                  value={otpSms.provider || 'twilio'}
                  onChange={(e) => updateOtpChannel('sms', 'provider', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl glass-input text-white"
                >
                  <option value="twilio" className="bg-obsidian-950">Twilio Programmable SMS</option>
                  <option value="msg91" className="bg-obsidian-950">MSG91 (India DLT OTP)</option>
                  <option value="fast2sms" className="bg-obsidian-950">Fast2SMS OTP Route</option>
                  <option value="webhook" className="bg-obsidian-950">Custom SMS REST Webhook</option>
                </select>
              </div>

              {otpSms.provider === 'twilio' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Twilio Account SID</label>
                    <input
                      type="text"
                      value={otpSms.accountSid || ''}
                      onChange={(e) => updateOtpChannel('sms', 'accountSid', e.target.value)}
                      placeholder="AC..."
                      className="w-full px-3 py-2 rounded-xl glass-input text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">From Number</label>
                    <input
                      type="text"
                      value={otpSms.senderId || ''}
                      onChange={(e) => updateOtpChannel('sms', 'senderId', e.target.value)}
                      placeholder="+1..."
                      className="w-full px-3 py-2 rounded-xl glass-input text-white font-mono"
                    />
                  </div>
                </div>
              )}

              {otpSms.provider === 'msg91' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Template ID</label>
                    <input
                      type="text"
                      value={otpSms.templateId || ''}
                      onChange={(e) => updateOtpChannel('sms', 'templateId', e.target.value)}
                      placeholder="DLT Template ID"
                      className="w-full px-3 py-2 rounded-xl glass-input text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Sender ID</label>
                    <input
                      type="text"
                      value={otpSms.senderId || ''}
                      onChange={(e) => updateOtpChannel('sms', 'senderId', e.target.value)}
                      placeholder="THATSF"
                      className="w-full px-3 py-2 rounded-xl glass-input text-white font-mono"
                    />
                  </div>
                </div>
              )}

              {otpSms.provider === 'webhook' && (
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">SMS Webhook URL</label>
                  <input
                    type="url"
                    value={otpSms.webhookUrl || ''}
                    onChange={(e) => updateOtpChannel('sms', 'webhookUrl', e.target.value)}
                    placeholder="https://your-server.com/send-sms-otp"
                    className="w-full px-3 py-2 rounded-xl glass-input text-white font-mono"
                  />
                </div>
              )}

              <SecretInput
                label={
                  otpSms.provider === 'twilio'
                    ? 'Twilio Auth Token'
                    : otpSms.provider === 'webhook'
                    ? 'Webhook Bearer Secret (Optional)'
                    : 'SMS Provider API / Auth Key'
                }
                value={otpSms.apiKey || ''}
                configured={Boolean(otpSms.apiKeyConfigured)}
                onChange={(val) => updateOtpChannel('sms', 'apiKey', val)}
                placeholder="Paste SMS token / API key"
              />
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="gold-btn px-6 py-3 rounded-2xl text-xs font-black flex items-center gap-2 shadow-gold-glow-sm disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving Keys...' : 'Save Integration API Keys'}</span>
          </button>
        </div>
      </form>

      {/* Live Dual-OTP Delivery Diagnostic */}
      {subTab === 'otp' && (
        <form
          onSubmit={handleTestOtp}
          className="p-5 rounded-3xl bg-obsidian-900 border border-white/10 space-y-3"
        >
          <div>
            <h4 className="text-sm font-extrabold text-white">Send Live Dual-OTP Delivery Test</h4>
            <p className="text-[11px] text-slate-400">
              Verifies that BOTH your Email API and SMS API accept and deliver a real test message before opening user registration.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="tel"
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              placeholder="+91 9876543210"
              className="px-3.5 py-2.5 rounded-xl glass-input text-xs text-white font-mono"
              required
            />
            <input
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="test@yourdomain.com"
              className="px-3.5 py-2.5 rounded-xl glass-input text-xs text-white"
              required
            />
            <button
              type="submit"
              disabled={testingOtp}
              className="px-4 py-2.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-bold hover:bg-amber-500/30 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{testingOtp ? 'Dispatching...' : 'Send Test Dual OTP'}</span>
            </button>
          </div>
          {testResult && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
                testResult.ok
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                  : 'bg-rose-500/15 border-rose-500/35 text-rose-200'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <span>{testResult.ok ? 'Both Phone & Email gateways delivered cleanly.' : testResult.error}</span>
            </div>
          )}
        </form>
      )}
    </div>
  );
}

export default AdminIntegrationsModule;
