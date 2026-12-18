/* UI-only demo: no backend. All "payments" are simulated. */
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app'), modal = $('#modal');
const SERVICES = {
  'Donation': ['Donation Collections - General', 'Annadhanam Donation', 'Temple Building Fund'],
  'Temple Maintenance': ['Daily Maintenance', 'Festival Fund'],
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const BANKS = ['DBS / POSB', 'OCBC', 'UOB', 'Standard Chartered', 'Maybank', 'Citibank', 'HSBC'];
const D = { mode: '', category: 'Donation', service: 'Donation Collections - General', amount: '', name: '', email: '', mobile: '', office: '', nric: '', block: '', unit: '', street: '', country: 'Singapore', postal: '', remark: '' };
const E = { amount: '', day: 5, end: '', bank: '', segment: 'Savings', status: '', ref: '', rcpt: '' };
/* Master setting: guests can donate up to guestMaxAmount; anything above needs sign in. */
const ADMIN = { guestMaxAmount: 10 };
try { localStorage.removeItem('loginAboveLimit'); } catch (e) { } // clear the old demo switch value
let USER = null; // signed-in donor (demo)
let afterLogin = null; // step to resume once the donor has signed in: 'form' | 'payment' | 'egiro'
/* Keep the donor's choices across the sign-in round trip (survives a page reload too). */
const STORE = 'heb_donation';
const save = () => { try { sessionStorage.setItem(STORE, JSON.stringify({ D, E, USER, afterLogin })); } catch (e) { } };
try {
  const s = JSON.parse(sessionStorage.getItem(STORE) || 'null');
  if (s) {
    USER = s.USER || null; // stay signed in for the session
    // bring back the entered values only when the donor is part-way through signing in;
    // any other fresh load starts with an empty form (no default amount)
    if (s.afterLogin && !USER) { Object.assign(D, s.D); Object.assign(E, s.E); afterLogin = s.afterLogin; }
  }
} catch (e) { }
window.addEventListener('beforeunload', save);
const needsLogin = amount => !USER && +amount > ADMIN.guestMaxAmount;
const requireLogin = next => { afterLogin = next; save(); go('/login'); };
const FIELDS = ['amount', 'name', 'email', 'mobile', 'office', 'nric', 'block', 'unit', 'street', 'country', 'postal', 'remark'];
/* Copy what is typed on the donation form into D (no validation). */
function collect() { FIELDS.forEach(k => { const el = document.getElementById(k); if (el) D[k] = el.value.trim(); }); save(); }
const MODE_LABEL = { onetime: 'One-time donation', recurring: 'Recurring donation by eGIRO' };
const sgd = n => 'SGD ' + Number(n).toFixed(2);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ref = p => p + '-' + Date.now().toString().slice(-8);
const addMonths = (d, m) => { const x = new Date(d); x.setMonth(x.getMonth() + m); return x; };
const fmt = d => new Date(d).toLocaleDateString('en-SG', { day: '2-digit', month: 'short', year: 'numeric' });
const go = h => { location.hash = h; };
const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');


const tick = (ok = true) => ok
  ? `<svg class="tick" viewBox="0 0 52 52"><circle class="tc" cx="26" cy="26" r="24"/><path class="tp" d="M14 27l8 8 16-17"/></svg>`
  : `<svg class="tick warn" viewBox="0 0 52 52"><circle class="tc" cx="26" cy="26" r="24"/><path class="tp" d="M26 14v16M26 37v1"/></svg>`;
const rows = list => `<dl class="rows">${list.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

/* ---------- Step 1: donation type + amount (the guest-limit check happens here) ---------- */
const stepBar = n => `<div class="steps"><div class="${n > 1 ? 'done' : 'on'}" data-n="1">Donation</div><div class="${n === 2 ? 'on' : ''}" data-n="2">Your Details</div><div data-n="3">Payment</div></div>`;
const amountOk = () => parseFloat(D.amount) >= 0.01;
function viewDonation() {
  app.innerHTML = `
  <button class="back" onclick="go('/')">← Back to Home</button>${stepBar(1)}
  <div class="card"><h1>Make a Donation</h1>
    <p class="sub">Your generous contribution supports temple services and community programs.</p>
    ${D.mode ? `<div class="mode-row">Payment type: <b>${MODE_LABEL[D.mode]}</b> · <a id="mode_change">Change</a></div>` : ''}</div>
  <div class="card"><h2>Donation Type</h2><div class="grid">
    <div class="f"><label>Donation Category<i>*</i></label><select id="category">${Object.keys(SERVICES).map(c => `<option ${c === D.category ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
    <div class="f"><label>Donation Service<i>*</i></label><select id="service">${SERVICES[D.category].map(s => `<option ${s === D.service ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
  </div><div style="height:24px"></div></div>
  <div class="card"><h2>Donation Amount</h2>
    <div class="quick">${[10, 50, 100, 200, 500].map(a => `<button type="button" class="chip" data-a="${a}">SGD ${a}</button>`).join('')}</div>
    <div class="f"><label>Enter your amount (Minimum SGD 0.01)<i>*</i></label><div class="ig" id="g_amount"><span>SGD</span><input id="amount" type="number" min="0.01" step="0.01" placeholder="Amount" value="${esc(D.amount)}"></div><div class="err">Enter an amount of at least SGD 0.01</div></div>
    <div class="note${USER ? ' ok' : ''}" id="limit_note" style="margin:12px 0 0">${USER
      ? (USER.guest ? `✓ Verified as guest (<b>+65 ${esc(USER.mobile)}</b>). You can donate any amount.` : `✓ You are signed in as <b>${esc(USER.email)}</b>. You can donate any amount.`)
      : `Donate up to ${sgd(ADMIN.guestMaxAmount)} as a guest. For amounts above ${sgd(ADMIN.guestMaxAmount)}, you will be asked to sign in.`}</div>
  </div>
  <div class="card"><button class="btn" id="next">Next</button></div>`;

  if ($('#mode_change')) $('#mode_change').onclick = () => { collect(); openChoice(); };
  $('#category').onchange = e => { collect(); D.category = e.target.value; D.service = SERVICES[D.category][0]; viewDonation(); };
  $('#service').onchange = e => { D.service = e.target.value; save(); };
  const amt = $('#amount');
  const sync = () => document.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c.dataset.a === String(amt.value)));
  document.querySelectorAll('.chip').forEach(c => { c.onclick = () => { amt.value = c.dataset.a; sync(); collect(); }; });
  amt.oninput = () => { sync(); $('#g_amount').classList.remove('bad'); };
  amt.onchange = collect; sync();

  // the amount is checked only when Next is clicked
  $('#next').onclick = () => {
    collect();
    if (!amountOk()) { $('#g_amount').classList.add('bad'); return amt.focus(); }
    E.amount = D.amount;
    if (needsLogin(D.amount)) return askLogin(); // above the limit: sign in first
    go('/details');                              // at or below the limit (or signed in): next form
  };
}

/* ---------- Step 2: personal details + terms ---------- */
function viewDetails() {
  if (!amountOk()) return go('/');
  if (needsLogin(D.amount)) { go('/'); return setTimeout(askLogin, 50); }
  // terms must be accepted every time this form opens: "View Terms" first, "Proceed to Payment" only after Continue
  D.termsAccepted = false; save();
  const f = (id, label, req, ph, extra = '') => `<div class="f"><label for="${id}">${label}${req ? '<i>*</i>' : ''}</label><input id="${id}" placeholder="${ph}" value="${esc(D[id])}" ${extra}><div class="err">${id === 'name' ? 'Name is required' : 'Enter a valid email'}</div></div>`;
  const phone = (id, label, req) => `<div class="f"><label>${label}${req ? '<i>*</i>' : ''}</label><div class="ig" id="g_${id}"><span>+65</span><input id="${id}" inputmode="numeric" maxlength="8" placeholder="${label}" value="${esc(D[id])}"></div><div class="err">Enter a valid 8-digit number</div></div>`;
  app.innerHTML = `
  <button class="back" id="d_back">← Back to Donation</button>${stepBar(2)}
  <div class="card"><h2>Your Donation</h2>
    <table class="sum"><tr><td>Service</td><td>${esc(D.service)}</td></tr>${D.mode ? `<tr><td>Payment type</td><td>${MODE_LABEL[D.mode]}</td></tr>` : ''}<tr class="t"><td>Amount</td><td>${sgd(D.amount)}</td></tr></table></div>
  <div class="card"><h2>Personal Details</h2><div class="grid">
    ${f('name', 'Name', 1, 'Name')}${f('email', 'Email ID', 1, 'Email Address', 'type="email"')}
    ${phone('mobile', 'Mobile Number', 1)}${phone('office', 'Office Mobile', 0)}
    ${f('nric', 'NRIC', 0, 'NRIC')}${f('block', 'Block', 0, 'Block')}
    ${f('unit', 'Unit', 0, 'Unit')}${f('street', 'Street', 0, 'Street')}
    ${f('country', 'Country', 0, 'Country')}${f('postal', 'Postal Code', 0, 'Postal Code')}
  </div><div class="f"><label for="remark">Remark</label><textarea id="remark" placeholder="Remark">${esc(D.remark)}</textarea></div></div>
  <div class="card"><div class="terms">Terms and Conditions</div><div class="terms-box" id="t_status">${D.termsAccepted ? '✓ You have read and accepted the Terms and Conditions.' : 'Please read the Terms and Conditions before you proceed to payment.'}</div>
    <button type="button" class="btn ghost" id="t_view" style="margin-top:12px;${D.termsAccepted ? 'display:none' : ''}">View Terms and Conditions</button></div>
  <div class="card" id="proceed_card" style="${D.termsAccepted ? '' : 'display:none'}"><button class="btn" id="proceed">Proceed to Payment</button></div>`;

  $('#d_back').onclick = () => { collect(); go('/'); };
  $('#t_view').onclick = openTerms;
  $('#proceed').onclick = () => {
    collect();
    const mark = (sel, isBad) => { $(sel).classList.toggle('bad', isBad); return isBad; };
    const results = [
      mark('#name', !D.name),
      mark('#email', !/^\S+@\S+\.\S+$/.test(D.email)),
      mark('#g_mobile', !/^\d{8}$/.test(D.mobile)),
      mark('#g_office', !!D.office && !/^\d{8}$/.test(D.office)),
    ];
    if (results.some(Boolean)) { $('.bad').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    E.amount = D.amount;
    if (!D.mode) return openChoice(true);
    startPayment();
  };
}
function startPayment() { if (D.mode === 'recurring') openEgiro(); else go('/payment'); }

/* ---------- Popup: amount is above the guest limit -> Continue goes to Sign In, then back here ---------- */
function askLogin() {
  showModal(`<div class="signin-pop">
    <h3><span class="sp-ic">🔒</span>Sign in required</h3>
    <p>You have entered <b class="nw">${sgd(D.amount)}</b>, which is above <span class="nw">${sgd(ADMIN.guestMaxAmount)}</span>. Please sign in to continue.</p>
    <button class="btn" id="a_login">Continue</button>
  </div>`, 'sm');
  $('#a_login').onclick = () => { closeModal(); requireLogin('form'); };
}

/* ---------- Terms and Conditions popup: Continue unlocks "Proceed to Payment" ---------- */
const TERMS = [
  'All donations are voluntary and are used to support temple services, maintenance and community programmes of the Hindu Endowments Board (HEB).',
  'Donations are non-refundable once the payment is successful, except where a duplicate or wrong payment is proven.',
  'An official receipt will be sent to the email address you provide. Please make sure your email and contact details are correct.',
  'For recurring donations by eGIRO, the monthly amount is debited on the chosen day until the end month, or until you cancel the permission at your bank.',
  'Your personal details are used only to process this donation and issue receipts, in line with the HEB Privacy Policy.',
  'HEB may contact you about this donation if any information needs to be verified.',
];
function openTerms() {
  showModal(`<h3>Terms and Conditions</h3><p class="sub" style="margin-bottom:12px">${esc(D.service)}</p>
  <div class="terms-box" style="max-height:320px;overflow:auto;font-style:normal"><ol style="margin:0;padding-left:18px">${TERMS.map(t => `<li style="margin-bottom:8px">${t}</li>`).join('')}</ol></div>
  <button class="btn" id="t_continue" style="margin-top:16px">Continue</button>`);
  $('#t_continue').onclick = () => {
    D.termsAccepted = true;
    closeModal();
    $('#t_status').textContent = '✓ You have read and accepted the Terms and Conditions.';
    $('#t_view').style.display = 'none'; // terms accepted: only "Proceed to Payment" is shown now
    $('#proceed_card').style.display = '';
    $('#proceed_card').scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
}

/* ---------- Sign in (required for donations above the guest limit) ---------- */
let loginTab = 'signin'; // 'signin' | 'guest'
/* Guest OTP (demo: the code is generated here and shown on screen instead of sent by SMS) */
const OTP = { sent: false, code: '', email: '', mobile: '', resendAt: 0, iv: null };
function sendOtp() { OTP.code = '1234'; OTP.sent = true; OTP.resendAt = Date.now() + 30000; }
function viewLogin() {
  if (USER || !afterLogin) return go('/');
  const max = sgd(ADMIN.guestMaxAmount), guest = loginTab === 'guest';
  app.innerHTML = `
  <button class="back" onclick="cancelLogin()">← Back to donation</button>
  <div class="card" style="max-width:460px;margin:0 auto">
    <div class="seg" role="tablist">
      <button type="button" class="${guest ? '' : 'on'}" data-tab="signin">Sign In</button>
      <button type="button" class="${guest ? 'on' : ''}" data-tab="guest">Guest</button>
    </div>
    ${guest ? `
    <h1>Continue as Guest</h1>
    <p class="sub" style="margin-bottom:16px">Verify your mobile number with an OTP to continue${+D.amount > 0 ? ` with your donation of <b>${sgd(D.amount)}</b>` : ''}.</p>
    ${!OTP.sent ? `
    <div class="f"><label for="g_email">Email ID<i>*</i></label><input id="g_email" type="email" placeholder="Email Address" value="${esc(OTP.email || D.email)}"><div class="err">Enter a valid email</div></div>
    <div class="f"><label for="g_mob">Mobile Number<i>*</i></label><div class="ig" id="g_mobgrp"><span>+65</span><input id="g_mob" inputmode="numeric" maxlength="8" placeholder="Mobile Number" value="${esc(OTP.mobile || D.mobile)}"></div><div class="err">Enter a valid 8-digit number</div></div>
    <button class="btn" id="g_send">Send OTP</button>` : `
    <p class="otp-to">Enter the 4-digit OTP sent to <b>+65 ${OTP.mobile.slice(0, 4)} ${OTP.mobile.slice(4)}</b> · <a id="g_edit">Change</a></p>
    <div class="f"><label for="g_otp">OTP<i>*</i></label><input id="g_otp" class="otp" inputmode="numeric" maxlength="4" autocomplete="one-time-code" placeholder="••••"><div class="err" id="g_otperr">Incorrect OTP. Please try again.</div></div>
    <div class="note" style="margin:0 0 14px">Demo only: your OTP is <b>${OTP.code}</b></div>
    <button class="btn" id="l_guest">Verify &amp; Continue as Guest</button>
    <p class="sub center" style="margin-top:12px" id="g_resend"></p>`}` : `
    <h1>Sign In</h1>
    <p class="sub" style="margin-bottom:16px">${needsLogin(D.amount)
      ? `Your donation of <b>${sgd(D.amount)}</b> is above the guest limit of ${max}. Please sign in to continue.`
      : 'Sign in to donate any amount.'}</p>
    <div class="f"><label for="l_email">Email ID<i>*</i></label><input id="l_email" type="email" placeholder="Email Address" value="${esc(D.email)}"><div class="err">Enter a valid email</div></div>
    <div class="f"><label for="l_pwd">Password<i>*</i></label><input id="l_pwd" type="password" placeholder="Password"><div class="err">Password is required</div></div>
    <button class="btn" id="l_go">Sign In &amp; Continue</button>
    <p class="sub center" style="margin-top:12px">New here? <a href="#/login" onclick="return false">Register</a> (demo)</p>`}
  </div>`;
  document.querySelectorAll('.seg button').forEach(b => { b.onclick = () => { if (loginTab !== b.dataset.tab) { loginTab = b.dataset.tab; viewLogin(); } }; });
  if (guest) {
    if (!OTP.sent) {
      $('#g_mob').oninput = e => { e.target.value = e.target.value.replace(/\D/g, ''); };
      $('#g_send').onclick = () => {
        const email = $('#g_email').value.trim(), mob = $('#g_mob').value.trim();
        const badEmail = !/^\S+@\S+\.\S+$/.test(email), badMob = !/^\d{8}$/.test(mob);
        $('#g_email').classList.toggle('bad', badEmail);
        $('#g_mobgrp').classList.toggle('bad', badMob);
        if (badEmail || badMob) return;
        Object.assign(OTP, { email, mobile: mob }); sendOtp(); viewLogin();
      };
      return;
    }
    const otpEl = $('#g_otp');
    otpEl.oninput = () => { otpEl.value = otpEl.value.replace(/\D/g, ''); otpEl.classList.remove('bad'); $('#g_otperr').style.display = ''; };
    otpEl.focus();
    $('#g_edit').onclick = () => { OTP.sent = false; viewLogin(); };
    // resend countdown
    const tickResend = () => {
      const el = $('#g_resend'); if (!el) return clearInterval(OTP.iv);
      const left = Math.ceil((OTP.resendAt - Date.now()) / 1000);
      if (left > 0) { el.textContent = `Resend OTP in ${left}s`; return; }
      clearInterval(OTP.iv);
      el.innerHTML = `Didn't get it? <a id="g_again">Resend OTP</a>`;
      $('#g_again').onclick = () => { sendOtp(); viewLogin(); };
    };
    clearInterval(OTP.iv); tickResend(); OTP.iv = setInterval(tickResend, 1000);
    // verified guest (OTP): treated like a signed-in donor, the entered amount is kept
    $('#l_guest').onclick = () => {
      if (otpEl.value !== OTP.code) { otpEl.classList.add('bad'); $('#g_otperr').style.display = 'block'; return; }
      clearInterval(OTP.iv);
      D.email = OTP.email; D.mobile = OTP.mobile; loginTab = 'signin';
      const user = { email: OTP.email, mobile: OTP.mobile, name: 'Guest', guest: true };
      Object.assign(OTP, { sent: false, code: '', email: '', mobile: '' });
      finishLogin(user);
    };
    return;
  }
  $('#l_go').onclick = () => {
    const email = $('#l_email').value.trim(), pwd = $('#l_pwd').value;
    const badEmail = !/^\S+@\S+\.\S+$/.test(email);
    $('#l_email').classList.toggle('bad', badEmail);
    $('#l_pwd').classList.toggle('bad', !pwd);
    if (badEmail || !pwd) return;
    finishLogin({ email, name: D.name || email.split('@')[0] });
  };
}
/* Signed in (or verified as guest): back to the same donation page with the saved values,
   then resume the step the donor was on. */
function finishLogin(user) {
  USER = user;
  if (!D.email) D.email = user.email;
  renderNav();
  const next = afterLogin; afterLogin = null; save();
  if (next === 'payment') return go('/payment');
  go('/');
  setTimeout(() => {
    if (next === 'egiro') return openEgiro();
    const a = $('#amount'); if (a) a.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 50);
}
window.cancelLogin = () => { afterLogin = null; save(); go('/'); };
/* Header: "Sign In" when signed out; "Hi, <name>" + "Sign Out" when signed in. */
function renderNav() {
  const signIn = [...document.querySelectorAll('nav a')].find(a => a.dataset.signin || a.textContent === 'Sign In');
  if (!signIn) return;
  signIn.dataset.signin = '1';
  signIn.textContent = USER ? `Hi, ${USER.name}` : 'Sign In';
  signIn.href = '#/login';
  signIn.style.cursor = USER ? 'default' : 'pointer';
  signIn.onclick = e => { e.preventDefault(); if (USER) return; collect(); requireLogin('form'); };
  let out = document.getElementById('nav_signout');
  if (!out) {
    out = document.createElement('a');
    out.id = 'nav_signout'; out.href = '#/'; out.textContent = 'Sign Out';
    out.onclick = e => { e.preventDefault(); signOut(); };
    signIn.after(out);
  }
  out.style.display = USER ? '' : 'none';
}
function signOut() {
  collect(); USER = null; afterLogin = null; save(); renderNav();
  if ((location.hash.slice(1) || '/') === '/') viewDonation(); else go('/'); // back to the form as a guest, details kept
}

/* ---------- Popup 1: choose payment type ---------- */
function showModal(html, size = '') {
  modal.innerHTML = `<div class="ov"><div class="modal ${size}"><button class="x" aria-label="Close">×</button>${html}</div></div>`;
  $('.x', modal).onclick = closeModal;
  $('.ov', modal).onclick = e => { if (e.target.classList.contains('ov')) closeModal(); };
}
function closeModal() { modal.innerHTML = ''; }
/* Opened from the header "Donation" link (and from Proceed if no type was picked yet).
   proceed = true: carry straight on to payment after the choice. */
function openChoice(proceed = false) {
  const on = m => D.mode === m ? ' on' : '';
  showModal(`<h3>Choose how you'd like to donate</h3><p class="sub">${+D.amount > 0 ? `Donating ${sgd(D.amount)} to ` : 'Donating to '}${esc(D.service)}</p>
  <div class="opts">
    <button class="opt${on('onetime')}" id="onetime"><span class="ic">💳</span><span><b>One-time donation</b><small>Pay once using PayNow or eNETS (debit/credit card).</small></span></button>
    <button class="opt${on('recurring')}" id="recurring"><span class="ic">🔁</span><span><b>Recurring donation by eGIRO<span class="tag">Monthly auto-debit</span></b><small>Approve a standing instruction at your bank. Donate automatically every month. No money is taken today.</small></span></button>
  </div>`);
  const pick = m => {
    D.mode = m; save(); closeModal();
    if (proceed) return startPayment();
    // show the donation form with the chosen type, keeping anything already typed
    if ((location.hash.slice(1) || '/') !== '/') return go('/');
    viewDonation();
    const a = $('#amount'); if (a) { a.scrollIntoView({ behavior: 'smooth', block: 'center' }); a.focus(); }
  };
  $('#onetime').onclick = () => pick('onetime');
  $('#recurring').onclick = () => pick('recurring');
}
/* Mobile header: hamburger opens/closes the menu; any menu click closes it */
const headerEl = document.querySelector('header'), menuBtn = document.getElementById('menu_btn');
const setMenu = open => { headerEl.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', String(open)); };
menuBtn.onclick = () => setMenu(!headerEl.classList.contains('open'));
document.getElementById('main_nav').addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('click', e => { if (!headerEl.contains(e.target)) setMenu(false); });
document.getElementById('nav_donation').onclick = e => {
  e.preventDefault();
  if ((location.hash.slice(1) || '/') === '/') { collect(); openChoice(); }
  else { go('/'); setTimeout(() => openChoice(), 50); }
};

/* ---------- Popup 2: eGIRO details ---------- */
function openEgiro() {
  if (!E.end) E.end = addMonths(new Date(), 12).toISOString().slice(0, 7);
  const y0 = new Date().getFullYear(), years = Array.from({ length: 11 }, (_, i) => y0 + i);
  showModal(`<h3>Set up monthly auto-debit (eGIRO)</h3><p class="sub" style="margin-bottom:16px">You will approve this inside your own bank. HEB never sees your bank login.</p>
  <div class="grid">
    <div class="f"><label>Amount per month<i>*</i></label><div class="ig"><span>SGD</span><input id="e_amt" type="text" inputmode="decimal" autocomplete="off" placeholder="Enter amount" value="${esc(E.amount)}"></div></div>
    <div class="f"><label>Debit on day<i>*</i></label><select id="e_day">${Array.from({ length: 28 }, (_, i) => `<option value="${i + 1}" ${E.day === i + 1 ? 'selected' : ''}>${ord(i + 1)} of each month</option>`).join('')}</select></div>
    <div class="f"><label>Until (end month &amp; year)<i>*</i></label><div class="ym"><select id="e_em">${MONTHS.map((m, i) => `<option value="${i + 1}" ${+E.end.slice(5) === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select><select id="e_ey">${years.map(y => `<option ${+E.end.slice(0, 4) === y ? 'selected' : ''}>${y}</option>`).join('')}</select></div><div class="err" id="e_eerr">End date must be in the future</div></div>
    <div class="f"><label>Account type<i>*</i></label><select id="e_seg"><option ${E.segment === 'Savings' ? 'selected' : ''}>Savings</option><option ${E.segment === 'Current' ? 'selected' : ''}>Current</option></select></div>
  </div>
  <div class="f"><label>Your bank<i>*</i></label><select id="e_bank"><option value="">Select your bank</option>${BANKS.map(b => `<option ${E.bank === b ? 'selected' : ''}>${b}</option>`).join('')}</select><div class="err">Please select your bank</div></div>
  <div class="note">• Maximum per debit is capped at your monthly amount.<br>• First debit is on the next due date after approval.<br>• You can cancel anytime from your bank.</div>
  <label class="chk"><input type="checkbox" id="e_c1"> I authorise HEB to collect the above amount monthly from my bank account via eGIRO.</label>
  <label class="chk"><input type="checkbox" id="e_c2"> I have read the Terms and Conditions and Privacy Policy.</label>
  <div class="err" id="e_cerr">Please accept both to continue</div>
  <div style="display:flex;gap:10px;margin-top:14px"><button class="btn ghost" id="e_back">Back</button><button class="btn" id="e_go">Continue to bank</button></div>`);
  const amtEl = $('#e_amt');
  amtEl.oninput = () => { amtEl.value = amtEl.value.replace(/[^\d.]/g, '').replace(/^(\d*\.?\d{0,2}).*$/, '$1'); amtEl.classList.remove('bad'); };
  amtEl.onfocus = () => amtEl.select();
  $('#e_back').onclick = () => openChoice(true);
  $('#e_go').onclick = () => {
    E.amount = $('#e_amt').value; E.day = +$('#e_day').value; E.end = $('#e_ey').value + '-' + String($('#e_em').value).padStart(2, '0');
    const endOk = new Date(E.end + '-28') > new Date();
    $('#e_eerr').style.display = endOk ? 'none' : 'block'; E.segment = $('#e_seg').value; E.bank = $('#e_bank').value;
    $('#e_bank').classList.toggle('bad', !E.bank);
    $('#e_amt').classList.toggle('bad', !(+E.amount > 0));
    const ok = $('#e_c1').checked && $('#e_c2').checked;
    $('#e_cerr').style.display = ok ? 'none' : 'block';
    if (!E.bank || !ok || !(+E.amount > 0) || !endOk) return;
    // the monthly amount can be raised here, so check the guest limit again
    if (needsLogin(E.amount)) { closeModal(); return requireLogin('egiro'); }
    closeModal(); E.ref = ref('EG'); go('/bank');
  };
}

/* ---------- One-time payment pages ---------- */
function summary() {
  return `<table class="sum"><tr><td>Service</td><td>${esc(D.service)}</td></tr><tr><td>Donor</td><td>${esc(D.name)}</td></tr><tr><td>Email</td><td>${esc(D.email)}</td></tr><tr class="t"><td>Total</td><td>${sgd(D.amount)}</td></tr></table>`;
}
function guard() {
  if (!D.amount || !D.name) { go('/'); return false; }
  if (needsLogin(D.amount)) { requireLogin('payment'); return false; }
  return true;
}
const stepper = n => `<div class="steps"><div class="${n > 1 ? 'done' : 'on'}" data-n="1">Details</div><div class="${n === 2 ? 'on' : ''}" data-n="2">Payment</div><div data-n="3">Done</div></div>`;
let method = 'PayNow';
function viewPayment() {
  if (!guard()) return;
  app.innerHTML = `<button class="back" onclick="go('/details')">← Edit details</button>${stepper(2)}
  <div class="card"><h2>Order Summary</h2>${summary()}</div>
  <div class="card"><h2>Payment Method</h2><div class="pm">
    <label class="${method === 'PayNow' ? 'on' : ''}"><input type="radio" name="pm" value="PayNow" ${method === 'PayNow' ? 'checked' : ''}><span>PayNow<small>Scan QR to pay</small></span></label>
    <label class="${method === 'eNETS' ? 'on' : ''}"><input type="radio" name="pm" value="eNETS" ${method === 'eNETS' ? 'checked' : ''}><span>eNETS<small>Debit/Credit Card</small></span></label>
  </div><button class="btn" id="pay">Pay ${sgd(D.amount)}</button></div>`;
  document.querySelectorAll('[name=pm]').forEach(r => { r.onchange = () => { method = r.value; viewPayment(); }; });
  $('#pay').onclick = () => go(method === 'PayNow' ? '/paynow' : '/enets');
}
function qrSvg() {
  const n = 25, c = 8;
  let s = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const fx = x < 7 ? x : x > n - 8 ? x - (n - 7) : -1;
    const fy = y < 7 ? y : y > n - 8 ? y - (n - 7) : -1;
    const finder = fx >= 0 && fy >= 0 && !(x > 6 && x < n - 7 && y > 6) && (x < 7 || x > n - 8) && (y < 7 || y > n - 8) && !(x > n - 8 && y > n - 8);
    let on;
    if (finder) on = fx === 0 || fx === 6 || fy === 0 || fy === 6 || (fx > 1 && fx < 5 && fy > 1 && fy < 5);
    else on = ((x * 7 + y * 13 + x * y) % 5) < 2;
    if (on) s += `<rect x="${x * c}" y="${y * c}" width="${c}" height="${c}"/>`;
  }
  return `<svg class="qr" width="200" height="200" viewBox="0 0 ${n * c} ${n * c}" fill="#6a1b9a">${s}</svg>`;
}
function viewPayNow() {
  if (!guard()) return;
  app.innerHTML = `<button class="back" onclick="go('/payment')">← Change method</button>${stepper(2)}
  <div class="card center"><h2>Pay with PayNow</h2><p class="sub">Open your banking app and scan this QR code (demo)</p>${qrSvg()}
  <p style="font-size:20px;font-weight:700;color:var(--brand);margin:6px 0">${sgd(D.amount)}</p><p class="sub" id="cd">Expires in 15:00</p><br>
  <button class="btn" id="paid">I have paid (demo)</button></div>`;
  let t = 900;
  const iv = setInterval(() => {
    const el = $('#cd'); if (!el) return clearInterval(iv);
    t--; el.textContent = t > 0 ? `Expires in ${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` : 'QR expired. Go back and try again.';
  }, 1000);
  $('#paid').onclick = () => { clearInterval(iv); E.rcpt = ref('OBSDN'); go('/success'); };
}
function viewEnets() {
  if (!guard()) return;
  app.innerHTML = `<button class="back" onclick="go('/payment')">← Change method</button>${stepper(2)}
  <div class="card"><h2>eNETS secure payment (demo)</h2>
  <div class="f"><label>Card number</label><input id="cn" inputmode="numeric" maxlength="19" placeholder="4111 1111 1111 1111"></div>
  <div class="grid"><div class="f"><label>Expiry</label><input id="ce" maxlength="5" placeholder="MM/YY"></div><div class="f"><label>CVV</label><input id="cv" type="password" maxlength="3" placeholder="***"></div></div>
  <button class="btn" id="paid">Pay ${sgd(D.amount)}</button></div>`;
  $('#cn').oninput = e => { e.target.value = e.target.value.replace(/\D/g, '').replace(/(.{4})/g, '$1 ').trim(); };
  $('#paid').onclick = () => { E.rcpt = ref('OBSDN'); go('/success'); };
}
function viewSuccess() {
  if (!guard()) return;
  app.innerHTML = `<div class="done-card">
    <div class="done-top">${tick()}<h1>Donation successful</h1><p>Thank you, ${esc(D.name)}. A receipt has been sent to ${esc(D.email)}.</p></div>
    <div class="done-body"><div class="amt"><small>Amount paid</small><b>${sgd(D.amount)}</b></div>
    ${rows([['Receipt no.', E.rcpt], ['Service', esc(D.service)], ['Payment method', method], ['Status', '<span class="badge ok">PAID</span>']])}
    <div class="btns"><button class="btn ghost" onclick="window.print()">Print receipt</button><button class="btn" onclick="resetAll()">Make another donation</button></div></div></div>`;
}

/* ---------- eGIRO flow: simulated bank page + return page ---------- */
function viewBank() {
  if (!guard() || !E.bank) return go('/');
  const start = new Date(), end = new Date(E.end + '-28');
  app.innerHTML = `<div class="bank"><div class="demo">DEMO: this page represents ${esc(E.bank)}'s own website. Each bank designs its own.</div>
  <div class="bh">${esc(E.bank)} · Internet Banking</div><div class="bb" id="bk">
    <h3 style="margin-top:0">Step A: Log in</h3>
    <div class="f"><label>User ID</label><input placeholder="User ID"></div>
    <div class="f"><label>PIN / password</label><input type="password" placeholder="PIN"></div>
    <div class="f"><label>One-time code (SMS / token)</label><input placeholder="6-digit code"></div>
    <button class="btn" id="login">Log in</button><p class="sub" style="margin-top:10px">HEB never sees these details.</p></div></div>`;
  $('#login').onclick = () => {
    $('#bk').innerHTML = `<h3 style="margin-top:0">Step B: Approve direct debit</h3>
    <table class="sum"><tr><td>Billing organisation</td><td>HEB - Sri Sivan Temple</td></tr><tr><td>Reference</td><td>${E.ref}</td></tr><tr><td>Maximum per debit</td><td>${sgd(E.amount)}</td></tr><tr><td>Valid from / to</td><td>${fmt(start)} - ${fmt(end)}</td></tr></table><br>
    <div class="f"><label>Debit from account</label><select><option ${E.segment === 'Savings' ? 'selected' : ''}>Savings ···· 1234</option><option ${E.segment === 'Current' ? 'selected' : ''}>Current ···· 5678</option></select></div>
    <div style="display:flex;gap:10px"><button class="btn ghost" id="rej">Reject</button><button class="btn" id="apr">Approve</button></div>`;
    $('#apr').onclick = () => { E.status = 'ACTIVE'; go('/egiro-return'); };
    $('#rej').onclick = () => { E.status = 'REJECTED'; go('/egiro-return'); };
  };
}
function nextDebit() { const d = new Date(); d.setDate(E.day); if (d <= new Date()) d.setMonth(d.getMonth() + 1); return d; }
function viewReturn() {
  if (!guard() || !E.status) return go('/');
  const ok = E.status === 'ACTIVE';
  const first = fmt(nextDebit());
  app.innerHTML = `<div class="done-card">
    <div class="done-top ${ok ? '' : 'warn'}">${tick(ok)}<h1>${ok ? 'Auto-debit set up' : 'Auto-debit not approved'}</h1>
    <p>${ok ? `Your monthly donation is now active. First collection on <b>${first}</b>. Nothing has been debited today.` : 'You did not approve the permission at your bank. No money was taken.'}</p></div>
    <div class="done-body">
    ${ok ? `<div class="amt"><small>Per month (maximum)</small><b>${sgd(E.amount)}</b></div>
    ${rows([['Mandate reference', E.ref], ['Status', '<span class="badge ok">ACTIVE</span>'], ['Service', esc(D.service)], ['Bank', `${esc(E.bank)} (${E.segment})`], ['Debit day', `${ord(E.day)} of each month`], ['Valid until', `${MONTHS[+E.end.slice(5) - 1]} ${E.end.slice(0, 4)}`]])}
    <h4 class="nx">What happens next</h4>
    <ol class="flow"><li class="d"><b>Permission approved</b><span>Confirmed at your bank</span></li><li class="d"><b>Mandate active</b><span>Reference ${E.ref}</span></li><li><b>First collection</b><span>${first}</span></li><li><b>Receipt each month</b><span>Emailed to ${esc(D.email)} after every debit</span></li></ol>
    <p class="fine">You can cancel this permission anytime from your bank's internet banking.</p>` : ''}
    <div class="btns">${ok ? '<button class="btn ghost" onclick="window.print()">Print summary</button>' : '<button class="btn ghost" onclick="retryEgiro()">Try again</button>'}<button class="btn" onclick="resetAll()">${ok ? 'Done' : 'Back to donation'}</button></div></div></div>`;
}
window.retryEgiro = () => { E.status = ''; go('/'); setTimeout(openEgiro, 50); };
window.resetAll = () => {
  Object.assign(D, { mode: '', amount: '', name: '', email: '', mobile: '', office: '', nric: '', block: '', unit: '', street: '', postal: '', remark: '', termsAccepted: false });
  E.end = ''; E.status = ''; go('/');
};
window.go = go;

/* ---------- router ---------- */
const routes = { '/': viewDonation, '/details': viewDetails, '/login': viewLogin, '/payment': viewPayment, '/paynow': viewPayNow, '/enets': viewEnets, '/success': viewSuccess, '/bank': viewBank, '/egiro-return': viewReturn };
function route() { closeModal(); setMenu(false); save(); const p = location.hash.slice(1) || '/'; (routes[p] || viewDonation)(); window.scrollTo(0, 0); }
window.addEventListener('hashchange', route);
renderNav();
route();
