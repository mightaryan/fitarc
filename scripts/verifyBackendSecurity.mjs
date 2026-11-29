import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'thatsfitess-sec-test-'));
process.env.THATSFITESS_DATA_DIR = path.join(tempRoot, 'data');
process.env.THATSFITESS_ADMIN_CRED_PATH = path.join(tempRoot, 'ADMIN_CREDENTIALS.txt');

const { handleApiRequest } = await import('../server/apiHandler.mjs');

async function startServer(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function apiCall(baseUrl, pathname, { method = 'GET', body = null, cookie = '' } = {}) {
  const headers = {};
  if (body !== null) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;

  const resp = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });

  const setCookies = typeof resp.headers.getSetCookie === 'function'
    ? resp.headers.getSetCookie()
    : (resp.headers.get('set-cookie') ? [resp.headers.get('set-cookie')] : []);

  const cookieMap = {};
  for (const rawCookie of setCookies) {
    const firstPair = String(rawCookie).split(';')[0];
    const eqIdx = firstPair.indexOf('=');
    if (eqIdx > 0) {
      cookieMap[firstPair.slice(0, eqIdx).trim()] = firstPair.slice(eqIdx + 1).trim();
    }
  }

  const data = await resp.json().catch(() => ({}));
  return { status: resp.status, data, cookieMap, rawHeaders: resp.headers };
}

function formatCookieHeader(jar) {
  return Object.entries(jar)
    .filter(([, val]) => Boolean(val))
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

const capturedHooks = { email: [], sms: [] };

const webhookSrv = await startServer((req, res) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const payload = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    if (req.url === '/email') capturedHooks.email.push(payload);
    if (req.url === '/sms') capturedHooks.sms.push(payload);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
  });
});

const apiSrv = await startServer(async (req, res) => {
  const handled = await handleApiRequest(req, res);
  if (handled === false && !res.writableEnded) {
    res.writeHead(404);
    res.end('Not found');
  }
});

try {
  console.log('1. Testing cold boot, zero secret leaks & default unauthenticated lockdown...');
  const boot1 = await apiCall(apiSrv.baseUrl, '/api/bootstrap');
  assert.equal(boot1.status, 200);
  assert.equal('adminPasscode' in (boot1.data.data?.siteSettings || {}), false);
  assert.equal(Array.isArray(boot1.data.data?.leaderboard?.top10), true);
  assert.equal(boot1.data.data?.integrations?.otpChannels?.emailConfigured, false);
  assert.equal(boot1.data.data?.integrations?.otpChannels?.smsConfigured, false);
  assert.equal(JSON.stringify(boot1.data).includes('ADMIN_PASSWORD'), false);

  const unauthAdminState = await apiCall(apiSrv.baseUrl, '/api/admin/state');
  assert.equal(unauthAdminState.status, 401);

  const unauthUserSync = await apiCall(apiSrv.baseUrl, '/api/user/sync', {
    method: 'PUT',
    body: { profile: { name: 'Attacker' } },
  });
  assert.equal(unauthUserSync.status, 401);

  const unauthPay = await apiCall(apiSrv.baseUrl, '/api/payments/create-order', {
    method: 'POST',
    body: { provider: 'upiDirect' },
  });
  assert.equal(unauthPay.status, 401);

  console.log('2. Testing rejection of demo admin creds & OTP bypass before keys are saved...');
  const badAdmin = await apiCall(apiSrv.baseUrl, '/api/admin/login', {
    method: 'POST',
    body: { loginId: 'admin@thatsfitess.app', password: 'ThatsFitess@2026' },
  });
  assert.equal(badAdmin.status, 401);

  const noGatewayOtp = await apiCall(apiSrv.baseUrl, '/api/auth/otp/request', {
    method: 'POST',
    body: {
      mode: 'register',
      fullName: 'Test Athlete',
      phone: '+91 9876500001',
      email: 'athlete@example.com',
    },
  });
  assert.equal(noGatewayOtp.status, 503);
  assert.equal(noGatewayOtp.data.code, 'OTP_GATEWAY_NOT_CONFIGURED');

  console.log('3. Authenticating with single generated Admin Login ID + Password...');
  const credText = fs.readFileSync(process.env.THATSFITESS_ADMIN_CRED_PATH, 'utf8');
  const loginIdMatch = credText.match(/ADMIN_LOGIN_ID=(.+)/);
  const passwordMatch = credText.match(/ADMIN_PASSWORD=(.+)/);
  assert.ok(loginIdMatch && passwordMatch, 'Generated ADMIN_CREDENTIALS.txt missing');
  const genId = loginIdMatch[1].trim();
  const genPass = passwordMatch[1].trim();
  assert.ok(genId.startsWith('TF-ADM-'), `Unexpected admin ID prefix: ${genId}`);
  assert.ok(genPass.length >= 16, 'Generated password too short');

  const adminJar = {};
  const goodAdmin = await apiCall(apiSrv.baseUrl, '/api/admin/login', {
    method: 'POST',
    body: { loginId: genId, password: genPass },
  });
  assert.equal(goodAdmin.status, 200);
  Object.assign(adminJar, goodAdmin.cookieMap);
  assert.ok(adminJar.tf_admin_sess, 'Admin HttpOnly cookie missing');

  console.log('4. Configuring Email OTP, SMS OTP & UPI Direct APIs as Admin...');
  const saveInt = await apiCall(apiSrv.baseUrl, '/api/admin/integrations', {
    method: 'PUT',
    cookie: formatCookieHeader(adminJar),
    body: {
      payments: {
        upiDirect: {
          enabled: true,
          upiId: 'thatsfitess@okhdfcbank',
          merchantName: 'ThatsFitess Pro',
        },
      },
      otpDelivery: {
        email: {
          enabled: true,
          provider: 'webhook',
          fromEmail: 'security@thatsfitess.app',
          fromName: 'ThatsFitess Verification',
          webhookUrl: `${webhookSrv.baseUrl}/email`,
          apiKey: 'secret-email-token',
        },
        sms: {
          enabled: true,
          provider: 'webhook',
          senderId: 'THATSF',
          webhookUrl: `${webhookSrv.baseUrl}/sms`,
          apiKey: 'secret-sms-token',
        },
      },
    },
  });
  assert.equal(saveInt.status, 200);
  assert.ok(saveInt.data.integrations?.otpDelivery?.email?.apiKeyConfigured);
  assert.ok(saveInt.data.integrations?.otpDelivery?.sms?.apiKeyConfigured);
  assert.equal(saveInt.data.integrations?.otpDelivery?.email?.apiKey.includes('secret-email'), false, 'Admin secret must return masked');

  const boot2 = await apiCall(apiSrv.baseUrl, '/api/bootstrap');
  assert.equal(boot2.data.data?.integrations?.otpChannels?.emailConfigured, true);
  assert.equal(boot2.data.data?.integrations?.otpChannels?.smsConfigured, true);

  console.log('5. Verifying Compulsory Phone+Email Registration OTP, single-use check & Login OTP...');
  const missingEmailOtp = await apiCall(apiSrv.baseUrl, '/api/auth/otp/request', {
    method: 'POST',
    body: { mode: 'register', fullName: 'Aria Dev', phone: '+91 9811122233', email: '' },
  });
  assert.equal(missingEmailOtp.status, 400);

  const reqRegOtp = await apiCall(apiSrv.baseUrl, '/api/auth/otp/request', {
    method: 'POST',
    body: {
      mode: 'register',
      fullName: 'Aria Dev',
      phone: '+91 9811122233',
      email: 'aria.dev@example.com',
    },
  });
  assert.equal(reqRegOtp.status, 200);
  assert.equal(capturedHooks.email.length, 1);
  assert.equal(capturedHooks.sms.length, 1);
  const emailOtp = String(capturedHooks.email[0].otp);
  const smsOtp = String(capturedHooks.sms[0].otp);
  assert.equal(emailOtp, smsOtp);
  assert.match(emailOtp, /^\d{6}$/);
  assert.equal(JSON.stringify(reqRegOtp.data).includes(emailOtp), false, 'OTP code must NEVER leak in HTTP response!');

  const badVerify = await apiCall(apiSrv.baseUrl, '/api/auth/otp/verify', {
    method: 'POST',
    body: {
      mode: 'register',
      phone: '+91 9811122233',
      email: 'aria.dev@example.com',
      otp: '000000',
    },
  });
  assert.equal(badVerify.status, 401);

  const userJar = {};
  const goodVerify = await apiCall(apiSrv.baseUrl, '/api/auth/otp/verify', {
    method: 'POST',
    body: {
      mode: 'register',
      fullName: 'Aria Dev',
      phone: '+91 9811122233',
      email: 'aria.dev@example.com',
      otp: emailOtp,
      startingWeight: 68.5,
    },
  });
  assert.equal(goodVerify.status, 200);
  assert.equal(goodVerify.data.userEntry?.profile?.email, 'aria.dev@example.com');
  Object.assign(userJar, goodVerify.cookieMap);
  assert.ok(userJar.tf_user_sess, 'User session cookie missing after OTP verify');

  // Replay attack must fail
  const replayVerify = await apiCall(apiSrv.baseUrl, '/api/auth/otp/verify', {
    method: 'POST',
    body: {
      mode: 'register',
      phone: '+91 9811122233',
      email: 'aria.dev@example.com',
      otp: emailOtp,
    },
  });
  assert.equal(replayVerify.status, 400);

  // Authenticated Login OTP flow with different name / mismatch must still check Phone+Email match
  const loginOtpReq = await apiCall(apiSrv.baseUrl, '/api/auth/otp/request', {
    method: 'POST',
    body: {
      mode: 'login',
      phone: '+91 9811122233',
      email: 'aria.dev@example.com',
    },
  });
  assert.equal(loginOtpReq.status, 200);
  const loginOtp = String(capturedHooks.email[1].otp);
  assert.match(loginOtp, /^\d{6}$/);
  const loginVerify = await apiCall(apiSrv.baseUrl, '/api/auth/otp/verify', {
    method: 'POST',
    body: {
      mode: 'login',
      phone: '+91 9811122233',
      email: 'aria.dev@example.com',
      otp: loginOtp,
    },
  });
  assert.equal(loginVerify.status, 200);
  assert.equal(loginVerify.data.userEntry?.profile?.id, goodVerify.data.userEntry?.profile?.id);

  console.log('6. Verifying authenticated user payment order & UPI UTR verification...');
  const createOrd = await apiCall(apiSrv.baseUrl, '/api/payments/create-order', {
    method: 'POST',
    cookie: formatCookieHeader(userJar),
    body: { provider: 'upiDirect', promoCode: 'THATSFITESS20' },
  });
  assert.equal(createOrd.status, 200);
  assert.equal(createOrd.data.finalAmountINR, 199); // 249 with 20% off

  const verifyUpi = await apiCall(apiSrv.baseUrl, '/api/payments/verify', {
    method: 'POST',
    cookie: formatCookieHeader(userJar),
    body: { provider: 'upiDirect', utrReference: '431298765432', amountINR: 199 },
  });
  assert.equal(verifyUpi.status, 200);
  assert.equal(verifyUpi.data.status, 'Pending');

  console.log('7. Verifying Admin Login ID + Password rotation invalidates old creds...');
  const rotateRes = await apiCall(apiSrv.baseUrl, '/api/admin/security/rotate', {
    method: 'POST',
    cookie: formatCookieHeader(adminJar),
    body: {
      currentPassword: genPass,
      newLoginId: 'TF-ADM-ROTATED99',
      newPassword: 'UltraStrong!Password#2027',
    },
  });
  assert.equal(rotateRes.status, 200);

  const oldCredLogin = await apiCall(apiSrv.baseUrl, '/api/admin/login', {
    method: 'POST',
    body: { loginId: genId, password: genPass },
  });
  assert.equal(oldCredLogin.status, 401);

  const newCredLogin = await apiCall(apiSrv.baseUrl, '/api/admin/login', {
    method: 'POST',
    body: { loginId: 'TF-ADM-ROTATED99', password: 'UltraStrong!Password#2027' },
  });
  assert.equal(newCredLogin.status, 200);

  console.log('\nALL BACKEND SECURITY, DUAL-OTP, ADMIN & PAYMENT TESTS PASSED!');
} finally {
  apiSrv.server.close();
  webhookSrv.server.close();
  fs.rmSync(tempRoot, { recursive: true, force: true });
}
