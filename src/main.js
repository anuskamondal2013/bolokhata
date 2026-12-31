import {
  CATEGORIES,
  enToBnDigits,
  formatIsoDate,
  getCategoryLabel,
  parseUtterance
} from './parser.js';
import {
  createEntry,
  deleteEntry,
  exportBackupObject,
  importBackupObject,
  listEntries,
  loadPrefs,
  restoreEntryObject,
  savePrefs,
  updateEntry
} from './storage.js';

const prefs = loadPrefs();

const state = {
  entries: listEntries(),
  drafts: [],
  currency: prefs.currency,
  lang: prefs.lang,
  autoSave: prefs.autoSave,
  activeTab: 'ledger',
  selectedParty: '',
  searchQuery: '',
  typeFilter: 'all',
  dateFrom: '',
  dateTo: '',
  listening: false,
  editingEntryId: null
};

let recognition = null;
let autoSaveTimer = null;
let deferredInstallPrompt = null;

const $ = (id) => document.getElementById(id);

const els = {
  currencyInr: $('currency-inr'),
  currencyBdt: $('currency-bdt'),
  installAppBtn: $('install-app-btn'),
  iosInstallHint: $('ios-install-hint'),
  dismissIosHint: $('dismiss-ios-hint'),
  autosaveCheckbox: $('autosave-checkbox'),
  micBtn: $('mic-btn'),
  micRingWrap: document.querySelector('.mic-ring-wrap'),
  micStatus: $('mic-status'),
  waveform: $('waveform'),
  voiceSupportNote: $('voice-support-note'),
  transcriptInput: $('transcript-input'),
  clearTranscriptBtn: $('clear-transcript-btn'),
  parseBtn: $('parse-btn'),
  draftContainer: $('draft-container'),
  totalCredit: $('total-credit'),
  totalDebit: $('total-debit'),
  netBalance: $('net-balance'),
  totalCount: $('total-count'),
  filterRow: $('filter-row'),
  searchInput: $('search-input'),
  typeFilter: $('type-filter'),
  dateFrom: $('date-from'),
  dateTo: $('date-to'),
  clearFiltersBtn: $('clear-filters-btn'),
  activePartyBanner: $('active-party-banner'),
  activePartyName: $('active-party-name'),
  clearPartyBtn: $('clear-party-btn'),
  ledgerTbody: $('ledger-tbody'),
  ledgerEmpty: $('ledger-empty'),
  emptyTitle: $('empty-title'),
  emptyDesc: $('empty-desc'),
  partiesList: $('parties-list'),
  partiesEmpty: $('parties-empty'),
  reportContent: $('report-content'),
  reportEmpty: $('report-empty'),
  manualAddBtn: $('manual-add-btn'),
  backupBtn: $('backup-btn'),
  restoreBtn: $('restore-btn'),
  restoreFileInput: $('restore-file-input'),
  exportCsvBtn: $('export-csv-btn'),
  printBtn: $('print-btn'),
  entryModal: $('entry-modal'),
  modalTitle: $('modal-title'),
  modalCloseBtn: $('modal-close-btn'),
  modalCancelBtn: $('modal-cancel-btn'),
  modalForm: $('modal-form'),
  modalTypeCredit: $('modal-type-credit'),
  modalTypeDebit: $('modal-type-debit'),
  modalAmount: $('modal-amount'),
  modalDate: $('modal-date'),
  modalParty: $('modal-party'),
  modalCategory: $('modal-category'),
  modalDescription: $('modal-description'),
  toastContainer: $('toast-container')
};

function persistPrefs() {
  savePrefs({
    currency: state.currency,
    lang: state.lang,
    autoSave: state.autoSave
  });
}

function currencySymbol(code = state.currency) {
  return code === 'BDT' ? '৳' : '₹';
}

function formatMoney(num, code = state.currency) {
  const absVal = Math.abs(Number(num) || 0);
  const formatted = absVal.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(absVal) ? 0 : 2,
    maximumFractionDigits: 2
  });
  return `${currencySymbol(code)}${enToBnDigits(formatted)}`;
}

function formatDisplayDate(iso) {
  if (!iso || typeof iso !== 'string') return '';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const months = ['জানু', 'ফেব', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
  const m = Number(parts[1]) - 1;
  return `${enToBnDigits(parts[2])} ${months[m] || parts[1]} ${enToBnDigits(parts[0])}`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message, type = 'info', actionLabel = null, onAction = null) {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const span = document.createElement('span');
  span.textContent = message;
  toast.appendChild(span);

  if (actionLabel && onAction) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = actionLabel;
    btn.addEventListener('click', () => {
      onAction();
      toast.remove();
    });
    toast.appendChild(btn);
  }

  els.toastContainer.appendChild(toast);
  setTimeout(() => toast.remove(), actionLabel ? 5500 : 3500);
}

// PWA Install & Service Worker
function initPwa() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('SW registration skipped:', err);
      });
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    els.installAppBtn.classList.remove('hidden');
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    els.installAppBtn.classList.add('hidden');
    showToast('বলোখাতা আপনার ফোনে ইনস্টল হয়ে গেছে!', 'success');
  });

  els.installAppBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      els.installAppBtn.classList.add('hidden');
    }
    deferredInstallPrompt = null;
  });

  // Gentle hint on iOS Safari when not installed
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (isIos && !isStandalone && !localStorage.getItem('bolokhata_ios_hint_dismissed')) {
    els.iosInstallHint.classList.remove('hidden');
  }
  els.dismissIosHint.addEventListener('click', () => {
    els.iosInstallHint.classList.add('hidden');
    localStorage.setItem('bolokhata_ios_hint_dismissed', '1');
  });
}

// Speech Recognition Setup
function initSpeechRecognition() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    els.micBtn.disabled = true;
    els.voiceSupportNote.classList.remove('hidden');
    els.micStatus.textContent = 'টাইপ করে হিসাব এন্ট্রি করুন';
    return;
  }

  recognition = new SR();
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    state.listening = true;
    els.micBtn.classList.add('listening');
    els.micBtn.setAttribute('aria-pressed', 'true');
    els.micRingWrap.classList.add('listening');
    els.waveform.classList.add('active');
    els.micStatus.textContent = 'শুনছি... এখন বলুন';
    els.micStatus.classList.add('listening');
  };

  recognition.onresult = (event) => {
    let interim = '';
    let finalText = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const text = event.results[i][0].transcript;
      if (event.results[i].isFinal) finalText += text;
      else interim += text;
    }
    els.transcriptInput.value = (finalText || interim).trim();
    if (finalText.trim()) {
      handleParseTranscript(finalText.trim(), true);
    }
  };

  recognition.onerror = (event) => {
    stopListeningUI();
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      showToast('মাইক্রোফোন ব্যবহারের অনুমতি দিন।', 'error');
    } else if (event.error === 'no-speech') {
      els.micStatus.textContent = 'কিছু শোনা যায়নি — আবার বলুন';
    } else if (event.error !== 'aborted') {
      showToast('ভয়েস বুঝতে সমস্যা হয়েছে — আবার চেষ্টা করুন।', 'error');
    }
  };

  recognition.onend = () => {
    stopListeningUI();
  };
}

function stopListeningUI() {
  state.listening = false;
  els.micBtn.classList.remove('listening');
  els.micBtn.setAttribute('aria-pressed', 'false');
  els.micRingWrap.classList.remove('listening');
  els.waveform.classList.remove('active');
  els.micStatus.textContent = 'মাইক বাটনে চাপ দিয়ে আপনার হিসাব বলুন';
  els.micStatus.classList.remove('listening');
}

function toggleListening() {
  if (!recognition) {
    els.transcriptInput.focus();
    return;
  }
  if (state.listening) {
    recognition.stop();
    return;
  }
  if (autoSaveTimer) {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = null;
  }
  recognition.lang = state.lang;
  try {
    recognition.start();
  } catch {
    recognition.stop();
  }
}

// Draft Parsing & Review
function handleParseTranscript(text, fromVoice = false) {
  const input = String(text ?? els.transcriptInput.value).trim();
  if (!input) {
    showToast('প্রথমে কিছু বলুন বা লিখুন।', 'error');
    return;
  }

  const parsed = parseUtterance(input, state.currency);
  if (parsed.length === 0) {
    showToast('টাকার পরিমাণ বোঝা যায়নি — যেমন “রহিমকে ৫০০ টাকা দিলাম” লিখুন।', 'error');
    state.drafts = [];
    renderDrafts();
    return;
  }

  state.drafts = parsed.map((d, idx) => ({
    ...d,
    tempId: `${Date.now()}-${idx}`,
    source: fromVoice ? 'voice' : 'manual'
  }));
  renderDrafts();

  if (fromVoice && state.autoSave && state.drafts.length === 1) {
    const draft = state.drafts[0];
    let canceled = false;
    showToast(
      `${formatMoney(draft.amount)} স্বয়ংক্রিয়ভাবে খাতায় যোগ হচ্ছে...`,
      'info',
      'থামান',
      () => {
        canceled = true;
        if (autoSaveTimer) clearTimeout(autoSaveTimer);
      }
    );
    autoSaveTimer = setTimeout(() => {
      if (!canceled && state.drafts.some((x) => x.tempId === draft.tempId)) {
        saveDraft(draft.tempId);
      }
    }, 2800);
  }
}

function renderDrafts() {
  if (state.drafts.length === 0) {
    els.draftContainer.classList.add('hidden');
    els.draftContainer.innerHTML = '';
    return;
  }

  els.draftContainer.classList.remove('hidden');
  const categoryOptions = (selected) =>
    CATEGORIES.map(
      (c) => `<option value="${c.key}" ${c.key === selected ? 'selected' : ''}>${escapeHtml(c.label)}</option>`
    ).join('');

  els.draftContainer.innerHTML = `
    <div class="draft-header">
      <h2 class="draft-heading">যাচাই করে খাতায় এন্ট্রি করুন (${enToBnDigits(state.drafts.length)}টি)</h2>
      <button type="button" class="text-btn" id="discard-all-drafts">সব বাতিল</button>
    </div>
    ${state.drafts
      .map(
        (d) => `
      <div class="draft-card" data-draft-id="${escapeHtml(d.tempId)}">
        <div class="draft-row">
          <div class="type-toggle-row" role="group" aria-label="লেনদেনের ধরন">
            <button type="button" class="type-pill ${d.type === 'credit' ? 'active' : ''}" data-action="set-type" data-type="credit">জমা (+)</button>
            <button type="button" class="type-pill ${d.type === 'debit' ? 'active' : ''}" data-action="set-type" data-type="debit">খরচ (−)</button>
          </div>
          <label class="field">
            <span>পরিমাণ (${currencySymbol(d.currency)})</span>
            <input type="number" class="amount-input-mono" step="0.01" min="0.01" max="99999999" data-field="amount" value="${escapeHtml(d.amount)}" />
          </label>
          <label class="field">
            <span>পার্টি / নাম</span>
            <input type="text" maxlength="80" data-field="party" value="${escapeHtml(d.party)}" placeholder="নাম (ঐচ্ছিক)" />
          </label>
          <label class="field">
            <span>ক্যাটাগরি</span>
            <select data-field="category">${categoryOptions(d.category)}</select>
          </label>
          <label class="field">
            <span>তারিখ</span>
            <input type="date" data-field="entryDate" value="${escapeHtml(d.entryDate)}" />
          </label>
        </div>
        <div class="draft-bottom">
          <label class="field">
            <span>বিবরণ</span>
            <input type="text" maxlength="240" data-field="description" value="${escapeHtml(d.description)}" />
          </label>
          <div class="draft-save-group">
            <button type="button" class="btn btn-outline btn-sm" data-action="discard">বাদ</button>
            <button type="button" class="btn ${d.type === 'credit' ? 'btn-credit' : 'btn-primary'}" data-action="save">খাতায় এন্ট্রি করুন</button>
          </div>
        </div>
      </div>`
      )
      .join('')}
  `;

  $('discard-all-drafts')?.addEventListener('click', () => {
    state.drafts = [];
    renderDrafts();
  });

  els.draftContainer.querySelectorAll('.draft-card').forEach((card) => {
    const id = card.dataset.draftId;
    const draft = state.drafts.find((x) => x.tempId === id);
    if (!draft) return;

    card.querySelectorAll('[data-field]').forEach((input) => {
      input.addEventListener('input', () => {
        const key = input.dataset.field;
        draft[key] = key === 'amount' ? Number(input.value) : input.value;
      });
    });

    card.querySelectorAll('[data-action="set-type"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.type = btn.dataset.type;
        renderDrafts();
      });
    });

    card.querySelector('[data-action="discard"]').addEventListener('click', () => {
      state.drafts = state.drafts.filter((x) => x.tempId !== id);
      renderDrafts();
    });

    card.querySelector('[data-action="save"]').addEventListener('click', () => {
      saveDraft(id);
    });
  });
}

function refreshEntries() {
  state.entries = listEntries();
  renderAll();
}

function saveDraft(tempId) {
  const draft = state.drafts.find((x) => x.tempId === tempId);
  if (!draft) return;

  if (!draft.amount || draft.amount <= 0) {
    showToast('সঠিক টাকার পরিমাণ লিখুন।', 'error');
    return;
  }
  if (!draft.description?.trim()) {
    draft.description = draft.party ? `${draft.party} — লেনদেন` : getCategoryLabel(draft.category);
  }

  try {
    createEntry({ ...draft, currency: state.currency });
    state.drafts = state.drafts.filter((x) => x.tempId !== tempId);
    if (state.drafts.length === 0) {
      els.transcriptInput.value = '';
    }
    refreshEntries();
    renderDrafts();
    showToast(`${formatMoney(draft.amount)} খাতায় এন্ট্রি হয়েছে।`, 'success');
  } catch {
    showToast('এন্ট্রি সেভ করা যায়নি — আবার চেষ্টা করুন।', 'error');
  }
}

// Filtering, Sorting & Rendering
function getSortedEntries() {
  return [...state.entries].sort((a, b) => {
    const dateCmp = String(a.entryDate || '').localeCompare(String(b.entryDate || ''));
    if (dateCmp !== 0) return dateCmp;
    return (a.createdAtMs || 0) - (b.createdAtMs || 0);
  });
}

function getFilteredEntriesWithBalance() {
  const chrono = getSortedEntries();
  let running = 0;
  const withBalance = chrono.map((item) => {
    const delta = item.type === 'credit' ? Number(item.amount) : -Number(item.amount);
    running += delta;
    return { ...item, runningBalance: Math.round(running * 100) / 100 };
  });

  const q = state.searchQuery.trim().toLowerCase();
  const filtered = withBalance.filter((item) => {
    if (state.selectedParty && (item.party || 'সাধারণ') !== state.selectedParty) return false;
    if (state.typeFilter !== 'all' && item.type !== state.typeFilter) return false;
    if (state.dateFrom && item.entryDate < state.dateFrom) return false;
    if (state.dateTo && item.entryDate > state.dateTo) return false;
    if (q) {
      const hay = `${item.party || ''} ${item.description || ''} ${getCategoryLabel(item.category)} ${item.rawTranscript || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return filtered.reverse();
}

function renderSummary() {
  let credit = 0;
  let debit = 0;
  for (const e of state.entries) {
    if (e.type === 'credit') credit += Number(e.amount) || 0;
    else debit += Number(e.amount) || 0;
  }
  const net = credit - debit;

  els.totalCredit.textContent = formatMoney(credit);
  els.totalDebit.textContent = formatMoney(debit);
  els.netBalance.textContent = `${net < 0 ? '−' : ''}${formatMoney(Math.abs(net))}`;
  els.netBalance.className = `summary-value ${net > 0 ? 'amount-credit' : net < 0 ? 'amount-debit' : ''}`;
  els.totalCount.textContent = enToBnDigits(state.entries.length);
}

function renderLedgerTable() {
  const rows = getFilteredEntriesWithBalance();
  const hasFilters = Boolean(
    state.selectedParty || state.searchQuery.trim() || state.typeFilter !== 'all' || state.dateFrom || state.dateTo
  );
  els.clearFiltersBtn.classList.toggle('hidden', !hasFilters);

  if (state.selectedParty) {
    els.activePartyBanner.classList.remove('hidden');
    els.activePartyName.textContent = state.selectedParty;
  } else {
    els.activePartyBanner.classList.add('hidden');
  }

  if (rows.length === 0) {
    els.ledgerTbody.innerHTML = '';
    els.ledgerEmpty.classList.remove('hidden');
    if (hasFilters) {
      els.emptyTitle.textContent = 'কোনো মিল পাওয়া যায়নি';
      els.emptyDesc.textContent = 'ফিল্টার বা খোঁজার লেখা পরিবর্তন করে আবার দেখুন।';
    } else {
      els.emptyTitle.textContent = 'এখনও কোনো এন্ট্রি নেই';
      els.emptyDesc.textContent = 'উপরের মাইক বাটনে চাপ দিয়ে বলুন — যেমন, “রহিমকে ৫০০ টাকা দিলাম” বা “দোকানে ১২০০ টাকা বিক্রি হলো”। সব হিসাব আপনার ফোনেই নিরাপদে সংরক্ষিত থাকে।';
    }
    return;
  }

  els.ledgerEmpty.classList.add('hidden');
  els.ledgerTbody.innerHTML = rows
    .map((e) => {
      const creditTxt = e.type === 'credit' ? formatMoney(e.amount, state.currency) : '—';
      const debitTxt = e.type === 'debit' ? formatMoney(e.amount, state.currency) : '—';
      const balCls = e.runningBalance > 0 ? 'amount-credit' : e.runningBalance < 0 ? 'amount-debit' : '';
      const balTxt = `${e.runningBalance < 0 ? '−' : ''}${formatMoney(Math.abs(e.runningBalance), state.currency)}`;

      return `
        <tr>
          <td class="date-cell">${escapeHtml(formatDisplayDate(e.entryDate))}</td>
          <td>
            <div class="entry-party">${escapeHtml(e.party || 'সাধারণ লেনদেন')}</div>
            <div class="entry-desc">${escapeHtml(e.description)}</div>
            ${e.source === 'voice' ? '<span class="entry-source">ভয়েস</span>' : ''}
          </td>
          <td><span class="category-tag">${escapeHtml(getCategoryLabel(e.category))}</span></td>
          <td class="num-col ${e.type === 'credit' ? 'amount-credit' : ''}">${escapeHtml(creditTxt)}</td>
          <td class="num-col ${e.type === 'debit' ? 'amount-debit' : ''}">${escapeHtml(debitTxt)}</td>
          <td class="num-col balance-cell ${balCls}">${escapeHtml(balTxt)}</td>
          <td class="action-col no-print">
            <button type="button" class="icon-btn" data-edit="${escapeHtml(e.id)}">এডিট</button>
            <button type="button" class="icon-btn danger" data-delete="${escapeHtml(e.id)}">মুছুন</button>
          </td>
        </tr>
      `;
    })
    .join('');

  els.ledgerTbody.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.addEventListener('click', () => openEditModal(btn.dataset.edit));
  });

  els.ledgerTbody.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const removed = deleteEntry(btn.dataset.delete);
      refreshEntries();
      if (removed) {
        showToast('এন্ট্রি মুছে ফেলা হয়েছে।', 'info', 'ফিরিয়ে আনুন', () => {
          restoreEntryObject(removed);
          refreshEntries();
        });
      }
    });
  });
}

function renderParties() {
  const map = new Map();
  for (const e of state.entries) {
    const key = (e.party || '').trim() || 'সাধারণ';
    if (!map.has(key)) {
      map.set(key, { name: key, credit: 0, debit: 0, count: 0 });
    }
    const p = map.get(key);
    p.count += 1;
    if (e.type === 'credit') p.credit += Number(e.amount) || 0;
    else p.debit += Number(e.amount) || 0;
  }

  const parties = [...map.values()].sort((a, b) => b.credit + b.debit - (a.credit + a.debit));
  if (parties.length === 0) {
    els.partiesList.innerHTML = '';
    els.partiesEmpty.classList.remove('hidden');
    return;
  }

  els.partiesEmpty.classList.add('hidden');
  els.partiesList.innerHTML = parties
    .map((p) => {
      const net = p.credit - p.debit;
      const statusLabel = net > 0 ? 'জমা বেশি' : net < 0 ? 'খরচ বেশি' : 'সমান';
      const cls = net > 0 ? 'amount-credit' : net < 0 ? 'amount-debit' : '';
      return `
        <button type="button" class="party-card" data-party="${escapeHtml(p.name)}">
          <div class="party-card-head">
            <span class="party-name">${escapeHtml(p.name)}</span>
            <span class="party-count">${enToBnDigits(p.count)} এন্ট্রি</span>
          </div>
          <div class="party-net ${cls}">${net < 0 ? '−' : ''}${formatMoney(Math.abs(net))}</div>
          <div class="party-breakdown">
            <span>জমা: ${formatMoney(p.credit)}</span>
            <span>খরচ: ${formatMoney(p.debit)}</span>
            <span>${statusLabel}</span>
          </div>
        </button>
      `;
    })
    .join('');

  els.partiesList.querySelectorAll('.party-card').forEach((card) => {
    card.addEventListener('click', () => {
      state.selectedParty = card.dataset.party;
      switchTab('ledger');
    });
  });
}

function renderReport() {
  if (state.entries.length === 0) {
    els.reportContent.innerHTML = '';
    els.reportEmpty.classList.remove('hidden');
    return;
  }
  els.reportEmpty.classList.add('hidden');

  const debitCats = new Map();
  const creditCats = new Map();
  let totalDebit = 0;
  let totalCredit = 0;

  for (const e of state.entries) {
    const amt = Number(e.amount) || 0;
    if (e.type === 'debit') {
      totalDebit += amt;
      debitCats.set(e.category, (debitCats.get(e.category) || 0) + amt);
    } else {
      totalCredit += amt;
      creditCats.set(e.category, (creditCats.get(e.category) || 0) + amt);
    }
  }

  const buildBars = (map, total, kind) => {
    const list = [...map.entries()].sort((a, b) => b[1] - a[1]);
    if (list.length === 0) {
      return '<p class="empty-desc" style="text-align:left;">কোনো এন্ট্রি নেই।</p>';
    }
    return `<div class="bar-list">
      ${list
        .map(([cat, amt]) => {
          const pct = total > 0 ? Math.max(4, Math.round((amt / total) * 100)) : 0;
          return `
            <div class="bar-item">
              <div class="bar-meta">
                <span>${escapeHtml(getCategoryLabel(cat))}</span>
                <strong>${formatMoney(amt)} (${enToBnDigits(Math.round((amt / (total || 1)) * 100))}%)</strong>
              </div>
              <div class="bar-track">
                <div class="bar-fill ${kind}" style="width:${pct}%"></div>
              </div>
            </div>`;
        })
        .join('')}
    </div>`;
  };

  els.reportContent.innerHTML = `
    <div class="report-box">
      <h3>ক্যাটাগরি অনুযায়ী খরচ (মোট ${formatMoney(totalDebit)})</h3>
      ${buildBars(debitCats, totalDebit, 'debit')}
    </div>
    <div class="report-box">
      <h3>ক্যাটাগরি অনুযায়ী জমা (মোট ${formatMoney(totalCredit)})</h3>
      ${buildBars(creditCats, totalCredit, 'credit')}
    </div>
  `;
}

function renderAll() {
  renderSummary();
  renderLedgerTable();
  renderParties();
  renderReport();
}

function switchTab(tab) {
  state.activeTab = tab;
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const active = btn.dataset.tab === tab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  $('panel-ledger').classList.toggle('hidden', tab !== 'ledger');
  $('panel-parties').classList.toggle('hidden', tab !== 'parties');
  $('panel-report').classList.toggle('hidden', tab !== 'report');
  els.filterRow.classList.toggle('hidden', tab !== 'ledger');
  if (tab === 'ledger') renderLedgerTable();
}

// Modal for Edit / Manual Entry
let modalType = 'debit';

function setModalType(t) {
  modalType = t;
  els.modalTypeCredit.classList.toggle('active', t === 'credit');
  els.modalTypeDebit.classList.toggle('active', t === 'debit');
}

function populateCategorySelect() {
  els.modalCategory.innerHTML = CATEGORIES.map(
    (c) => `<option value="${c.key}">${escapeHtml(c.label)}</option>`
  ).join('');
}

function openCreateModal() {
  state.editingEntryId = null;
  els.modalTitle.textContent = 'নতুন এন্ট্রি যোগ করুন';
  setModalType('debit');
  els.modalAmount.value = '';
  els.modalDate.value = formatIsoDate();
  els.modalParty.value = '';
  els.modalCategory.value = 'other';
  els.modalDescription.value = '';
  els.entryModal.classList.remove('hidden');
  els.modalAmount.focus();
}

function openEditModal(id) {
  const entry = state.entries.find((e) => e.id === id);
  if (!entry) return;
  state.editingEntryId = id;
  els.modalTitle.textContent = 'এন্ট্রি সম্পাদনা করুন';
  setModalType(entry.type);
  els.modalAmount.value = entry.amount;
  els.modalDate.value = entry.entryDate;
  els.modalParty.value = entry.party || '';
  els.modalCategory.value = entry.category || 'other';
  els.modalDescription.value = entry.description || '';
  els.entryModal.classList.remove('hidden');
  els.modalAmount.focus();
}

function closeModal() {
  els.entryModal.classList.add('hidden');
  state.editingEntryId = null;
}

// Backup, Restore & CSV
function downloadBackup() {
  const backup = exportBackupObject();
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bolokhata-backup-${formatIsoDate()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('ব্যাকআপ ফাইল ডাউনলোড হয়েছে।', 'success');
}

function handleRestoreFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || '{}'));
      const { added, total } = importBackupObject(parsed);
      refreshEntries();
      showToast(`${enToBnDigits(added)}টি নতুন এন্ট্রি রিস্টোর হয়েছে (মোট ${enToBnDigits(total)}টি)।`, 'success');
    } catch {
      showToast('সঠিক বলোখাতা ব্যাকআপ JSON ফাইল নির্বাচন করুন।', 'error');
    }
  };
  reader.readAsText(file);
}

function exportCsv() {
  const rows = getFilteredEntriesWithBalance();
  if (rows.length === 0) {
    showToast('এক্সপোর্ট করার মতো কোনো এন্ট্রি নেই।', 'error');
    return;
  }
  const header = ['Date', 'Type', 'Party', 'Category', 'Description', 'Credit', 'Debit', 'Balance'];
  const csvSafe = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const lines = [
    header.join(','),
    ...rows.map((e) =>
      [
        e.entryDate,
        e.type,
        e.party || '',
        getCategoryLabel(e.category),
        e.description || '',
        e.type === 'credit' ? e.amount : 0,
        e.type === 'debit' ? e.amount : 0,
        e.runningBalance
      ]
        .map(csvSafe)
        .join(',')
    )
  ];
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bolokhata-${formatIsoDate()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function applyInitialPrefsUI() {
  els.currencyInr.classList.toggle('active', state.currency === 'INR');
  els.currencyBdt.classList.toggle('active', state.currency === 'BDT');
  els.autosaveCheckbox.checked = state.autoSave;
  document.querySelectorAll('.lang-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.lang === state.lang);
  });
}

// Event Listeners
function bindEvents() {
  els.currencyInr.addEventListener('click', () => {
    state.currency = 'INR';
    persistPrefs();
    applyInitialPrefsUI();
    renderAll();
    renderDrafts();
  });

  els.currencyBdt.addEventListener('click', () => {
    state.currency = 'BDT';
    persistPrefs();
    applyInitialPrefsUI();
    renderAll();
    renderDrafts();
  });

  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.lang = btn.dataset.lang;
      persistPrefs();
      applyInitialPrefsUI();
    });
  });

  els.autosaveCheckbox.addEventListener('change', () => {
    state.autoSave = els.autosaveCheckbox.checked;
    persistPrefs();
  });

  els.micBtn.addEventListener('click', toggleListening);
  els.parseBtn.addEventListener('click', () => handleParseTranscript(els.transcriptInput.value, false));
  els.clearTranscriptBtn.addEventListener('click', () => {
    els.transcriptInput.value = '';
    state.drafts = [];
    renderDrafts();
  });

  els.transcriptInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleParseTranscript(els.transcriptInput.value, false);
    }
  });

  document.querySelectorAll('.example-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const sample = chip.dataset.sample;
      els.transcriptInput.value = sample;
      handleParseTranscript(sample, true);
    });
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  els.searchInput.addEventListener('input', () => {
    state.searchQuery = els.searchInput.value;
    renderLedgerTable();
  });
  els.typeFilter.addEventListener('change', () => {
    state.typeFilter = els.typeFilter.value;
    renderLedgerTable();
  });
  els.dateFrom.addEventListener('change', () => {
    state.dateFrom = els.dateFrom.value;
    renderLedgerTable();
  });
  els.dateTo.addEventListener('change', () => {
    state.dateTo = els.dateTo.value;
    renderLedgerTable();
  });
  els.clearFiltersBtn.addEventListener('click', () => {
    state.searchQuery = '';
    state.typeFilter = 'all';
    state.dateFrom = '';
    state.dateTo = '';
    state.selectedParty = '';
    els.searchInput.value = '';
    els.typeFilter.value = 'all';
    els.dateFrom.value = '';
    els.dateTo.value = '';
    renderLedgerTable();
  });

  els.clearPartyBtn.addEventListener('click', () => {
    state.selectedParty = '';
    renderLedgerTable();
  });

  els.manualAddBtn.addEventListener('click', openCreateModal);
  els.backupBtn.addEventListener('click', downloadBackup);
  els.restoreBtn.addEventListener('click', () => els.restoreFileInput.click());
  els.restoreFileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    handleRestoreFile(file);
    e.target.value = '';
  });
  els.exportCsvBtn.addEventListener('click', exportCsv);
  els.printBtn.addEventListener('click', () => window.print());

  els.modalCloseBtn.addEventListener('click', closeModal);
  els.modalCancelBtn.addEventListener('click', closeModal);
  els.modalTypeCredit.addEventListener('click', () => setModalType('credit'));
  els.modalTypeDebit.addEventListener('click', () => setModalType('debit'));
  els.entryModal.addEventListener('click', (e) => {
    if (e.target === els.entryModal) closeModal();
  });

  els.modalForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const payload = {
      type: modalType,
      amount: Number(els.modalAmount.value),
      currency: state.currency,
      party: els.modalParty.value.trim(),
      category: els.modalCategory.value,
      description: els.modalDescription.value.trim(),
      rawTranscript: els.modalDescription.value.trim(),
      entryDate: els.modalDate.value,
      source: 'manual'
    };

    try {
      if (state.editingEntryId) {
        updateEntry(state.editingEntryId, payload);
        showToast('এন্ট্রি আপডেট হয়েছে।', 'success');
      } else {
        createEntry(payload);
        showToast('নতুন এন্ট্রি যোগ হয়েছে।', 'success');
      }
      refreshEntries();
      closeModal();
    } catch {
      showToast('সঠিক তথ্য দিয়ে আবার চেষ্টা করুন।', 'error');
    }
  });
}

// Boot
populateCategorySelect();
applyInitialPrefsUI();
initSpeechRecognition();
initPwa();
bindEvents();
renderAll();
