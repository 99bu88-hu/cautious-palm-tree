const state = { items: [], receipts: 0 };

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

$('monthInput').addEventListener('change', (event) => updateMonth(event.target.value));
$('detailInput').addEventListener('change', (event) => {
  if (!event.target.files.length) return;
  state.items = [
    { title: '示例无票项目（待从明细表识别）', person: '指定人员', amount: '待识别', note: event.target.files[0].name, status: 'pending' }
  ];
  render();
});
$('receiptInput').addEventListener('change', (event) => {
  state.receipts += event.target.files.length;
  if (state.items.length) state.items[0].note = `已上传 ${state.receipts} 张截图，待匹配`;
  render();
});
$('generateButton').addEventListener('click', () => {
  window.alert('生成前仍需接入云端核对与 Word 导出服务。');
});

updateMonth($('monthInput').value);
render();

