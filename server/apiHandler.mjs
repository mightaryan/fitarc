import crypto from 'node:crypto';
import {
  getStore,
  saveStore,
  getSecrets,
  saveSecrets,
  buildDefaultStore,
  recordAudit,
  sanitizeIntegrationsForPublic,
  maskIntegrationsForAdmin,
} from './store.mjs';
import {
  hashPassword,
  verifyPassword,
  generateOtpCode,
  hashOtpSecret,
  verifyOtpSecret,
  signSessionToken,
  verifySessionToken,
  parseCookies,
  serializeCookie,
  checkRateLimit,
  recordRateHit,
  resetRateLimit,
} from './security.mjs';
import {
  dispatchDualOtp,
  createPaymentOrder,
  verifyPaymentOrder,
} from './providers.mjs';
import { decoratePlansWithPricing, INITIAL_SEO_SETTINGS, INITIAL_SITE_SETTINGS } from '../src/data/adminDefaults.js';
import { buildTopHealthLeaderboard } from '../src/utils/healthPointsEngine.js';

const USER_COOKIE = 'tf_user_sess';
const ADMIN_COOKIE = 'tf_admin_sess';
const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2MB (covers avatars / backup JSON imports)

function getClientIp(req) {
  const fwd = req.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.socket?.remoteAddress || '127.0.0.1';
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === 'object') {
      resolve(req.body);
      return;
    }
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload, extraCookies = null) {
  if (extraCookies && extraCookies.length > 0) {
    res.setHeader('Set-Cookie', extraCookies);
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
  return true;
}

function normalizePhone(phone = '') {
  return String(phone).replace(/\D/g, '');
}

function normalizeEmail(email = '') {
  return String(email).trim().toLowerCase();
}

function resolveUserSession(req, secrets, store) {
  const cookies = parseCookies(req);
  const token = cookies[USER_COOKIE];
  const claims = verifySessionToken(token, secrets.sessionSecret);
  if (!claims || claims.scope !== 'user' || !claims.userId) return null;
  const entry = store.vault?.[claims.userId];
  if (!entry || entry.profile?.status === 'suspended') return null;
  return { userId: claims.userId, entry };
}

function resolveAdminSession(req, secrets) {
  const cookies = parseCookies(req);
  const token = cookies[ADMIN_COOKIE];
  const claims = verifySessionToken(token, secrets.sessionSecret);
  if (!claims || claims.scope !== 'admin') return null;
  if (claims.loginId !== secrets.adminAuth?.loginId) return null;
  return claims;
}

function mergeSecretString(incoming, existing) {
  const val = String(incoming ?? '').trim();
  if (!val) return '';
  if (val.startsWith('••••••')) return existing || '';
  return val;
}

function stripPrivateVaultForAdmin(vault = {}) {
  const safe = {};
  Object.entries(vault).forEach(([id, entry]) => {
    if (!entry?.profile) return;
    const { passwordHash: _p, ...safeProfile } = entry.profile;
    safe[id] = {
      ...entry,
      profile: safeProfile,
    };
  });
  return safe;
}

export async function handleApiRequest(req, res) {
  const urlObj = new URL(req.url || '/', 'http://localhost');
  const pathname = urlObj.pathname;
  const method = (req.method || 'GET').toUpperCase();

  if (!pathname.startsWith('/api/')) return false;

  const store = getStore();
  const secrets = getSecrets();
  const clientIp = getClientIp(req);

  try {
    // ------------------------------------------------------------------
    // 1. HEALTH CHECK & SAFE PUBLIC BOOTSTRAP
    // ------------------------------------------------------------------
    if (pathname === '/api/health' && method === 'GET') {
      return sendJson(res, 200, { ok: true, service: 'thatsfitess-api', time: new Date().toISOString() });
    }

    if (pathname === '/api/bootstrap' && method === 'GET') {
      const currentAuth = resolveUserSession(req, secrets, store);
      const safePublic = {
        siteSettings: store.siteSettings,
        seoSettings: store.seoSettings,
        customExercises: store.customExercises,
        disabledExerciseIds: store.disabledExerciseIds,
        exerciseOverrides: store.exerciseOverrides,
        customFoods: store.customFoods,
        disabledFoodIds: store.disabledFoodIds,
        foodOverrides: store.foodOverrides,
        customBlogPosts: store.customBlogPosts,
        disabledBlogIds: store.disabledBlogIds,
        blogOverrides: store.blogOverrides,
        managedPlans: store.managedPlans,
        shopProducts: store.shopProducts,
        integrations: sanitizeIntegrationsForPublic(secrets),
        leaderboard: buildTopHealthLeaderboard(
          stripPrivateVaultForAdmin(store.vault),
          currentAuth?.entry || null,
          10
        ),
      };
      return sendJson(res, 200, { ok: true, data: safePublic });
    }

    // ------------------------------------------------------------------
    // 2. USER OTP AUTHENTICATION (Compulsory Phone + Email — NO DEMO OTP)
    // ------------------------------------------------------------------
    if (pathname === '/api/auth/me' && method === 'GET') {
      const auth = resolveUserSession(req, secrets, store);
      if (!auth) {
        return sendJson(res, 200, { ok: true, authenticated: false, userEntry: null });
      }
      const userId = auth.userId;
      const myTickets = (store.supportTickets || []).filter(
        (tk) => tk.userId === userId || (auth.entry.profile?.email && tk.userEmail === auth.entry.profile.email)
      );
      return sendJson(res, 200, {
        ok: true,
        authenticated: true,
        userEntry: auth.entry,
        supportTickets: myTickets,
      });
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      return sendJson(
        res,
        200,
        { ok: true },
        [serializeCookie(USER_COOKIE, '', 0, true)]
      );
    }

    if (pathname === '/api/auth/otp/request' && method === 'POST') {
      const body = await readJsonBody(req);
      const mode = body.mode === 'login' ? 'login' : 'register';
      const fullName = String(body.fullName || '').trim();
      const rawPhone = String(body.phone || '').trim();
      const phoneDigits = normalizePhone(rawPhone);
      const cleanEmail = normalizeEmail(body.email || '');

      if (phoneDigits.length < 7 || phoneDigits.length > 16) {
        return sendJson(res, 400, {
          ok: false,
          error: 'Valid phone number is compulsory for SMS OTP verification.',
        });
      }
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return sendJson(res, 400, {
          ok: false,
          error: 'Valid email address is compulsory for Email OTP verification.',
        });
      }
      if (mode === 'register' && fullName.length < 2) {
        return sendJson(res, 400, {
          ok: false,
          error: 'Full name is required when registering a new Vault account.',
        });
      }

      const limitKey = `${clientIp}:${cleanEmail}:${phoneDigits}`;
      const rl = checkRateLimit('otp_req', limitKey, 5, 10 * 60 * 1000);
      if (!rl.allowed) {
        return sendJson(res, 429, {
          ok: false,
          error: `Too many OTP requests. Please wait ${rl.retryAfterSec}s before trying again.`,
        });
      }

      const existingEntries = Object.entries(store.vault || {});
      const matchedByEmail = existingEntries.find(
        ([, e]) => normalizeEmail(e?.profile?.email) === cleanEmail
      );
      const matchedByPhone = existingEntries.find(
        ([, e]) => normalizePhone(e?.profile?.phone) === phoneDigits
      );

      if (mode === 'register') {
        if (matchedByEmail || matchedByPhone) {
          return sendJson(res, 409, {
            ok: false,
            error: 'An account with this phone number or email already exists. Switch to Login with OTP.',
          });
        }
      } else {
        if (!matchedByEmail || !matchedByPhone || matchedByEmail[0] !== matchedByPhone[0]) {
          return sendJson(res, 404, {
            ok: false,
            error: 'No matching account found for both this Phone Number and Email Address. Register first if you are new.',
          });
        }
        if (matchedByEmail[1].profile?.status === 'suspended') {
          return sendJson(res, 403, {
            ok: false,
            error: 'This Vault account is suspended. Contact platform support.',
          });
        }
      }

      // Check resend cooldown (30 seconds)
      const challengeKey = `${mode}:${phoneDigits}:${cleanEmail}`;
      const prevChallenge = secrets.otpChallenges?.[challengeKey];
      if (prevChallenge && Date.now() - Number(prevChallenge.sentAt || 0) < 30 * 1000) {
        const waitSec = Math.ceil((30 * 1000 - (Date.now() - Number(prevChallenge.sentAt))) / 1000);
        return sendJson(res, 429, {
          ok: false,
          error: `Please wait ${waitSec}s before requesting another OTP.`,
        });
      }

      const otp = generateOtpCode();
      const otpSalt = crypto.randomBytes(16).toString('hex');
      const otpHash = hashOtpSecret(otp, otpSalt);

      recordRateHit('otp_req', limitKey, 10 * 60 * 1000);

      const dispatchResult = await dispatchDualOtp({
        phone: rawPhone,
        email: cleanEmail,
        otp,
        purpose: mode,
        secrets,
      });

      if (!dispatchResult.ok) {
        return sendJson(res, 503, {
          ok: false,
          code: dispatchResult.code || 'OTP_GATEWAY_ERROR',
          error: dispatchResult.error,
        });
      }

      secrets.otpChallenges[challengeKey] = {
        mode,
        fullName,
        rawPhone,
        phoneDigits,
        cleanEmail,
        targetUserId: matchedByEmail ? matchedByEmail[0] : null,
        otpSalt,
        otpHash,
        attempts: 0,
        sentAt: Date.now(),
        expiresAt: Date.now() + 5 * 60 * 1000,
      };
      saveSecrets(secrets);

      recordAudit(store, cleanEmail, 'OTP_DISPATCHED', `${mode.toUpperCase()} OTP sent to ${rawPhone} & ${cleanEmail}`);
      saveStore(store);

      // Strictly NEVER echo the OTP code back in response!
      return sendJson(res, 200, {
        ok: true,
        expiresInSec: 300,
        message: `6-digit security OTP sent to ${rawPhone} and ${cleanEmail}. Check your SMS inbox and Email inbox.`,
      });
    }

    if (pathname === '/api/auth/otp/verify' && method === 'POST') {
      const body = await readJsonBody(req);
      const mode = body.mode === 'login' ? 'login' : 'register';
      const phoneDigits = normalizePhone(body.phone || '');
      const cleanEmail = normalizeEmail(body.email || '');
      const cleanOtp = String(body.otp || '').replace(/\D/g, '');
      const startingWeight = Math.max(25, Math.min(280, parseFloat(body.startingWeight) || 75.0));

      const challengeKey = `${mode}:${phoneDigits}:${cleanEmail}`;
      const challenge = secrets.otpChallenges?.[challengeKey];

      if (!challenge) {
        return sendJson(res, 400, {
          ok: false,
          error: 'No active OTP challenge found. Request a fresh 6-digit OTP first.',
        });
      }
      if (Date.now() > Number(challenge.expiresAt)) {
        delete secrets.otpChallenges[challengeKey];
        saveSecrets(secrets);
        return sendJson(res, 400, {
          ok: false,
          error: 'This OTP has expired (5-minute limit). Request a new OTP code.',
        });
      }
      if (challenge.attempts >= 5) {
        delete secrets.otpChallenges[challengeKey];
        saveSecrets(secrets);
        return sendJson(res, 429, {
          ok: false,
          error: 'Maximum failed OTP attempts exceeded. Request a new code.',
        });
      }
      if (!verifyOtpSecret(cleanOtp, challenge.otpSalt, challenge.otpHash)) {
        challenge.attempts += 1;
        saveSecrets(secrets);
        return sendJson(res, 401, {
          ok: false,
          error: `Incorrect 6-digit OTP (${Math.max(0, 5 - challenge.attempts)} attempts remaining).`,
        });
      }

      // Single-use OTP verified cleanly -> destroy challenge
      delete secrets.otpChallenges[challengeKey];
      saveSecrets(secrets);

      let targetUserId = challenge.targetUserId;
      let userEntry;

      if (mode === 'register' || !targetUserId || !store.vault[targetUserId]) {
        targetUserId = `vault_${crypto.randomBytes(6).toString('hex')}`;
        const todayStr = new Date().toISOString().slice(0, 10);
        userEntry = {
          profile: {
            id: targetUserId,
            name: challenge.fullName || cleanEmail.split('@')[0],
            email: cleanEmail,
            phone: challenge.rawPhone,
            role: 'member',
            status: 'active',
            currentWeight: startingWeight,
            targetWeight: Math.round(startingWeight * 0.95 * 10) / 10,
            startWeight: startingWeight,
            height: 175,
            age: 26,
            gender: 'male',
            unit: 'kg',
            goal: 'fat_loss',
            bodyFat: 18.0,
            dailyCalorieTarget: 2200,
            dailyWorkoutTargetMin: 45,
            dailyWaterTargetLiters: 3.5,
            isLoggedIn: true,
            hasPaidPlan: false,
            planBillingCycle: null,
            memberTier: 'Free Starter',
            loginMethod: 'dual_otp',
            specialty: 'Verified Vault Athlete',
            activePlan: null,
            bodyFatHistory: [
              { date: todayStr, bodyFat: 18.0, method: 'manual', note: 'Initial baseline' },
            ],
            verifiedPhoneAt: new Date().toISOString(),
            verifiedEmailAt: new Date().toISOString(),
          },
          weightHistory: [
            { date: todayStr, weight: startingWeight, note: 'Initial registration weigh-in' },
          ],
          loggedWorkouts: [],
          loggedMeals: [],
          snoozeUntil: null,
        };
        store.vault[targetUserId] = userEntry;
        recordAudit(store, cleanEmail, 'USER_REGISTERED', `Registered verified account ${targetUserId} (${cleanEmail} / ${challenge.rawPhone})`);
      } else {
        userEntry = store.vault[targetUserId];
        userEntry.profile = {
          ...userEntry.profile,
          isLoggedIn: true,
          lastLoginAt: new Date().toISOString(),
        };
        recordAudit(store, cleanEmail, 'USER_LOGGED_IN', `Verified dual OTP login for ${targetUserId}`);
      }

      saveStore(store);

      const sessionToken = signSessionToken(
        { scope: 'user', userId: targetUserId, email: cleanEmail },
        secrets.sessionSecret,
        7 * 24 * 3600 * 1000
      );

      return sendJson(
        res,
        200,
        {
          ok: true,
          userEntry,
        },
        [serializeCookie(USER_COOKIE, sessionToken, 7 * 24 * 3600)]
      );
    }

    // ------------------------------------------------------------------
    // 3. AUTHENTICATED USER VAULT SYNC & SUPPORT SUBMISSION
    // ------------------------------------------------------------------
    if (pathname === '/api/user/sync' && method === 'PUT') {
      const auth = resolveUserSession(req, secrets, store);
      if (!auth) {
        return sendJson(res, 401, { ok: false, error: 'Sign in with OTP to sync your private Vault.' });
      }
      const body = await readJsonBody(req);
      const existing = auth.entry;
      const incomingProfile = body.profile || {};
      // Prevent self-escalation of privilege / billing fields via client sync
      const {
        id: _id,
        role: _role,
        status: _status,
        hasPaidPlan: _paid,
        planBillingCycle: _cycle,
        memberTier: _tier,
        ...safeProfileUpdates
      } = incomingProfile;

      store.vault[auth.userId] = {
        ...existing,
        profile: {
          ...existing.profile,
          ...safeProfileUpdates,
        },
        weightHistory: Array.isArray(body.weightHistory) ? body.weightHistory : existing.weightHistory,
        loggedWorkouts: Array.isArray(body.loggedWorkouts) ? body.loggedWorkouts : existing.loggedWorkouts,
        loggedMeals: Array.isArray(body.loggedMeals) ? body.loggedMeals : existing.loggedMeals,
        snoozeUntil: body.snoozeUntil !== undefined ? body.snoozeUntil : existing.snoozeUntil,
      };
      saveStore(store);
      return sendJson(res, 200, { ok: true, userEntry: store.vault[auth.userId] });
    }

    if (pathname === '/api/support/tickets' && method === 'POST') {
      const auth = resolveUserSession(req, secrets, store);
      const body = await readJsonBody(req);
      const newTicket = {
        id: `SUP-${Math.floor(1000 + Math.random() * 8999)}`,
        userId: auth?.userId || 'guest',
        userName: String(body.userName || auth?.entry?.profile?.name || 'Athlete Guest').slice(0, 80),
        userEmail: String(body.userEmail || auth?.entry?.profile?.email || 'guest@thatsfitess.app').slice(0, 120),
        category: String(body.category || 'General Support').slice(0, 60),
        subject: String(body.subject || 'Support Request').slice(0, 160),
        message: String(body.message || '').slice(0, 1500),
        status: 'Open',
        adminReply: '',
        createdAt: new Date().toISOString().slice(0, 10),
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      if (!newTicket.message.trim()) {
        return sendJson(res, 400, { ok: false, error: 'Support message cannot be empty.' });
      }
      store.supportTickets = [newTicket, ...(store.supportTickets || [])];
      recordAudit(store, newTicket.userEmail, 'SUPPORT_CREATED', `Created support ticket ${newTicket.id}: ${newTicket.subject}`);
      saveStore(store);
      return sendJson(res, 201, { ok: true, ticket: newTicket });
    }

    // ------------------------------------------------------------------
    // 4. PAYMENT ORDERS & VERIFICATION (API-DRIVEN ₹249/YR SINGLE PLAN)
    // ------------------------------------------------------------------
    if (pathname === '/api/payments/methods' && method === 'GET') {
      return sendJson(res, 200, { ok: true, ...sanitizeIntegrationsForPublic(secrets).payments });
    }

    if (pathname === '/api/payments/create-order' && method === 'POST') {
      const auth = resolveUserSession(req, secrets, store);
      if (!auth) {
        return sendJson(res, 401, {
          ok: false,
          error: 'Verify your Phone & Email OTP in Vault first so your ₹249/yr subscription links directly to your account.',
        });
      }
      const body = await readJsonBody(req);
      const provider = String(body.provider || 'razorpay');
      const promoCodeInput = String(body.promoCode || '').trim().toUpperCase();
      const baseAmount = 249;
      const gatewayCfg = store.siteSettings?.paymentGateway || {};
      const validPromo = String(gatewayCfg.promoCode || 'THATSFITESS20').toUpperCase();
      const discountPct = promoCodeInput && promoCodeInput === validPromo
        ? Math.min(90, Math.max(0, Number(gatewayCfg.promoDiscountPercent || 20)))
        : 0;
      const finalAmount = Math.max(1, Math.round(baseAmount * (1 - discountPct / 100)));

      try {
        const order = await createPaymentOrder({
          provider,
          amountINR: finalAmount,
          user: {
            id: auth?.userId || 'guest',
            email: auth?.entry?.profile?.email || body.email || '',
            phone: auth?.entry?.profile?.phone || body.phone || '',
            originUrl: req.headers?.origin || 'http://localhost:3000',
          },
          secrets,
        });
        return sendJson(res, 200, {
          ok: true,
          order,
          discountApplied: discountPct,
          finalAmountINR: finalAmount,
        });
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err.message || 'Could not initialize payment order.' });
      }
    }

    if (pathname === '/api/payments/verify' && method === 'POST') {
      const auth = resolveUserSession(req, secrets, store);
      const body = await readJsonBody(req);
      const provider = String(body.provider || 'razorpay');
      const verification = await verifyPaymentOrder({
        provider,
        payload: body,
        secrets,
      });

      if (!verification.verified) {
        return sendJson(res, 400, { ok: false, error: verification.error || 'Payment verification failed.' });
      }

      if (!auth) {
        return sendJson(res, 401, {
          ok: false,
          error: 'Please verify your Phone & Email OTP inside Athlete Vault before completing payment so your yearly plan stays safely bound to your account.',
        });
      }
      const targetUserId = auth.userId;
      const targetEntry = store.vault?.[targetUserId] || null;
      const amountINR = Math.max(1, Number(body.amountINR) || 249);

      const trx = {
        id: `TRX-${Math.floor(10000 + Math.random() * 89999)}`,
        userId: targetUserId || 'guest',
        userName: targetEntry?.profile?.name || body.userName || 'ThatsFitess Athlete',
        userEmail: targetEntry?.profile?.email || body.email || 'vault@thatsfitess.app',
        itemType: 'plan',
        itemId: body.planId || 'all-access-yearly',
        itemName: `${body.planTitle || 'ThatsFitess All-Access Yearly Pass'} (${provider.toUpperCase()})`,
        tierGranted: 'All-Access Pro',
        billingCycle: 'yearly',
        amountINR,
        discountApplied: Number(body.discountPercent || 0),
        method: `${provider.toUpperCase()} (${verification.reference})`,
        status: verification.status,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      store.paymentTransactions = [trx, ...(store.paymentTransactions || [])];

      if (verification.status === 'Completed' && targetEntry) {
        targetEntry.profile = {
          ...targetEntry.profile,
          hasPaidPlan: true,
          planBillingCycle: 'yearly',
          memberTier: 'All-Access Pro',
          activePlan: {
            ...(body.activePlan || { id: 'all-access-30', title: 'ThatsFitess All-Access Protocol', durationDays: 30 }),
            startDate: new Date().toISOString().slice(0, 10),
            currentDay: 1,
          },
        };
      }

      recordAudit(
        store,
        trx.userEmail,
        'PAYMENT_PROCESSED',
        `${provider} ${verification.status} (₹${amountINR}) ref ${verification.reference}`
      );
      saveStore(store);

      return sendJson(res, 200, {
        ok: true,
        status: verification.status,
        pendingReview: Boolean(verification.pendingReview),
        transaction: trx,
        userEntry: targetEntry || null,
      });
    }

    // ------------------------------------------------------------------
    // 5. SECURE SINGLE-ADMIN LOGIN, SESSION & ROTATION
    // ------------------------------------------------------------------
    if (pathname === '/api/admin/session' && method === 'GET') {
      const admin = resolveAdminSession(req, secrets);
      if (!admin) return sendJson(res, 200, { ok: true, session: null });
      return sendJson(res, 200, {
        ok: true,
        session: {
          loginId: admin.loginId,
          name: secrets.adminAuth?.name || 'ThatsFitess Super Admin',
          role: 'admin',
          loggedInAt: new Date(admin.iat).toISOString(),
        },
      });
    }

    if (pathname === '/api/admin/login' && method === 'POST') {
      const rl = checkRateLimit('admin_login', clientIp, 5, 15 * 60 * 1000);
      if (!rl.allowed) {
        return sendJson(res, 429, {
          ok: false,
          error: `Too many failed admin attempts. Locked for ${rl.retryAfterSec}s.`,
        });
      }

      const body = await readJsonBody(req);
      const loginIdInput = String(body.loginId || body.email || '').trim();
      const passwordInput = String(body.password || '');

      const storedId = String(secrets.adminAuth?.loginId || '');
      const idMatches =
        loginIdInput.length > 0 &&
        storedId.length > 0 &&
        loginIdInput.length === storedId.length &&
        crypto.timingSafeEqual(Buffer.from(loginIdInput), Buffer.from(storedId));

      const passMatches = verifyPassword(passwordInput, secrets.adminAuth?.passwordHash);

      if (!idMatches || !passMatches) {
        recordRateHit('admin_login', clientIp, 15 * 60 * 1000);
        recordAudit(store, loginIdInput || 'unknown', 'ADMIN_LOGIN_FAILED', `Failed /admin login from ${clientIp}`);
        saveStore(store);
        return sendJson(res, 401, {
          ok: false,
          error: 'Invalid Administrator Login ID or Password.',
        });
      }

      resetRateLimit('admin_login', clientIp);
      const sessionPayload = {
        scope: 'admin',
        loginId: storedId,
        name: secrets.adminAuth?.name || 'ThatsFitess Super Admin',
      };
      const token = signSessionToken(sessionPayload, secrets.sessionSecret, 12 * 3600 * 1000);

      recordAudit(store, storedId, 'ADMIN_LOGIN_SUCCESS', `Admin authenticated from ${clientIp}`);
      saveStore(store);

      return sendJson(
        res,
        200,
        {
          ok: true,
          session: {
            loginId: storedId,
            name: sessionPayload.name,
            role: 'admin',
            loggedInAt: new Date().toISOString(),
          },
        },
        [serializeCookie(ADMIN_COOKIE, token, 12 * 3600)]
      );
    }

    if (pathname === '/api/admin/logout' && method === 'POST') {
      return sendJson(res, 200, { ok: true }, [serializeCookie(ADMIN_COOKIE, '', 0, true)]);
    }

    // ------------------------------------------------------------------
    // 6. AUTHENTICATED ADMIN OPERATIONS CRUD (/api/admin/*)
    // ------------------------------------------------------------------
    if (pathname.startsWith('/api/admin/')) {
      const admin = resolveAdminSession(req, secrets);
      if (!admin) {
        return sendJson(res, 401, { ok: false, error: 'Unauthorized administrator session.' });
      }

      if (pathname === '/api/admin/state' && method === 'GET') {
        return sendJson(res, 200, {
          ok: true,
          data: {
            siteSettings: store.siteSettings,
            seoSettings: store.seoSettings,
            customExercises: store.customExercises,
            disabledExerciseIds: store.disabledExerciseIds,
            exerciseOverrides: store.exerciseOverrides,
            customFoods: store.customFoods,
            disabledFoodIds: store.disabledFoodIds,
            foodOverrides: store.foodOverrides,
            customBlogPosts: store.customBlogPosts,
            disabledBlogIds: store.disabledBlogIds,
            blogOverrides: store.blogOverrides,
            managedPlans: store.managedPlans,
            shopProducts: store.shopProducts,
            paymentTransactions: store.paymentTransactions,
            supportTickets: store.supportTickets,
            profilesVault: stripPrivateVaultForAdmin(store.vault),
            integrations: maskIntegrationsForAdmin(secrets),
            auditLogs: store.auditLogs || [],
            adminAccount: {
              loginId: secrets.adminAuth?.loginId,
              name: secrets.adminAuth?.name,
              updatedAt: secrets.adminAuth?.updatedAt,
            },
          },
        });
      }

      if (pathname === '/api/admin/settings' && method === 'PUT') {
        const body = await readJsonBody(req);
        const { adminPasscode: _drop, ...safeSiteUpdates } = body;
        store.siteSettings = {
          ...store.siteSettings,
          ...safeSiteUpdates,
          socialLinks: {
            ...(store.siteSettings?.socialLinks || {}),
            ...(safeSiteUpdates.socialLinks || {}),
          },
          paymentGateway: {
            ...(store.siteSettings?.paymentGateway || {}),
            ...(safeSiteUpdates.paymentGateway || {}),
          },
        };
        recordAudit(store, admin.loginId, 'SITE_SETTINGS_UPDATED', 'Updated site branding/features/settings');
        saveStore(store);
        return sendJson(res, 200, { ok: true, siteSettings: store.siteSettings });
      }

      if (pathname === '/api/admin/seo' && method === 'PUT') {
        const body = await readJsonBody(req);
        if (body.pageKey && body.partial) {
          store.seoSettings = {
            ...store.seoSettings,
            [body.pageKey]: {
              ...(store.seoSettings[body.pageKey] || INITIAL_SEO_SETTINGS[body.pageKey] || INITIAL_SEO_SETTINGS.home),
              ...body.partial,
            },
          };
        } else if (body.seoSettings && typeof body.seoSettings === 'object') {
          store.seoSettings = body.seoSettings;
        }
        recordAudit(store, admin.loginId, 'SEO_UPDATED', `Updated SEO for ${body.pageKey || 'all pages'}`);
        saveStore(store);
        return sendJson(res, 200, { ok: true, seoSettings: store.seoSettings });
      }

      if (pathname === '/api/admin/integrations' && method === 'PUT') {
        const body = await readJsonBody(req);
        const curPay = secrets.integrations.payments;
        const incPay = body.payments || {};

        if (incPay.razorpay) {
          curPay.razorpay = {
            enabled: Boolean(incPay.razorpay.enabled),
            keyId: String(incPay.razorpay.keyId ?? curPay.razorpay.keyId ?? '').trim(),
            keySecret: mergeSecretString(incPay.razorpay.keySecret, curPay.razorpay.keySecret),
            webhookSecret: mergeSecretString(incPay.razorpay.webhookSecret, curPay.razorpay.webhookSecret),
            testMode: Boolean(incPay.razorpay.testMode),
          };
        }
        if (incPay.stripe) {
          curPay.stripe = {
            enabled: Boolean(incPay.stripe.enabled),
            publishableKey: String(incPay.stripe.publishableKey ?? curPay.stripe.publishableKey ?? '').trim(),
            secretKey: mergeSecretString(incPay.stripe.secretKey, curPay.stripe.secretKey),
            webhookSecret: mergeSecretString(incPay.stripe.webhookSecret, curPay.stripe.webhookSecret),
          };
        }
        if (incPay.cashfree) {
          curPay.cashfree = {
            enabled: Boolean(incPay.cashfree.enabled),
            appId: String(incPay.cashfree.appId ?? curPay.cashfree.appId ?? '').trim(),
            secretKey: mergeSecretString(incPay.cashfree.secretKey, curPay.cashfree.secretKey),
            mode: incPay.cashfree.mode || 'sandbox',
          };
        }
        if (incPay.phonepe) {
          curPay.phonepe = {
            enabled: Boolean(incPay.phonepe.enabled),
            merchantId: String(incPay.phonepe.merchantId ?? curPay.phonepe.merchantId ?? '').trim(),
            saltKey: mergeSecretString(incPay.phonepe.saltKey, curPay.phonepe.saltKey),
            saltIndex: String(incPay.phonepe.saltIndex || '1').trim(),
            mode: incPay.phonepe.mode || 'sandbox',
          };
        }
        if (incPay.upiDirect) {
          curPay.upiDirect = {
            enabled: Boolean(incPay.upiDirect.enabled),
            upiId: String(incPay.upiDirect.upiId ?? curPay.upiDirect.upiId ?? '').trim(),
            merchantName: String(incPay.upiDirect.merchantName || 'ThatsFitess').trim(),
          };
          store.siteSettings.paymentGateway.upiId = curPay.upiDirect.upiId;
        }

        const curOtp = secrets.integrations.otpDelivery;
        const incOtp = body.otpDelivery || {};
        if (incOtp.email) {
          curOtp.email = {
            enabled: Boolean(incOtp.email.enabled),
            provider: incOtp.email.provider || 'resend',
            apiKey: mergeSecretString(incOtp.email.apiKey, curOtp.email.apiKey),
            fromEmail: String(incOtp.email.fromEmail || 'security@thatsfitess.app').trim(),
            fromName: String(incOtp.email.fromName || 'ThatsFitess Verification').trim(),
            webhookUrl: String(incOtp.email.webhookUrl || '').trim(),
          };
        }
        if (incOtp.sms) {
          curOtp.sms = {
            enabled: Boolean(incOtp.sms.enabled),
            provider: incOtp.sms.provider || 'twilio',
            accountSid: String(incOtp.sms.accountSid || '').trim(),
            apiKey: mergeSecretString(incOtp.sms.apiKey, curOtp.sms.apiKey),
            senderId: String(incOtp.sms.senderId || 'THATSF').trim(),
            templateId: String(incOtp.sms.templateId || '').trim(),
            webhookUrl: String(incOtp.sms.webhookUrl || '').trim(),
          };
        }

        saveSecrets(secrets);
        recordAudit(store, admin.loginId, 'INTEGRATIONS_UPDATED', 'Updated payment gateways & OTP provider API configuration');
        saveStore(store);

        return sendJson(res, 200, {
          ok: true,
          integrations: maskIntegrationsForAdmin(secrets),
          publicIntegrations: sanitizeIntegrationsForPublic(secrets),
        });
      }

      if (pathname === '/api/admin/integrations/test-otp' && method === 'POST') {
        const body = await readJsonBody(req);
        const testPhone = String(body.phone || '').trim();
        const testEmail = String(body.email || '').trim();
        if (!testPhone || !testEmail) {
          return sendJson(res, 400, { ok: false, error: 'Provide both test Phone and Email to verify delivery.' });
        }
        const testCode = generateOtpCode();
        const result = await dispatchDualOtp({
          phone: testPhone,
          email: testEmail,
          otp: testCode,
          purpose: 'login',
          secrets,
        });
        return sendJson(res, result.ok ? 200 : 400, result);
      }

      if (pathname === '/api/admin/security/rotate' && method === 'POST') {
        const body = await readJsonBody(req);
        const currentPassword = String(body.currentPassword || '');
        const newLoginId = String(body.newLoginId || '').trim();
        const newPassword = String(body.newPassword || '');

        if (!verifyPassword(currentPassword, secrets.adminAuth.passwordHash)) {
          return sendJson(res, 401, { ok: false, error: 'Current Admin Password is incorrect.' });
        }
        if (newLoginId.length < 5) {
          return sendJson(res, 400, { ok: false, error: 'New Admin Login ID must be at least 5 characters.' });
        }
        if (newPassword.length < 10) {
          return sendJson(res, 400, { ok: false, error: 'New Admin Password must be at least 10 characters long.' });
        }

        secrets.adminAuth = {
          ...secrets.adminAuth,
          loginId: newLoginId,
          passwordHash: hashPassword(newPassword),
          updatedAt: new Date().toISOString(),
        };
        saveSecrets(secrets);

        const token = signSessionToken(
          { scope: 'admin', loginId: newLoginId, name: secrets.adminAuth.name },
          secrets.sessionSecret,
          12 * 3600 * 1000
        );
        recordAudit(store, newLoginId, 'ADMIN_CREDENTIAL_ROTATED', 'Rotated Administrator Login ID & salted scrypt password');
        saveStore(store);

        return sendJson(
          res,
          200,
          { ok: true, loginId: newLoginId },
          [serializeCookie(ADMIN_COOKIE, token, 12 * 3600)]
        );
      }

      // Users Vault CRUD
      if (pathname === '/api/admin/users' && method === 'PUT') {
        const body = await readJsonBody(req);
        if (body.vault && typeof body.vault === 'object') {
          store.vault = body.vault;
          recordAudit(store, admin.loginId, 'VAULT_SYNCED', `Updated Vault user records (${Object.keys(body.vault).length} users)`);
          saveStore(store);
        }
        return sendJson(res, 200, { ok: true, profilesVault: stripPrivateVaultForAdmin(store.vault) });
      }

      // Catalogs / Plans / Shop / Payments / Support bulk sync
      if (pathname === '/api/admin/sync' && method === 'PUT') {
        const body = await readJsonBody(req);
        const allowedKeys = [
          'customExercises',
          'disabledExerciseIds',
          'exerciseOverrides',
          'customFoods',
          'disabledFoodIds',
          'foodOverrides',
          'customBlogPosts',
          'disabledBlogIds',
          'blogOverrides',
          'managedPlans',
          'shopProducts',
          'paymentTransactions',
          'supportTickets',
        ];
        let changed = [];
        for (const k of allowedKeys) {
          if (body[k] !== undefined) {
            store[k] = k === 'managedPlans' ? decoratePlansWithPricing(body[k]) : body[k];
            changed.push(k);
          }
        }
        if (changed.length > 0) {
          recordAudit(store, admin.loginId, 'CATALOG_UPDATED', `Updated ${changed.join(', ')}`);
          saveStore(store);
        }
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/admin/export' && method === 'GET') {
        return sendJson(res, 200, {
          ok: true,
          exportedAt: new Date().toISOString(),
          store: {
            ...store,
            vault: stripPrivateVaultForAdmin(store.vault),
          },
        });
      }

      if (pathname === '/api/admin/import' && method === 'POST') {
        const body = await readJsonBody(req);
        const imported = body.store || body;
        const defaults = buildDefaultStore();
        const { adminPasscode: _drop, ...safeImportedSite } = imported.siteSettings || {};
        const nextStore = {
          ...defaults,
          ...store,
          ...imported,
          siteSettings: {
            ...INITIAL_SITE_SETTINGS,
            ...safeImportedSite,
          },
          managedPlans: decoratePlansWithPricing(imported.managedPlans || defaults.managedPlans),
        };
        recordAudit(store, admin.loginId, 'BACKUP_IMPORTED', 'Imported full platform backup snapshot');
        nextStore.auditLogs = store.auditLogs;
        saveStore(nextStore);
        return sendJson(res, 200, { ok: true, data: nextStore });
      }

      if (pathname === '/api/admin/reset' && method === 'POST') {
        const fresh = buildDefaultStore();
        recordAudit(fresh, admin.loginId, 'PLATFORM_RESET', 'Reset platform data to factory defaults (secrets & integrations preserved)');
        saveStore(fresh);
        return sendJson(res, 200, { ok: true, data: fresh });
      }

      return sendJson(res, 404, { ok: false, error: 'Unknown admin API endpoint.' });
    }

    return sendJson(res, 404, { ok: false, error: 'Unknown API endpoint.' });
  } catch (err) {
    return sendJson(res, 500, { ok: false, error: err?.message || 'Internal server error' });
  }
}
