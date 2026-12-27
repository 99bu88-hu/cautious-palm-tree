const SUPABASE_URL = 'https://czuhcvjxwgkulduqztba.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_FJvJZXlN3WKNI0LXmwpxBQ_SmMbhouQ';
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const state = { items: [], receipts: 0, session: null };

const $ = (id) => document.getElementById(id);

function updateMonth(value) {
  if (!value) return;
  const [year, month] = value.split('-');
  $('monthLabel').textContent = `${year}年${Number(month)}月`;
}

function render() {
  const total = state.items.length;
  const matched = state.items.filter((item) => item.status === 'matched').length;
  const issue = state.items.filter((item) => item.status === 'issue').length;
  $('totalItems').textContent = total;
  $('matchedItems').textContent = matched;
  $('pendingItems').textContent = total - matched - issue;
  $('issueItems').textContent = issue;
  $('missingCount').textContent = state.items.filter((item) => item.status === 'pending').length;
  $('differenceCount').textContent = issue;
  $('duplicateCount').textContent = 0;
  $('generateButton').disabled = total === 0 || matched !== total;

  const checklist = $('checklist');
  const empty = $('emptyState');
  if (!total) { checklist.hidden = true; empty.hidden = false; return; }
  empty.hidden = true; checklist.hidden = false;
  checklist.innerHTML = state.items.map((item, index) => `
    <article class="expense-row">
      <div class="expense-main">
        <div>
          <div class="expense-title">${index + 1}. ${item.title}</div>
          <div class="expense-sub">${item.person} · ${item.amount} · ${item.note}</div>
        </div>
        <span class="status ${item.status}">${item.status === 'matched' ? '已匹配' : item.status === 'issue' ? '金额差异' : '待核对'}</span>
      </div>
    </article>
  `).join('');
}

function setAuthenticated(session) {
  state.session = session;
  const loggedIn = Boolean(session);
  $('authCard').hidden = true;
  $('accountCard').hidden = !loggedIn;
  $('workbenchContent').hidden = !loggedIn;
  document.querySelectorAll('.summary-grid, .action-card, .checklist-card, .progress-card').forEach((el) => { el.hidden = !loggedIn; });
  if (loggedIn) $('accountEmail').textContent = session.user.is_anonymous ? '本机匿名账号' : (session.user.email || '已登录账号');
}

async function startAnonymousSession() {
  const { data: existing } = await supabase.auth.getSession();
  if (existing.session) return setAuthenticated(existing.session);
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) {
    $('authCard').hidden = false;
    await showAuthMessage(`暂时无法自动进入：${error.message}。请在 Supabase 开启匿名登录后刷新。`);
    return;
  }
  setAuthenticated(data.session);
}

async function ensureMonth() {
  const value = $('monthInput').value;
  const monthKey = `${value}-01`;
  const { data, error } = await supabase.from('reimbursement_months')
    .upsert({ user_id: state.session.user.id, month_key: monthKey }, { onConflict: 'user_id,month_key' })
    .select('id').single();
  if (error) throw error;
  return data.id;
}

async function uploadFiles(files, type) {
  if (!state.session || !files.length) return;
  const monthId = await ensureMonth();
  for (const file of files) {
    const safeName = file.name.replace(/[^\w.-]+/g, '_');
    const path = `${state.session.user.id}/${$('monthInput').value}/${Date.now()}-${safeName}`;
    const upload = await supabase.storage.from('receipts').upload(path, file, { upsert: false });
    if (upload.error) throw upload.error;
    const { error } = await supabase.from('payment_receipts').insert({
      month_id: monthId,
      user_id: state.session.user.id,
      file_path: path,
      purpose: type === 'detail' ? '报销明细表' : '支付截图',
      status: 'unmatched'
    });
    if (error) throw error;
  }
}

async function showAuthMessage(message) { $('authMessage').textContent = message; }

$('authForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = $('emailInput').value.trim();
  const password = $('passwordInput').value;
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) await showAuthMessage('登录失败：请检查邮箱和密码。');
});

$('signUpButton').addEventListener('click', async () => {
  const email = $('emailInput').value.trim();
  const password = $('passwordInput').value;
  if (!email) return showAuthMessage('请先填写邮箱。');
  if (password.length < 6) return showAuthMessage('密码至少需要 6 位。');
  const { error } = await supabase.auth.signUp({ email, password });
  await showAuthMessage(error ? `注册失败：${error.message}` : '注册成功，请查收验证邮件后再登录。');
});

$('logoutButton').addEventListener('click', () => supabase.auth.signOut());

$('monthInput').addEventListener('change', (event) => updateMonth(event.target.value));
$('detailInput').addEventListener('change', (event) => {
  if (!event.target.files.length) return;
  uploadFiles(event.target.files, 'detail').then(() => {
    state.items = [{ title: '报销明细表（待识别）', person: '待解析', amount: '待识别', note: event.target.files[0].name, status: 'pending' }];
    render();
  }).catch((error) => showAuthMessage(`上传失败：${error.message}`));
});
$('receiptInput').addEventListener('change', (event) => {
  state.receipts += event.target.files.length;
  uploadFiles(event.target.files, 'receipt').then(() => {
    if (state.items.length) state.items[0].note = `已上传 ${state.receipts} 张截图，待匹配`;
    render();
  }).catch((error) => showAuthMessage(`上传失败：${error.message}`));
});
$('generateButton').addEventListener('click', () => {
  window.alert('生成前仍需接入云端核对与 Word 导出服务。');
});

updateMonth($('monthInput').value);
render();

startAnonymousSession();
supabase.auth.onAuthStateChange((_event, session) => setAuthenticated(session));

