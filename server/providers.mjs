import { verifyRazorpayHmac } from './security.mjs';

async function sendEmailOtp({ toEmail, otp, purpose, emailCfg }) {
  const provider = emailCfg?.provider || 'resend';
  const fromEmail = emailCfg?.fromEmail || 'security@thatsfitess.app';
  const fromName = emailCfg?.fromName || 'ThatsFitess Verification';
  const subject = `Your ThatsFitess ${purpose === 'register' ? 'Account Verification' : 'Login'} OTP: ${otp}`;
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;background:#0b0e14;color:#f8fafc;padding:24px;border-radius:16px;border:1px solid #f59e0b44">
      <h2 style="margin:0 0 8px;color:#fbbf24">ThatsFitess Verification Code</h2>
      <p style="font-size:14px;color:#cbd5e1;margin:0 0 16px">Use this 6-digit security code to verify your ${purpose === 'register' ? 'new Vault account' : 'Vault sign-in'}. Expires in 5 minutes.</p>
      <div style="font-size:28px;font-weight:900;letter-spacing:6px;background:#111827;color:#fde047;padding:14px;text-align:center;border-radius:12px;border:1px solid #f59e0b55">${otp}</div>
      <p style="font-size:12px;color:#64748b;margin:16px 0 0">Never share this OTP with anyone. ThatsFitess staff will never ask for it.</p>
    </div>
  `;

  if (provider === 'resend') {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${emailCfg.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${fromName} <${fromEmail}>`,
        to: [toEmail],
        subject,
        html,
      }),
    });
    if (!resp.ok) {
      const txt = await resp.text();
      throw new Error(`Email delivery failed (Resend ${resp.status}): ${txt.slice(0, 140)}`);
    }
    return { ok: true, provider: 'resend' };
  }

  if (provider === 'sendgrid') {
    const resp = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${emailCfg.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: toEmail }], subject }],
        from: { email: fromEmail, name: fromName },
        content: [{ type: 'text/html', value: html }],
      }),
    });
    if (!resp.ok) {
      const txt = await resp.text();
      throw new Error(`Email delivery failed (SendGrid ${resp.status}): ${txt.slice(0, 140)}`);
    }
    return { ok: true, provider: 'sendgrid' };
  }

  if (provider === 'brevo') {
    const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': emailCfg.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: fromName, email: fromEmail },
        to: [{ email: toEmail }],
        subject,
        htmlContent: html,
      }),
    });
    if (!resp.ok) {
      const txt = await resp.text();
      throw new Error(`Email delivery failed (Brevo ${resp.status}): ${txt.slice(0, 140)}`);
    }
    return { ok: true, provider: 'brevo' };
  }

  if (provider === 'webhook' && emailCfg.webhookUrl) {
    const resp = await fetch(emailCfg.webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(emailCfg.apiKey ? { Authorization: `Bearer ${emailCfg.apiKey}` } : {}),
      },
      body: JSON.stringify({ channel: 'email', to: toEmail, subject, otp, purpose, html }),
    });
    if (!resp.ok) {
      throw new Error(`Email webhook failed (${resp.status})`);
    }
    return { ok: true, provider: 'webhook' };
  }

  throw new Error('Unsupported or incomplete Email OTP provider configuration.');
}

async function sendSmsOtp({ toPhone, otp, purpose, smsCfg }) {
  const provider = smsCfg?.provider || 'twilio';
  const msg = `Your ThatsFitess verification code is ${otp}. Valid for 5 minutes. Do not share this code.`;

  if (provider === 'twilio') {
    const sid = smsCfg.accountSid;
    const token = smsCfg.apiKey;
    const fromPhone = smsCfg.senderId;
    if (!sid || !token || !fromPhone) {
      throw new Error('Twilio SMS requires Account SID, Auth Token, and From Number.');
    }
    const body = new URLSearchParams({ To: toPhone, From: fromPhone, Body: msg });
    const auth = Buffer.from(`${sid}:${token}`).toString('base64');
    const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });
    if (!resp.ok) {
      const txt = await resp.text();
      throw new Error(`SMS delivery failed (Twilio ${resp.status}): ${txt.slice(0, 140)}`);
    }
    return { ok: true, provider: 'twilio' };
  }

  if (provider === 'msg91') {
    const resp = await fetch('https://control.msg91.com/api/v5/otp', {
      method: 'POST',
      headers: {
        authkey: smsCfg.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        template_id: smsCfg.templateId,
        mobile: toPhone.replace(/\D/g, ''),
        otp,
      }),
    });
    if (!resp.ok) {
      const txt = await resp.text();
      throw new Error(`SMS delivery failed (MSG91 ${resp.status}): ${txt.slice(0, 140)}`);
    }
    return { ok: true, provider: 'msg91' };
  }

  if (provider === 'fast2sms') {
    const cleanNum = toPhone.replace(/\D/g, '').slice(-10);
    const resp = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: smsCfg.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        route: 'otp',
        variables_values: otp,
        numbers: cleanNum,
      }),
    });
    if (!resp.ok) {
      const txt = await resp.text();
      throw new Error(`SMS delivery failed (Fast2SMS ${resp.status}): ${txt.slice(0, 140)}`);
    }
    return { ok: true, provider: 'fast2sms' };
  }

  if (provider === 'webhook' && smsCfg.webhookUrl) {
    const resp = await fetch(smsCfg.webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(smsCfg.apiKey ? { Authorization: `Bearer ${smsCfg.apiKey}` } : {}),
      },
      body: JSON.stringify({ channel: 'sms', to: toPhone, otp, purpose, message: msg }),
    });
    if (!resp.ok) {
      throw new Error(`SMS webhook failed (${resp.status})`);
    }
    return { ok: true, provider: 'webhook' };
  }

  throw new Error('Unsupported or incomplete SMS OTP provider configuration.');
}

export async function dispatchDualOtp({ phone, email, otp, purpose, secrets }) {
  const emailCfg = secrets?.integrations?.otpDelivery?.email || {};
  const smsCfg = secrets?.integrations?.otpDelivery?.sms || {};

  const emailReady = Boolean(emailCfg.enabled && (emailCfg.apiKey || emailCfg.webhookUrl));
  const smsReady = Boolean(smsCfg.enabled && (smsCfg.apiKey || smsCfg.webhookUrl));

  if (!emailReady || !smsReady) {
    const missing = [];
    if (!emailReady) missing.push('Email OTP API');
    if (!smsReady) missing.push('Phone SMS OTP API');
    return {
      ok: false,
      code: 'OTP_GATEWAY_NOT_CONFIGURED',
      error: `Live ${missing.join(' & ')} not configured. Administrator must save API keys inside /admin -> Payment & API Integrations.`,
    };
  }

  const [emailRes, smsRes] = await Promise.all([
    sendEmailOtp({ toEmail: email, otp, purpose, emailCfg }),
    sendSmsOtp({ toPhone: phone, otp, purpose, smsCfg }),
  ]);

  return {
    ok: true,
    channels: { email: emailRes.provider, sms: smsRes.provider },
  };
}

export async function createPaymentOrder({ provider, amountINR = 249, user, secrets }) {
  const pay = secrets?.integrations?.payments || {};
  const numericAmount = Math.max(1, Number(amountINR) || 249);
  const receiptId = `tf_ord_${Date.now().toString(36)}`;

  if (provider === 'razorpay') {
    const rzp = pay.razorpay || {};
    if (!rzp.enabled || !rzp.keyId || !rzp.keySecret) {
      throw new Error('Razorpay API keys are not configured yet. Add Key ID & Key Secret in Admin Portal.');
    }
    const auth = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString('base64');
    const resp = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(numericAmount * 100),
        currency: 'INR',
        receipt: receiptId,
        notes: {
          userId: user?.id || 'guest',
          plan: 'All-Access Yearly Plan',
        },
      }),
    });
    if (!resp.ok) {
      const txt = await resp.text();
      throw new Error(`Razorpay order creation failed (${resp.status}): ${txt.slice(0, 160)}`);
    }
    const data = await resp.json();
    return {
      provider: 'razorpay',
      orderId: data.id,
      amountINR: numericAmount,
      amountPaise: data.amount,
      currency: data.currency || 'INR',
      keyId: rzp.keyId,
    };
  }

  if (provider === 'stripe') {
    const st = pay.stripe || {};
    if (!st.enabled || !st.secretKey || !st.publishableKey) {
      throw new Error('Stripe API keys are not configured yet. Add Publishable & Secret Keys in Admin Portal.');
    }
    const form = new URLSearchParams({
      mode: 'payment',
      'line_items[0][price_data][currency]': 'inr',
      'line_items[0][price_data][product_data][name]': 'ThatsFitess All-Access Yearly Plan',
      'line_items[0][price_data][unit_amount]': String(Math.round(numericAmount * 100)),
      'line_items[0][quantity]': '1',
      success_url: `${user?.originUrl || 'http://localhost:3000'}/?stripe_session={CHECKOUT_SESSION_ID}`,
      cancel_url: `${user?.originUrl || 'http://localhost:3000'}/`,
    });
    const resp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${st.secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form,
    });
    if (!resp.ok) {
      const txt = await resp.text();
      throw new Error(`Stripe checkout failed (${resp.status}): ${txt.slice(0, 160)}`);
    }
    const data = await resp.json();
    return {
      provider: 'stripe',
      sessionId: data.id,
      checkoutUrl: data.url,
      amountINR: numericAmount,
    };
  }

  if (provider === 'cashfree') {
    const cf = pay.cashfree || {};
    if (!cf.enabled || !cf.appId || !cf.secretKey) {
      throw new Error('Cashfree credentials not configured yet. Add App ID & Secret Key in Admin Portal.');
    }
    const baseUrl = cf.mode === 'production' ? 'https://api.cashfree.com/pg/orders' : 'https://sandbox.cashfree.com/pg/orders';
    const resp = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'x-api-version': '2023-08-01',
        'x-client-id': cf.appId,
        'x-client-secret': cf.secretKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        order_id: receiptId,
        order_amount: numericAmount,
        order_currency: 'INR',
        customer_details: {
          customer_id: (user?.id || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_'),
          customer_email: user?.email || 'athlete@thatsfitess.app',
          customer_phone: (user?.phone || '9876543210').replace(/\D/g, '').slice(-10),
        },
      }),
    });
    if (!resp.ok) {
      const txt = await resp.text();
      throw new Error(`Cashfree order failed (${resp.status}): ${txt.slice(0, 160)}`);
    }
    const data = await resp.json();
    return {
      provider: 'cashfree',
      orderId: data.order_id,
      paymentSessionId: data.payment_session_id,
      amountINR: numericAmount,
    };
  }

  if (provider === 'upiDirect') {
    const upi = pay.upiDirect || {};
    if (!upi.enabled || !upi.upiId) {
      throw new Error('Direct UPI VPA is not enabled yet. Set your UPI ID in Admin Portal.');
    }
    const upiUri = `upi://pay?pa=${encodeURIComponent(upi.upiId)}&pn=${encodeURIComponent(upi.merchantName || 'ThatsFitess')}&am=${numericAmount}&cu=INR&tn=${encodeURIComponent('ThatsFitess 1-Year Pass')}`;
    return {
      provider: 'upiDirect',
      orderId: receiptId,
      upiId: upi.upiId,
      merchantName: upi.merchantName || 'ThatsFitess',
      upiUri,
      amountINR: numericAmount,
    };
  }

  throw new Error('Selected payment provider is not enabled.');
}

export async function verifyPaymentOrder({ provider, payload, secrets }) {
  const pay = secrets?.integrations?.payments || {};

  if (provider === 'razorpay') {
    const rzpSecret = pay.razorpay?.keySecret || '';
    const ok = verifyRazorpayHmac({
      orderId: payload?.razorpay_order_id,
      paymentId: payload?.razorpay_payment_id,
      signature: payload?.razorpay_signature,
      secret: rzpSecret,
    });
    if (!ok) {
      return { verified: false, status: 'Failed', error: 'Invalid Razorpay cryptographic signature.' };
    }
    return { verified: true, status: 'Completed', reference: payload.razorpay_payment_id };
  }

  if (provider === 'stripe') {
    const stSecret = pay.stripe?.secretKey || '';
    const sessionId = payload?.sessionId;
    if (!sessionId || !stSecret) {
      return { verified: false, status: 'Failed', error: 'Missing Stripe session or secret key.' };
    }
    const resp = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
      headers: { Authorization: `Bearer ${stSecret}` },
    });
    if (!resp.ok) {
      return { verified: false, status: 'Failed', error: 'Could not verify Stripe session.' };
    }
    const session = await resp.json();
    if (session.payment_status === 'paid') {
      return { verified: true, status: 'Completed', reference: session.payment_intent || session.id };
    }
    return { verified: false, status: 'Pending', error: 'Stripe payment has not settled yet.' };
  }

  if (provider === 'upiDirect') {
    const utr = String(payload?.utrReference || '').trim();
    if (utr.length < 8) {
      return { verified: false, status: 'Failed', error: 'Enter a valid 12-digit UPI Transaction / UTR reference number.' };
    }
    // Direct UPI submissions require Admin confirmation in Payments Ledger before auto-unlocking
    return { verified: true, status: 'Pending', pendingReview: true, reference: utr };
  }

  return { verified: false, status: 'Failed', error: 'Unsupported verification method.' };
}
