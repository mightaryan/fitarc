import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  INITIAL_SITE_SETTINGS,
  INITIAL_SEO_SETTINGS,
  INITIAL_PAYMENT_TRANSACTIONS,
  INITIAL_SUPPORT_TICKETS,
  decoratePlansWithPricing,
} from '../src/data/adminDefaults.js';
import { TRANSFORMATION_PLANS } from '../src/data/transformationPlans.js';
import { INITIAL_SHOP_PRODUCTS } from '../src/data/trustifiedShopCatalog.js';
import { createSeededVault } from '../src/data/athleteVaultDatabase.js';
import { hashPassword, maskSecret } from './security.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.THATSFITESS_DATA_DIR
  ? path.resolve(process.env.THATSFITESS_DATA_DIR)
  : path.join(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const SECRETS_PATH = path.join(DATA_DIR, 'secrets.json');
const ADMIN_CRED_NOTE_PATH = process.env.THATSFITESS_ADMIN_CRED_PATH
  ? path.resolve(process.env.THATSFITESS_ADMIN_CRED_PATH)
  : path.join(__dirname, 'ADMIN_CREDENTIALS.txt');

function ensureDir() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function writeAtomic(filePath, dataObj) {
  ensureDir();
  const tmpPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(dataObj, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function stripLegacyAdminSecret(siteSettings = {}) {
  const { adminPasscode: _drop, ...safeSite } = siteSettings;
  return {
    ...INITIAL_SITE_SETTINGS,
    ...safeSite,
    socialLinks: {
      ...INITIAL_SITE_SETTINGS.socialLinks,
      ...(safeSite.socialLinks || {}),
    },
    paymentGateway: {
      ...INITIAL_SITE_SETTINGS.paymentGateway,
      ...(safeSite.paymentGateway || {}),
    },
  };
}

export function buildDefaultStore() {
  return {
    siteSettings: stripLegacyAdminSecret(INITIAL_SITE_SETTINGS),
    seoSettings: INITIAL_SEO_SETTINGS,
    customExercises: [],
    disabledExerciseIds: [],
    exerciseOverrides: {},
    customFoods: [],
    disabledFoodIds: [],
    foodOverrides: {},
    customBlogPosts: [],
    disabledBlogIds: [],
    blogOverrides: {},
    managedPlans: decoratePlansWithPricing(TRANSFORMATION_PLANS),
    shopProducts: INITIAL_SHOP_PRODUCTS,
    paymentTransactions: INITIAL_PAYMENT_TRANSACTIONS,
    supportTickets: INITIAL_SUPPORT_TICKETS,
    vault: createSeededVault(),
    auditLogs: [
      {
        id: `AUD-${Date.now().toString(36)}`,
        timestamp: new Date().toISOString(),
        actor: 'system',
        action: 'SYSTEM_BOOTSTRAP',
        detail: 'Initialized secure ThatsFitess store and cryptographic Admin credential vault.',
      },
    ],
  };
}

function buildDefaultSecrets() {
  const loginId = `TF-ADM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const rawPass = `Tf#${crypto.randomBytes(9).toString('base64url')}9`;
  const sessionSecret = crypto.randomBytes(48).toString('hex');

  return {
    generatedInitialCreds: { loginId, rawPass },
    secrets: {
      sessionSecret,
      adminAuth: {
        loginId,
        name: 'ThatsFitess Super Admin',
        passwordHash: hashPassword(rawPass),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      integrations: {
        payments: {
          razorpay: {
            enabled: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
            keyId: process.env.RAZORPAY_KEY_ID || '',
            keySecret: process.env.RAZORPAY_KEY_SECRET || '',
            webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
            testMode: process.env.RAZORPAY_TEST_MODE !== 'false',
          },
          stripe: {
            enabled: Boolean(process.env.STRIPE_PUBLISHABLE_KEY && process.env.STRIPE_SECRET_KEY),
            publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
            secretKey: process.env.STRIPE_SECRET_KEY || '',
            webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
          },
          cashfree: {
            enabled: Boolean(process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY),
            appId: process.env.CASHFREE_APP_ID || '',
            secretKey: process.env.CASHFREE_SECRET_KEY || '',
            mode: process.env.CASHFREE_MODE || 'sandbox',
          },
          phonepe: {
            enabled: Boolean(process.env.PHONEPE_MERCHANT_ID && process.env.PHONEPE_SALT_KEY),
            merchantId: process.env.PHONEPE_MERCHANT_ID || '',
            saltKey: process.env.PHONEPE_SALT_KEY || '',
            saltIndex: process.env.PHONEPE_SALT_INDEX || '1',
            mode: process.env.PHONEPE_MODE || 'sandbox',
          },
          upiDirect: {
            enabled: true,
            upiId: INITIAL_SITE_SETTINGS.paymentGateway?.upiId || 'thatsfitess.pay@okhdfcbank',
            merchantName: 'ThatsFitess',
          },
        },
        otpDelivery: {
          email: {
            enabled: Boolean(process.env.EMAIL_OTP_API_KEY),
            provider: process.env.EMAIL_OTP_PROVIDER || 'resend', // 'resend' | 'sendgrid' | 'brevo' | 'webhook'
            apiKey: process.env.EMAIL_OTP_API_KEY || '',
            fromEmail: process.env.EMAIL_OTP_FROM || 'security@thatsfitess.app',
            fromName: process.env.EMAIL_OTP_FROM_NAME || 'ThatsFitess Verification',
            webhookUrl: process.env.EMAIL_OTP_WEBHOOK_URL || '',
          },
          sms: {
            enabled: Boolean(process.env.SMS_OTP_API_KEY),
            provider: process.env.SMS_OTP_PROVIDER || 'twilio', // 'twilio' | 'msg91' | 'fast2sms' | 'webhook'
            accountSid: process.env.SMS_OTP_ACCOUNT_SID || '',
            apiKey: process.env.SMS_OTP_API_KEY || '',
            senderId: process.env.SMS_OTP_SENDER_ID || 'THATSF',
            templateId: process.env.SMS_OTP_TEMPLATE_ID || '',
            webhookUrl: process.env.SMS_OTP_WEBHOOK_URL || '',
          },
        },
      },
      otpChallenges: {},
    },
  };
}

let cachedStore = null;
let cachedSecrets = null;

export function getStore() {
  if (cachedStore) return cachedStore;
  ensureDir();
  if (fs.existsSync(STORE_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      const defaults = buildDefaultStore();
      cachedStore = {
        ...defaults,
        ...parsed,
        siteSettings: stripLegacyAdminSecret(parsed.siteSettings || defaults.siteSettings),
        managedPlans: decoratePlansWithPricing(parsed.managedPlans?.length ? parsed.managedPlans : defaults.managedPlans),
      };
      return cachedStore;
    } catch {
      // fall through to recreate clean store
    }
  }
  cachedStore = buildDefaultStore();
  writeAtomic(STORE_PATH, cachedStore);
  return cachedStore;
}

export function saveStore(nextStore) {
  cachedStore = nextStore;
  writeAtomic(STORE_PATH, cachedStore);
  return cachedStore;
}

export function getSecrets() {
  if (cachedSecrets) return cachedSecrets;
  ensureDir();
  if (fs.existsSync(SECRETS_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(SECRETS_PATH, 'utf8'));
      cachedSecrets = parsed;
      if (!cachedSecrets.otpChallenges) cachedSecrets.otpChallenges = {};
      return cachedSecrets;
    } catch {
      // re-init cleanly
    }
  }

  const { secrets, generatedInitialCreds } = buildDefaultSecrets();
  cachedSecrets = secrets;
  writeAtomic(SECRETS_PATH, cachedSecrets);

  const credBanner = [
    '# ThatsFitess Super Administrator Credential (Generated Once — Keep Private)',
    `# Generated at: ${new Date().toISOString()}`,
    `ADMIN_LOGIN_ID=${generatedInitialCreds.loginId}`,
    `ADMIN_PASSWORD=${generatedInitialCreds.rawPass}`,
    '',
    '# Rotate these credentials anytime inside /admin -> Site & Security.',
    '# Delete this file once you have saved them in your password manager.',
  ].join('\n');
  fs.writeFileSync(ADMIN_CRED_NOTE_PATH, credBanner, 'utf8');
  return cachedSecrets;
}

export function saveSecrets(nextSecrets) {
  cachedSecrets = nextSecrets;
  writeAtomic(SECRETS_PATH, cachedSecrets);
  return cachedSecrets;
}

export function recordAudit(store, actor, action, detail) {
  const entry = {
    id: `AUD-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
    timestamp: new Date().toISOString(),
    actor: actor || 'system',
    action,
    detail,
  };
  const nextLogs = [entry, ...(store.auditLogs || [])].slice(0, 250);
  store.auditLogs = nextLogs;
  return entry;
}

export function sanitizeIntegrationsForPublic(secrets) {
  const pay = secrets?.integrations?.payments || {};
  const otp = secrets?.integrations?.otpDelivery || {};
  return {
    payments: {
      razorpay: {
        enabled: Boolean(pay.razorpay?.enabled && pay.razorpay?.keyId && pay.razorpay?.keySecret),
        keyId: pay.razorpay?.enabled ? pay.razorpay?.keyId || '' : '',
        testMode: Boolean(pay.razorpay?.testMode),
      },
      stripe: {
        enabled: Boolean(pay.stripe?.enabled && pay.stripe?.publishableKey && pay.stripe?.secretKey),
        publishableKey: pay.stripe?.enabled ? pay.stripe?.publishableKey || '' : '',
      },
      cashfree: {
        enabled: Boolean(pay.cashfree?.enabled && pay.cashfree?.appId && pay.cashfree?.secretKey),
        mode: pay.cashfree?.mode || 'sandbox',
      },
      phonepe: {
        enabled: Boolean(pay.phonepe?.enabled && pay.phonepe?.merchantId && pay.phonepe?.saltKey),
        mode: pay.phonepe?.mode || 'sandbox',
      },
      upiDirect: {
        enabled: Boolean(pay.upiDirect?.enabled && pay.upiDirect?.upiId),
        upiId: pay.upiDirect?.upiId || '',
        merchantName: pay.upiDirect?.merchantName || 'ThatsFitess',
      },
    },
    otpChannels: {
      emailConfigured: Boolean(otp.email?.enabled && (otp.email?.apiKey || otp.email?.webhookUrl)),
      smsConfigured: Boolean(otp.sms?.enabled && (otp.sms?.apiKey || otp.sms?.webhookUrl)),
      emailProvider: otp.email?.provider || 'resend',
      smsProvider: otp.sms?.provider || 'twilio',
    },
  };
}

export function maskIntegrationsForAdmin(secrets) {
  const pay = secrets?.integrations?.payments || {};
  const otp = secrets?.integrations?.otpDelivery || {};
  return {
    payments: {
      razorpay: {
        enabled: Boolean(pay.razorpay?.enabled),
        keyId: pay.razorpay?.keyId || '',
        keySecret: maskSecret(pay.razorpay?.keySecret),
        webhookSecret: maskSecret(pay.razorpay?.webhookSecret),
        secretConfigured: Boolean(pay.razorpay?.keySecret),
        testMode: Boolean(pay.razorpay?.testMode),
      },
      stripe: {
        enabled: Boolean(pay.stripe?.enabled),
        publishableKey: pay.stripe?.publishableKey || '',
        secretKey: maskSecret(pay.stripe?.secretKey),
        webhookSecret: maskSecret(pay.stripe?.webhookSecret),
        secretConfigured: Boolean(pay.stripe?.secretKey),
      },
      cashfree: {
        enabled: Boolean(pay.cashfree?.enabled),
        appId: pay.cashfree?.appId || '',
        secretKey: maskSecret(pay.cashfree?.secretKey),
        secretConfigured: Boolean(pay.cashfree?.secretKey),
        mode: pay.cashfree?.mode || 'sandbox',
      },
      phonepe: {
        enabled: Boolean(pay.phonepe?.enabled),
        merchantId: pay.phonepe?.merchantId || '',
        saltKey: maskSecret(pay.phonepe?.saltKey),
        saltIndex: pay.phonepe?.saltIndex || '1',
        secretConfigured: Boolean(pay.phonepe?.saltKey),
        mode: pay.phonepe?.mode || 'sandbox',
      },
      upiDirect: {
        enabled: pay.upiDirect?.enabled !== false,
        upiId: pay.upiDirect?.upiId || '',
        merchantName: pay.upiDirect?.merchantName || 'ThatsFitess',
      },
    },
    otpDelivery: {
      email: {
        enabled: Boolean(otp.email?.enabled),
        provider: otp.email?.provider || 'resend',
        apiKey: maskSecret(otp.email?.apiKey),
        apiKeyConfigured: Boolean(otp.email?.apiKey || otp.email?.webhookUrl),
        fromEmail: otp.email?.fromEmail || 'security@thatsfitess.app',
        fromName: otp.email?.fromName || 'ThatsFitess Security',
        webhookUrl: otp.email?.webhookUrl || '',
      },
      sms: {
        enabled: Boolean(otp.sms?.enabled),
        provider: otp.sms?.provider || 'twilio',
        accountSid: otp.sms?.accountSid || '',
        apiKey: maskSecret(otp.sms?.apiKey),
        apiKeyConfigured: Boolean(otp.sms?.apiKey || otp.sms?.webhookUrl),
        senderId: otp.sms?.senderId || 'THATSF',
        templateId: otp.sms?.templateId || '',
        webhookUrl: otp.sms?.webhookUrl || '',
      },
    },
  };
}
