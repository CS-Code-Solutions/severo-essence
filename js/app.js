/**
 * Aplicação Principal — Severo Essence Semijoias
 * Depende de: js/db.js, jspdf.umd.min.js e jspdf.plugin.autotable.min.js
 */

const app = {
  state: {
    view: 'home',
    previousView: 'home',
    period: 'month',
    selectedMonth: '',
    clientFilter: 'all',
    selectedClientId: null,
    connected: false,
    clients: [],
    movements: [],
    stock: [],
    uploads: {
      prodImgData: '',
      stkImgData: '',
      editMovImgData: '',
      editStkImgData: ''
    }
  },

  safeIcons() {
    try {
      if (window.lucide && typeof lucide.createIcons === 'function') {
        lucide.createIcons();
      }
    } catch (err) {
      console.warn('Lucide indisponível:', err);
    }
  },

  async init() {
    this.setDefaultDates();
    const now = new Date();
    this.state.selectedMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    try {
      await this.refreshData();
    } catch (err) {
      console.error('Erro ao carregar dados:', err);
      this.toast('Erro ao carregar dados');
    }
    this.populateMonthSelector();
    this.renderAll();
    this.safeIcons();
  },

  setDefaultDates() {
    const today = new Date().toISOString().split('T')[0];
    ['pay-date', 'inst-date', 'prod-date', 'ext-date-end'].forEach(id => {
      const el = document.getElementById(id);
      if (el && !el.value) el.value = today;
    });

    const firstDay = new Date();
    firstDay.setDate(1);
    const startEl = document.getElementById('ext-date-start');
    if (startEl && !startEl.value) startEl.value = firstDay.toISOString().split('T')[0];
  },

  async refreshData() {
    const [clients, movements, stock] = await Promise.all([
      db.getClients(),
      db.getMovements(),
      db.getStock()
    ]);
    this.state.clients = Array.isArray(clients) ? clients : [];
    this.state.movements = Array.isArray(movements) ? movements : [];
    this.state.stock = Array.isArray(stock) ? stock : [];
  },

  setConnectionStatus(isConnected) {
    this.state.connected = Boolean(isConnected);
    const badge = document.getElementById('connection-status-badge');
    if (!badge) return;
    badge.textContent = this.state.connected ? 'Conectado' : 'Desconectado';
    badge.classList.remove('badge-success', 'badge-danger');
    badge.classList.add(this.state.connected ? 'badge-success' : 'badge-danger');
  },

  openConfigModal() {
    this.setConnectionStatus(this.state.connected);
    this.renderDueAlerts();
    this.openModal('modal-config');
  },

  _dayDiffFromToday(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
    const now = new Date();
    const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const [y, m, d] = isoDate.split('-').map(Number);
    const targetUtc = Date.UTC(y, m - 1, d);
    return Math.round((targetUtc - todayUtc) / 86400000);
  },

  getDueAlerts() {
    const overdue = [];
    const dueSoon = [];
    const clientMap = new Map(this.state.clients.map(c => [c.id, c]));

    this.state.movements
      .filter(m => m.type === 'payment' && m.status === 'pending' && m.date)
      .forEach(m => {
        const client = clientMap.get(m.clientId);
        if (!client) return;

        const diff = this._dayDiffFromToday(m.date);
        if (diff === null) return;

        const item = {
          id: m.id,
          clientId: client.id,
          clientName: client.name || 'Cliente',
          title: m.title || 'Parcela',
          label: m.installmentLabel || '',
          date: m.date,
          amount: Number(m.total || 0),
          diff
        };

        if (diff < 0) overdue.push(item);
        else if (diff >= 0 && diff <= 2) dueSoon.push(item);
      });

    overdue.sort((a, b) => a.date.localeCompare(b.date));
    dueSoon.sort((a, b) => a.date.localeCompare(b.date));

    return { overdue, dueSoon };
  },

  renderHomeDueBanner() {
    const badgeEl = document.getElementById('home-due-badge');
    const overdueEl = document.getElementById('home-due-overdue');
    const soonEl = document.getElementById('home-due-soon');
    const noteEl = document.getElementById('home-due-note');
    if (!badgeEl || !overdueEl || !soonEl || !noteEl) return;

    const { overdue, dueSoon } = this.getDueAlerts();
    const overdueSum = overdue.reduce((acc, i) => acc + i.amount, 0);
    const soonSum = dueSoon.reduce((acc, i) => acc + i.amount, 0);

    overdueEl.textContent = `${overdue.length} (${this.formatBRL(overdueSum)})`;
    soonEl.textContent = `${dueSoon.length} (${this.formatBRL(soonSum)})`;

    badgeEl.classList.remove('badge-success', 'badge-danger', 'badge-gold');
    if (overdue.length > 0) {
      badgeEl.classList.add('badge-danger');
      badgeEl.textContent = `${overdue.length} vencida(s)`;
      noteEl.textContent = 'Há parcelas vencidas. Toque para abrir os avisos e dar baixa.';
    } else if (dueSoon.length > 0) {
      badgeEl.classList.add('badge-gold');
      badgeEl.textContent = `${dueSoon.length} em 2 dias`;
      noteEl.textContent = 'Existem parcelas próximas do vencimento. Toque para revisar.';
    } else {
      badgeEl.classList.add('badge-success');
      badgeEl.textContent = 'Em dia';
      noteEl.textContent = 'Nenhuma parcela vencida ou nos próximos 2 dias.';
    }
  },

  renderDueAlerts() {
    const summaryEl = document.getElementById('due-alerts-summary');
    const listEl = document.getElementById('due-alerts-list');
    if (!summaryEl || !listEl) return;

    const { overdue, dueSoon } = this.getDueAlerts();
    summaryEl.textContent = `${overdue.length} vencido(s) • ${dueSoon.length} em 2 dias`;

    if (!overdue.length && !dueSoon.length) {
      listEl.innerHTML = `<div class="muted-text">Nenhum pagamento vencido ou próximo do vencimento.</div>`;
      return;
    }

    const renderRow = (item, isOverdue) => {
      const badgeClass = isOverdue ? 'badge-danger' : 'badge-gold';
      const statusText = isOverdue
        ? `Vencido há ${Math.abs(item.diff)}d`
        : item.diff === 0
          ? 'Vence hoje'
          : `Vence em ${item.diff}d`;

      return `
        <div class="move-card" style="padding:9px 10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer;" onclick="app.closeModal('modal-config'); app.openClient('${item.clientId}');">
            <strong style="font-size:0.84rem;color:var(--brand-dark);">${this.escapeHtml(item.clientName)}</strong>
            <span class="badge ${badgeClass}">${statusText}</span>
          </div>
          <div class="muted-text" style="margin-top:3px;">
            ${this.escapeHtml(item.title)} ${item.label ? `(${this.escapeHtml(item.label)})` : ''} • ${this.formatDateBR(item.date)} • ${this.formatBRL(item.amount)}
          </div>
          <div style="margin-top:6px;display:flex;justify-content:flex-end;">
            <button type="button" class="btn-outline" style="padding:4px 10px;font-size:0.76rem;" onclick="event.stopPropagation(); app.markMovementPaid('${item.id}')">
              <i data-lucide="check" style="width:14px;"></i> Marcar como paga
            </button>
          </div>
        </div>
      `;
    };

    listEl.innerHTML = [
      ...overdue.map(item => renderRow(item, true)),
      ...dueSoon.map(item => renderRow(item, false))
    ].join('');

    this.safeIcons();
  },

  formatMonthLabel(ym) {
    if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return 'Mês atual';
    const [y, m] = ym.split('-').map(Number);
    const months = [
      'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
      'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
    ];
    return `${months[m - 1]}/${y}`;
  },

  populateMonthSelector() {
    const select = document.getElementById('select-month');
    if (!select) return;

    const now = new Date();
    const currentYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const set = new Set([currentYM]);

    this.state.movements.forEach(m => {
      if (m.date && /^\d{4}-\d{2}/.test(m.date)) {
        set.add(m.date.slice(0, 7));
      }
    });

    if (this.state.selectedMonth) {
      set.add(this.state.selectedMonth);
    }

    const sorted = Array.from(set).sort((a, b) => b.localeCompare(a));
    if (!sorted.includes(this.state.selectedMonth)) {
      this.state.selectedMonth = currentYM;
    }

    select.innerHTML = sorted
      .map(ym => `<option value="${ym}">${this.formatMonthLabel(ym)}</option>`)
      .join('');
    select.value = this.state.selectedMonth;
  },

  onMonthSelect(ym) {
    if (!ym) return;
    this.state.selectedMonth = ym;
    this.renderKPIs();
    this.renderClients();
  },

  stepMonth(delta) {
    const select = document.getElementById('select-month');
    if (!select || !select.options.length) return;
    const options = Array.from(select.options).map(o => o.value);
    const idx = options.indexOf(this.state.selectedMonth);
    const nextIdx = idx - delta;
    if (nextIdx >= 0 && nextIdx < options.length) {
      this.state.selectedMonth = options[nextIdx];
      select.value = this.state.selectedMonth;
      this.renderKPIs();
      this.renderClients();
    } else {
      this.toast('Sem outros meses registrados nesse sentido');
    }
  },

  renderAll() {
    this.populateMonthSelector();
    this.renderKPIs();
    this.renderHomeDueBanner();
    this.renderClients();
    this.renderManageClients();
    this.renderStock();
    this.renderDueAlerts();
    if (this.state.selectedClientId) {
      this.renderClientMovements(this.state.selectedClientId);
    }
    this.safeIcons();
  },

  navigate(viewName) {
    if (viewName !== this.state.view) {
      this.state.previousView = this.state.view;
    }
    this.state.view = viewName;

    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const target = document.getElementById(`view-${viewName}`);
    if (target) target.classList.add('active');

    document.querySelectorAll('.nav-item[data-target]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.target === viewName);
    });

    const fab = document.getElementById('fab-btn');
    const hideFabViews = ['add-payment', 'add-installment', 'add-product', 'add-client', 'stock'];
    if (fab) fab.style.display = hideFabViews.includes(viewName) ? 'none' : 'flex';

    if (viewName === 'add-client') {
      this.renderManageClients();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
    this.safeIcons();
  },

  backToClient() {
    if (this.state.selectedClientId) {
      this.renderClientMovements(this.state.selectedClientId);
      this.navigate('client');
    } else {
      this.navigate('home');
    }
  },

  handleFabClick() {
    if (this.state.view === 'client' && this.state.selectedClientId) {
      this.openModal('modal-quick-action');
    } else {
      this.navigate('add-client');
    }
  },

  openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('open');
    this.safeIcons();
  },

  closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
  },

  closeModalOnOverlay(event, id) {
    if (event.target.id === id) this.closeModal(id);
  },

  openDatePeriodModal() {
    this.closeModal('modal-extrato-tipo');
    this.openModal('modal-extrato-periodo');
  },

  toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  },

  formatBRL(value) {
    return Number(value || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    });
  },

  formatDateBR(iso) {
    if (!iso) return '—';
    const [y, m, d] = iso.split('-');
    return y && m && d ? `${d}/${m}/${y}` : iso;
  },

  matchesPeriod(dateIso) {
    if (!dateIso || this.state.period === 'all') return true;
    const [y, m] = dateIso.split('-').map(Number);
    if (this.state.period === 'year') {
      const refYear = Number((this.state.selectedMonth || '').split('-')[0]) || new Date().getFullYear();
      return y === refYear;
    }
    const [selY, selM] = (this.state.selectedMonth || '').split('-').map(Number);
    const now = new Date();
    return y === (selY || now.getFullYear()) && m === (selM || (now.getMonth() + 1));
  },

  hasMovementInPeriod(clientId) {
    if (this.state.period === 'all') return true;
    return this.state.movements.some(
      m => m.clientId === clientId && this.matchesPeriod(m.date)
    );
  },

  getClientBalance(clientId) {
    const movs = this.state.movements.filter(m => m.clientId === clientId);
    let productsCount = 0;
    let paymentsCount = 0;
    let sold = 0;
    let paid = 0;
    let pendingPayments = 0;
    let profitSum = 0;
    let lastPayDate = '';

    movs.forEach(m => {
      if (m.type === 'product') {
        const val = Number(m.total || 0);
        productsCount += Number(m.qty || 1);
        sold += val;
        profitSum += Number(m.profit ?? val * 0.3);
      } else if (m.type === 'payment') {
        const isPending = m.status === 'pending';
        if (isPending) {
          pendingPayments += Number(m.total || 0);
        } else {
          paymentsCount += 1;
          paid += Number(m.total || 0);
          if (!lastPayDate || m.date > lastPayDate) lastPayDate = m.date;
        }
      }
    });

    const avgMargin = sold > 0 ? Math.min(1, Math.max(0, profitSum / sold)) : 0.3;
    const netBalance = Number((sold - paid).toFixed(2));
    const effectiveReceivable = Number(Math.max(netBalance, pendingPayments).toFixed(2));

    return {
      productsCount,
      paymentsCount,
      sold,
      paid,
      pendingPayments: Number(pendingPayments.toFixed(2)),
      avgMargin,
      balance: netBalance,
      effectiveReceivable,
      lastPayDate,
      movements: movs.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    };
  },

  setPeriod(period) {
    this.state.period = period;
    document.querySelectorAll('.period-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.period === period);
    });
    const monthBar = document.getElementById('month-filter-bar');
    if (monthBar) {
      monthBar.classList.toggle('hidden', period === 'all');
    }
    this.renderKPIs();
    this.renderClients();
  },

  renderKPIs() {
    const filtered = this.state.movements.filter(m => this.matchesPeriod(m.date));
    let totalSold = 0;
    let totalProfit = 0;
    let totalReceived = 0;

    filtered.forEach(m => {
      if (m.type === 'product') {
        const val = Number(m.total || 0);
        totalSold += val;
        totalProfit += Number(m.profit ?? val * 0.3);
      } else if (m.type === 'payment' && m.status !== 'pending') {
        totalReceived += Number(m.total || 0);
      }
    });

    let toReceive = 0;
    let pendingProfit = 0;
    let debtorsCount = 0;

    this.state.clients.forEach(c => {
      const info = this.getClientBalance(c.id);
      if (info.effectiveReceivable > 0) {
        toReceive += info.effectiveReceivable;
        pendingProfit += info.effectiveReceivable * info.avgMargin;
        debtorsCount += 1;
      }
    });

    const projectedProfit = totalProfit + pendingProfit;

    document.getElementById('kpi-vendido').textContent = this.formatBRL(totalSold);
    document.getElementById('kpi-lucro').textContent = this.formatBRL(totalProfit);
    document.getElementById('kpi-recebido').textContent = this.formatBRL(totalReceived);
    document.getElementById('kpi-receber').textContent = this.formatBRL(toReceive);

    const tagEl = document.getElementById('projection-period-tag');
    const pendingEl = document.getElementById('proj-lucro-pendente');
    const totalEl = document.getElementById('proj-lucro-total');
    const noteEl = document.getElementById('projection-note');

    if (tagEl) {
      if (this.state.period === 'all') tagEl.textContent = 'Todos os períodos';
      else if (this.state.period === 'year') tagEl.textContent = `Ano ${this.state.selectedMonth.slice(0, 4)}`;
      else tagEl.textContent = this.formatMonthLabel(this.state.selectedMonth);
    }
    if (pendingEl) pendingEl.textContent = this.formatBRL(pendingProfit);
    if (totalEl) totalEl.textContent = this.formatBRL(projectedProfit);
    if (noteEl) {
      noteEl.textContent = debtorsCount > 0
        ? `Inclui margem estimada sobre ${this.formatBRL(toReceive)} em aberto/pendente (${debtorsCount} cliente(s)).`
        : 'Sem saldos em aberto no momento; projeção igual ao lucro apurado.';
    }

    const totalProductsCatalog = filtered
      .filter(m => m.type === 'product')
      .reduce((acc, m) => acc + Number(m.qty || 1), 0);

    document.getElementById('count-clients').textContent = this.state.clients.length;
    document.getElementById('count-products').textContent = totalProductsCatalog;
  },

  cycleClientFilter() {
    const order = ['all', 'debtors', 'credit'];
    const labels = {
      all: 'Filtro: Todos os clientes',
      debtors: 'Filtro: Clientes devendo',
      credit: 'Filtro: Clientes em haver / quitados'
    };
    const next = order[(order.indexOf(this.state.clientFilter) + 1) % order.length];
    this.state.clientFilter = next;
    this.renderClients();
    this.toast(labels[next]);
  },

  renderClients() {
    const query = (document.getElementById('search-client')?.value || '').trim().toLowerCase();
    const listEl = document.getElementById('clients-list');
    if (!listEl) return;

    const now = new Date();
    const clients = this.state.clients.filter(c => {
      if (query && !(c.name || '').toLowerCase().includes(query)) return false;
      const info = this.getClientBalance(c.id);
      if (this.state.clientFilter === 'debtors') return info.effectiveReceivable > 0;
      if (this.state.clientFilter === 'credit') return info.effectiveReceivable <= 0;
      return true;
    });

    if (!clients.length) {
      listEl.innerHTML = `<div class="empty-state">Nenhum cliente encontrado.</div>`;
      return;
    }

    listEl.innerHTML = clients.map(c => {
      const info = this.getClientBalance(c.id);
      const lastDate = info.lastPayDate || c.lastPaymentDate;
      let daysText = 'Sem pgto';
      if (lastDate) {
        const diff = Math.max(0, Math.floor((now - new Date(lastDate + 'T12:00:00')) / 86400000));
        daysText = `Últ. pgto ${diff}d`;
      }

      let balanceBadge = `<span class="badge badge-success">Quitado</span>`;
      if (info.effectiveReceivable > 0) {
        balanceBadge = `<span class="badge badge-danger">A receber ${this.formatBRL(info.effectiveReceivable)}</span>`;
      } else if (info.balance < 0) {
        balanceBadge = `<span class="badge badge-success">Haver ${this.formatBRL(Math.abs(info.balance))}</span>`;
      }

      return `
        <div class="client-card" onclick="app.openClient('${c.id}')">
          <div class="avatar-box">${(c.name || '?').charAt(0).toUpperCase()}</div>
          <div class="client-info">
            <div class="client-name">${this.escapeHtml(c.name)}</div>
            <div class="client-obs">${this.escapeHtml(c.notes || 'Sem observação')}</div>
            <div class="badges-row">
              ${balanceBadge}
              <span class="badge badge-neutral">${daysText}</span>
            </div>
          </div>
          <i data-lucide="chevron-right" style="color: var(--text-muted);"></i>
        </div>
      `;
    }).join('');

    this.safeIcons();
  },

  renderManageClients() {
    const listEl = document.getElementById('manage-clients-list');
    const countEl = document.getElementById('manage-clients-count');
    if (countEl) countEl.textContent = this.state.clients.length;
    if (!listEl) return;

    if (!this.state.clients.length) {
      listEl.innerHTML = `<div class="empty-state">Nenhum cliente cadastrado ainda.</div>`;
      return;
    }

    const tierLabels = {
      excelente: 'Excelente',
      bom: 'Bom pagador',
      atencao: 'Atenção'
    };

    listEl.innerHTML = this.state.clients.map(c => {
      const tierText = tierLabels[c.tier] || 'Cliente';
      const info = this.getClientBalance(c.id);
      let balanceText = 'Quitado';
      let balanceClass = 'badge-success';
      if (info.effectiveReceivable > 0) {
        balanceText = `A receber ${this.formatBRL(info.effectiveReceivable)}`;
        balanceClass = 'badge-danger';
      } else if (info.balance < 0) {
        balanceText = `Haver ${this.formatBRL(Math.abs(info.balance))}`;
      }

      return `
        <div class="client-card" style="cursor:default;">
          <div class="avatar-box" style="width:46px;height:46px;cursor:pointer;" onclick="app.openClient('${c.id}')">
            ${(c.name || '?').charAt(0).toUpperCase()}
          </div>
          <div class="client-info" style="cursor:pointer;" onclick="app.openClient('${c.id}')">
            <div class="client-name">${this.escapeHtml(c.name)}</div>
            <div class="client-obs">${this.escapeHtml(c.notes || 'Sem observação')}</div>
            <div class="badges-row">
              <span class="badge badge-neutral">${tierText}</span>
              <span class="badge ${balanceClass}">${balanceText}</span>
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-shrink:0;">
            <button type="button" class="btn-delete-move" onclick="event.stopPropagation(); app.openEditClient('${c.id}')" title="Editar cliente">
              <i data-lucide="pencil" style="width:17px;"></i>
            </button>
            <button type="button" class="btn-delete-move" onclick="event.stopPropagation(); app.removeClient('${c.id}')" title="Excluir cliente" style="color:var(--danger-text);">
              <i data-lucide="trash-2" style="width:17px;"></i>
            </button>
          </div>
        </div>
      `;
    }).join('');

    this.safeIcons();
  },

  openEditClient(clientId) {
    const client = this.state.clients.find(c => c.id === clientId);
    if (!client) return;

    const extra = client.extra || {};
    document.getElementById('edit-cli-id').value = client.id;
    document.getElementById('edit-cli-name').value = client.name || '';
    document.getElementById('edit-cli-tier').value = client.tier || 'excelente';
    document.getElementById('edit-cli-doc').value = extra.doc || '';
    document.getElementById('edit-cli-address').value = extra.address || '';
    document.getElementById('edit-cli-phone').value = extra.phone || '';
    document.getElementById('edit-cli-email').value = extra.email || '';
    document.getElementById('edit-cli-birth').value = extra.birth || '';
    document.getElementById('edit-cli-gender').value = extra.gender || '';
    document.getElementById('edit-cli-notes').value = client.notes === 'Sem observação' ? '' : (client.notes || '');

    this.openModal('modal-edit-client');
  },

  async saveEditedClient(e) {
    e.preventDefault();
    const id = document.getElementById('edit-cli-id').value;
    if (!id) return;

    const patch = {
      name: document.getElementById('edit-cli-name').value.trim(),
      tier: document.getElementById('edit-cli-tier').value,
      notes: document.getElementById('edit-cli-notes').value.trim() || 'Sem observação',
      extra: {
        doc: document.getElementById('edit-cli-doc').value.trim(),
        address: document.getElementById('edit-cli-address').value.trim(),
        phone: document.getElementById('edit-cli-phone').value.trim(),
        email: document.getElementById('edit-cli-email').value.trim(),
        birth: document.getElementById('edit-cli-birth').value,
        gender: document.getElementById('edit-cli-gender').value
      }
    };

    try {
      await db.updateClient(id, patch);
      this.closeModal('modal-edit-client');
      await this.refreshData();
      this.renderAll();
      this.toast('Cliente atualizado!');
    } catch (err) {
      console.error('Erro ao editar cliente:', err);
      this.toast('Erro ao atualizar cliente');
    }
  },

  async removeClient(clientId) {
    const client = this.state.clients.find(c => c.id === clientId);
    if (!client) return;

    const ok = window.confirm(`Deseja realmente excluir o cliente "${client.name}"?`);
    if (!ok) return;

    try {
      const clientMovs = this.state.movements.filter(m => m.clientId === clientId);
      await Promise.all(clientMovs.map(m => db.deleteMovement(m.id)));
      await db.deleteClient(clientId);

      if (this.state.selectedClientId === clientId) {
        this.state.selectedClientId = null;
      }

      await this.refreshData();
      this.renderAll();
      this.toast('Cliente excluído!');
    } catch (err) {
      console.error('Erro ao excluir cliente:', err);
      this.toast('Não foi possível excluir o cliente');
    }
  },

  openClient(clientId) {
    this.state.selectedClientId = clientId;
    this.renderClientMovements(clientId);
    this.navigate('client');
  },

  renderClientMovements(clientId) {
    const client = this.state.clients.find(c => c.id === clientId);
    if (!client) return;

    const info = this.getClientBalance(clientId);
    document.getElementById('client-view-name').textContent = client.name;
    document.getElementById('client-count-products').textContent = info.productsCount;
    document.getElementById('client-count-payments').textContent = info.paymentsCount;

    const saldoBox = document.getElementById('client-saldo-box');
    const saldoVal = document.getElementById('client-saldo-value');
    const saldoStatus = document.getElementById('client-saldo-status');

    saldoBox.classList.remove('haver', 'quitado');
    if (info.balance > 0) {
      saldoVal.textContent = this.formatBRL(info.balance);
      saldoStatus.textContent = 'Cliente deve';
    } else if (info.balance < 0) {
      saldoBox.classList.add('haver');
      saldoVal.textContent = this.formatBRL(Math.abs(info.balance));
      saldoStatus.textContent = 'Crédito em haver com a cliente';
    } else {
      saldoBox.classList.add('quitado');
      saldoVal.textContent = 'R$ 0,00';
      saldoStatus.textContent = 'Conta quitada';
    }

    const listEl = document.getElementById('movements-list');
    if (!info.movements.length) {
      listEl.innerHTML = `<div class="empty-state">Nenhuma movimentação registrada. Toque em <strong>+</strong> para adicionar.</div>`;
      return;
    }

    listEl.innerHTML = info.movements.map(m => {
      if (m.type === 'payment') {
        const isPending = m.status === 'pending';
        const diff = isPending ? this._dayDiffFromToday(m.date) : null;
        const statusBadge = isPending
          ? (diff !== null && diff < 0
              ? `<span class="badge badge-danger">Vencida • ${this.formatBRL(m.total)}</span>`
              : `<span class="badge badge-gold">Pendente • ${this.formatBRL(m.total)}</span>`)
          : `<span class="badge badge-success">Valor pago ${this.formatBRL(m.total)}</span>`;

        return `
          <div class="move-card payment">
            <div class="move-top">
              <div class="avatar-box" style="width:42px;height:42px;background:${isPending ? 'rgba(184,147,82,0.16)' : 'var(--success-bg)'};color:${isPending ? 'var(--brand-dark)' : 'var(--success-text)'};">
                <i data-lucide="${isPending ? 'clock' : 'check-circle-2'}"></i>
              </div>
              <div>
                <div class="move-title">${this.escapeHtml(m.title)} ${m.installmentLabel ? `(${m.installmentLabel})` : ''}</div>
                <div class="move-date">${this.formatDateBR(m.date)} • ${this.escapeHtml(m.description || 'Pagamento')}</div>
              </div>
              <button class="btn-delete-move" onclick="app.removeMovement('${m.id}')" title="Excluir">
                <i data-lucide="trash-2" style="width:16px;"></i>
              </button>
            </div>
            <div class="badges-row" style="align-items:center;justify-content:space-between;">
              ${statusBadge}
              ${isPending ? `
                <button type="button" class="btn-outline" style="padding:4px 10px;font-size:0.76rem;" onclick="app.markMovementPaid('${m.id}')">
                  <i data-lucide="check" style="width:14px;"></i> Dar baixa
                </button>
              ` : ''}
            </div>
          </div>
        `;
      }

      const commission = Number(m.profit ?? m.total * 0.3);
      const pct = m.profitPercent ?? 30;
      const thumb = m.photo
        ? `<img src="${m.photo}" alt="${this.escapeHtml(m.title)}" />`
        : `<i data-lucide="gem"></i>`;

      return `
        <div class="move-card">
          <div class="move-top">
            <div class="avatar-box" style="width:46px;height:46px;">${thumb}</div>
            <div>
              <div class="move-title">${this.escapeHtml(m.title)}</div>
              <div class="move-date">${this.formatDateBR(m.date)}</div>
            </div>
            <div style="margin-left:auto;display:flex;gap:4px;">
              <button class="btn-delete-move" onclick="app.openEditMovement('${m.id}')" title="Editar produto">
                <i data-lucide="pencil" style="width:16px;"></i>
              </button>
              <button class="btn-delete-move" onclick="app.removeMovement('${m.id}')" title="Excluir">
                <i data-lucide="trash-2" style="width:16px;"></i>
              </button>
            </div>
          </div>
          <div class="badges-row">
            <span class="badge badge-neutral">Qtd: ${m.qty}</span>
            <span class="badge badge-neutral">Unit: ${this.formatBRL(m.unitPrice)}</span>
            <span class="badge badge-gold">Total: ${this.formatBRL(m.total)}</span>
          </div>
          <div class="move-commission">Ganho / Comissão (${pct}%): ${this.formatBRL(commission)}</div>
        </div>
      `;
    }).join('');

    this.safeIcons();
  },

  async markMovementPaid(movementId) {
    const mov = this.state.movements.find(m => m.id === movementId);
    if (!mov) return;

    const paidAt = new Date().toISOString().split('T')[0];

    try {
      await db.updateMovement(movementId, {
        status: 'paid',
        paidAt
      });
      await db.updateClient(mov.clientId, { lastPaymentDate: paidAt });
      await this.refreshData();
      this.renderAll();
      this.toast('Parcela marcada como paga!');
    } catch (err) {
      console.error('Erro ao dar baixa na parcela:', err);
      this.toast('Erro ao dar baixa na parcela');
    }
  },

  openEditMovement(movementId) {
    const mov = this.state.movements.find(m => m.id === movementId && m.type === 'product');
    if (!mov) return;

    document.getElementById('edit-mov-id').value = mov.id;
    document.getElementById('edit-mov-name').value = mov.title || '';
    document.getElementById('edit-mov-price').value = Number(mov.unitPrice || 0);
    document.getElementById('edit-mov-qty').value = Math.max(1, Number(mov.qty || 1));
    document.getElementById('edit-mov-percent').value = Number(mov.profitPercent ?? 30);
    document.getElementById('edit-mov-date').value = mov.date || new Date().toISOString().split('T')[0];

    this.state.uploads.editMovImgData = mov.photo || '';
    const preview = document.getElementById('edit-mov-img-preview');
    preview.innerHTML = mov.photo
      ? `<img src="${mov.photo}" alt="${this.escapeHtml(mov.title)}" />`
      : `<i data-lucide="image"></i>`;

    this.updateEditMovementPreview();
    this.openModal('modal-edit-movement');
  },

  updateEditMovementPreview() {
    const price = Number(document.getElementById('edit-mov-price')?.value || 0);
    const qty = Math.max(1, Number(document.getElementById('edit-mov-qty')?.value || 1));
    const pct = Math.min(100, Math.max(0, Number(document.getElementById('edit-mov-percent')?.value || 0)));
    const total = price * qty;
    const profit = total * (pct / 100);
    const el = document.getElementById('edit-mov-preview');
    if (el) el.textContent = `${this.formatBRL(total)} / ${this.formatBRL(profit)}`;
  },

  async saveEditedMovement(e) {
    e.preventDefault();
    const id = document.getElementById('edit-mov-id').value;
    const existing = this.state.movements.find(m => m.id === id);
    if (!existing) return;

    const title = document.getElementById('edit-mov-name').value.trim();
    const unitPrice = Number(document.getElementById('edit-mov-price').value);
    const qty = Math.max(1, Number(document.getElementById('edit-mov-qty').value || 1));
    const profitPercent = Math.min(100, Math.max(0, Number(document.getElementById('edit-mov-percent').value ?? 30)));
    const date = document.getElementById('edit-mov-date').value;
    const total = Number((unitPrice * qty).toFixed(2));
    const profit = Number((total * (profitPercent / 100)).toFixed(2));
    const photo = this.state.uploads.editMovImgData || '';

    const patch = {
      title,
      unitPrice,
      qty,
      total,
      profitPercent,
      profit,
      date,
      photo
    };

    try {
      await db.updateMovement(id, patch);
      this.closeModal('modal-edit-movement');
      await this.refreshData();
      this.renderAll();
      this.toast('Produto atualizado!');
    } catch (err) {
      console.error('Erro ao editar produto:', err);
      this.toast('Não foi possível salvar a alteração');
    }
  },

  async removeMovement(movementId) {
    try {
      await db.deleteMovement(movementId);
      await this.refreshData();
      this.renderAll();
      this.toast('Movimentação removida');
    } catch (err) {
      console.error('Erro ao excluir movimentação:', err);
      this.toast('Não foi possível excluir');
    }
  },

  async savePayment(e) {
    e.preventDefault();
    const clientId = this.state.selectedClientId;
    if (!clientId) return;

    const value = Number(document.getElementById('pay-value').value);
    const desc = document.getElementById('pay-desc').value.trim() || 'Pagamento único';
    const date = document.getElementById('pay-date').value;

    try {
      await db.addMovement({
        clientId,
        type: 'payment',
        status: 'paid',
        paidAt: date,
        title: 'Pagamento único',
        installmentLabel: '1/1',
        qty: 1,
        unitPrice: value,
        total: value,
        date,
        description: desc
      });

      await db.updateClient(clientId, { lastPaymentDate: date });
      document.getElementById('form-payment').reset();
      this.setDefaultDates();
      await this.refreshData();
      this.renderAll();
      this.backToClient();
      this.toast('Pagamento registrado!');
    } catch (err) {
      console.error('Erro ao registrar pagamento:', err);
      this.toast('Erro ao salvar pagamento');
    }
  },

  calcInstallmentPreview() {
    const total = Number(document.getElementById('inst-total').value || 0);
    const count = Number(document.getElementById('inst-count').value || 1);
    document.getElementById('inst-preview-val').textContent = this.formatBRL(total / count);
  },

  async saveInstallment(e) {
    e.preventDefault();
    const clientId = this.state.selectedClientId;
    if (!clientId) return;

    const total = Number(document.getElementById('inst-total').value);
    const count = Number(document.getElementById('inst-count').value);
    const desc = document.getElementById('inst-desc').value.trim() || 'Parcelamento';
    const baseDate = new Date(document.getElementById('inst-date').value + 'T12:00:00');
    const unitVal = Number((total / count).toFixed(2));

    try {
      for (let i = 0; i < count; i++) {
        const d = new Date(baseDate);
        d.setMonth(d.getMonth() + i);
        const iso = d.toISOString().split('T')[0];

        await db.addMovement({
          clientId,
          type: 'payment',
          status: 'pending',
          title: `Parcela ${desc}`,
          installmentLabel: `${i + 1}/${count}`,
          qty: 1,
          unitPrice: unitVal,
          total: unitVal,
          date: iso,
          description: `${desc} (${i + 1}/${count})`
        });
      }

      document.getElementById('form-installment').reset();
      this.calcInstallmentPreview();
      this.setDefaultDates();
      await this.refreshData();
      this.renderAll();
      this.backToClient();
      this.toast(`${count} parcela(s) pendente(s) gerada(s)!`);
    } catch (err) {
      console.error('Erro ao gerar parcelamento:', err);
      this.toast('Erro ao gerar parcelamento');
    }
  },

  toggleProfitType() {
    const type = document.querySelector('input[name="profit-type"]:checked').value;
    document.getElementById('profit-percent-box').style.display = type === 'percent' ? 'block' : 'none';
    document.getElementById('profit-cost-box').style.display = type === 'cost' ? 'block' : 'none';
    this.updateProfitPreview();
  },

  stepQty(delta) {
    const input = document.getElementById('prod-qty');
    input.value = Math.max(1, Number(input.value || 1) + delta);
    this.updateProfitPreview();
  },

  updateProfitPreview() {
    const price = Number(document.getElementById('prod-price').value || 0);
    const qty = Math.max(1, Number(document.getElementById('prod-qty').value || 1));
    const type = document.querySelector('input[name="profit-type"]:checked').value;
    const pct = Number(document.getElementById('prod-percent').value || 0);
    document.getElementById('prod-percent-label').textContent = `${pct}%`;

    const total = price * qty;
    let profit = 0;

    if (type === 'percent') {
      profit = total * (pct / 100);
    } else {
      const costUnit = Number(document.getElementById('prod-cost').value || 0);
      profit = Math.max(0, (price - costUnit) * qty);
    }

    document.getElementById('prod-total-preview').textContent =
      `${this.formatBRL(total)} / ${this.formatBRL(profit)}`;
  },

  async saveProduct(e) {
    e.preventDefault();
    const clientId = this.state.selectedClientId;
    if (!clientId) return;

    const name = document.getElementById('prod-name').value.trim();
    const price = Number(document.getElementById('prod-price').value);
    const date = document.getElementById('prod-date').value;
    const qty = Math.max(1, Number(document.getElementById('prod-qty').value || 1));
    const type = document.querySelector('input[name="profit-type"]:checked').value;
    const pct = Number(document.getElementById('prod-percent').value || 30);
    const costUnit = Number(document.getElementById('prod-cost').value || 0);
    const total = Number((price * qty).toFixed(2));
    const profit = type === 'percent'
      ? Number((total * (pct / 100)).toFixed(2))
      : Number(Math.max(0, (price - costUnit) * qty).toFixed(2));

    const photo = this.state.uploads.prodImgData || '';

    try {
      await db.addMovement({
        clientId,
        type: 'product',
        title: name,
        qty,
        unitPrice: price,
        total,
        profitPercent: type === 'percent' ? pct : Math.round((profit / (total || 1)) * 100),
        profit,
        date,
        photo
      });

      await db.upsertStockItem({ name, price, profitPercent: pct, photo, deltaQty: -qty });

      document.getElementById('form-product').reset();
      this.state.uploads.prodImgData = '';
      document.getElementById('prod-img-preview').innerHTML = `<i data-lucide="image"></i>`;
      this.updateProfitPreview();
      this.setDefaultDates();

      await this.refreshData();
      this.renderAll();
      this.backToClient();
      this.toast('Produto adicionado!');
    } catch (err) {
      console.error('Erro ao adicionar produto:', err);
      this.toast('Erro ao salvar produto');
    }
  },

  toggleClientExtra() {
    const box = document.getElementById('client-extra-fields');
    const btn = document.getElementById('btn-toggle-extra');
    const isOpen = box.style.display === 'block';
    box.style.display = isOpen ? 'none' : 'block';
    btn.innerHTML = isOpen
      ? `<i data-lucide="chevron-down"></i> Quer adicionar mais detalhes?`
      : `<i data-lucide="chevron-up"></i> Ocultar campos opcionais`;
    this.safeIcons();
  },

  async saveClient(e) {
    e.preventDefault();
    const name = document.getElementById('cli-name').value.trim();
    const tier = document.getElementById('cli-tier').value;
    const notes = document.getElementById('cli-notes').value.trim() || 'Sem observação';

    try {
      await db.addClient({
        name,
        tier,
        photo: '',
        notes,
        lastPaymentDate: '',
        extra: {
          doc: document.getElementById('cli-doc').value.trim(),
          address: document.getElementById('cli-address').value.trim(),
          phone: document.getElementById('cli-phone').value.trim(),
          email: document.getElementById('cli-email').value.trim(),
          birth: document.getElementById('cli-birth').value,
          gender: document.getElementById('cli-gender').value
        }
      });

      document.getElementById('form-client').reset();

      await this.refreshData();
      this.renderAll();
      this.toast('Cliente cadastrado!');
    } catch (err) {
      console.error('Erro ao cadastrar cliente:', err);
      this.toast('Erro ao cadastrar cliente');
    }
  },

  async saveStockItem(e) {
    e.preventDefault();
    const name = document.getElementById('stk-name').value.trim();
    const price = Number(document.getElementById('stk-price').value);
    const profitPercent = Number(document.getElementById('stk-percent').value ?? 30);
    const qty = Math.max(1, Number(document.getElementById('stk-qty').value || 1));
    const photo = this.state.uploads.stkImgData || '';

    try {
      await db.upsertStockItem({
        name,
        price,
        profitPercent,
        photo,
        qty,
        deltaQty: 0
      });

      document.getElementById('form-stock').reset();
      document.getElementById('stk-percent').value = 30;
      document.getElementById('stk-qty').value = 1;
      this.state.uploads.stkImgData = '';
      document.getElementById('stk-img-preview').innerHTML = `<i data-lucide="image"></i>`;

      this.closeModal('modal-add-stock');
      await this.refreshData();
      this.renderStock();
      this.safeIcons();
      this.toast('Produto adicionado ao estoque!');
    } catch (err) {
      console.error('Erro ao salvar estoque:', err);
      this.toast('Erro ao salvar no estoque');
    }
  },

  openEditStock(stockId) {
    const item = this.state.stock.find(s => s.id === stockId);
    if (!item) return;

    document.getElementById('edit-stk-id').value = item.id;
    document.getElementById('edit-stk-name').value = item.name || '';
    document.getElementById('edit-stk-price').value = Number(item.price || 0);
    document.getElementById('edit-stk-percent').value = Number(item.profitPercent ?? 30);
    document.getElementById('edit-stk-qty').value = Math.max(0, Number(item.qty || 0));

    this.state.uploads.editStkImgData = item.photo || '';
    const preview = document.getElementById('edit-stk-img-preview');
    preview.innerHTML = item.photo
      ? `<img src="${item.photo}" alt="${this.escapeHtml(item.name)}" />`
      : `<i data-lucide="image"></i>`;

    this.openModal('modal-edit-stock');
  },

  async saveEditedStockItem(e) {
    e.preventDefault();
    const id = document.getElementById('edit-stk-id').value;
    const existing = this.state.stock.find(s => s.id === id);
    if (!existing) return;

    const patch = {
      name: document.getElementById('edit-stk-name').value.trim(),
      price: Number(document.getElementById('edit-stk-price').value),
      profitPercent: Math.min(100, Math.max(0, Number(document.getElementById('edit-stk-percent').value ?? 30))),
      qty: Math.max(0, Number(document.getElementById('edit-stk-qty').value || 0)),
      photo: this.state.uploads.editStkImgData || ''
    };

    try {
      await db.updateStockItem(id, patch);
      this.closeModal('modal-edit-stock');
      await this.refreshData();
      this.renderStock();
      this.safeIcons();
      this.toast('Item do estoque atualizado!');
    } catch (err) {
      console.error('Erro ao editar estoque:', err);
      this.toast('Erro ao atualizar item');
    }
  },

  renderStock() {
    const listEl = document.getElementById('stock-list');
    if (!listEl) return;

    if (!this.state.stock.length) {
      listEl.innerHTML = `<div class="empty-state">Nenhum item no estoque ainda.</div>`;
      return;
    }

    listEl.innerHTML = this.state.stock.map(item => `
      <div class="client-card">
        <div class="avatar-box" onclick="app.useStockItem('${item.id}')">
          ${item.photo ? `<img src="${item.photo}" alt="${this.escapeHtml(item.name)}" />` : `<i data-lucide="gem"></i>`}
        </div>
        <div class="client-info" onclick="app.useStockItem('${item.id}')">
          <div class="client-name">${this.escapeHtml(item.name)}</div>
          <div class="client-obs">Unit: ${this.formatBRL(item.price)} • Comissão: ${item.profitPercent ?? 30}%</div>
          <div class="badges-row">
            <span class="badge badge-gold">Estoque: ${item.qty}</span>
          </div>
        </div>
        <button type="button" class="btn-delete-move" onclick="event.stopPropagation(); app.openEditStock('${item.id}')" title="Editar item">
          <i data-lucide="pencil" style="width:16px;"></i>
        </button>
        <i data-lucide="plus-circle" style="color: var(--brand-gold); cursor:pointer;" onclick="app.useStockItem('${item.id}')" title="Usar no cliente"></i>
      </div>
    `).join('');

    this.safeIcons();
  },

  useStockItem(stockId) {
    const item = this.state.stock.find(s => s.id === stockId);
    if (!item) return;

    if (!this.state.selectedClientId) {
      this.toast('Abra um cliente primeiro para lançar do estoque');
      this.navigate('home');
      return;
    }

    document.getElementById('prod-name').value = item.name;
    document.getElementById('prod-price').value = item.price;
    document.getElementById('prod-percent').value = item.profitPercent ?? 30;
    document.getElementById('prod-qty').value = 1;
    if (item.photo) {
      this.state.uploads.prodImgData = item.photo;
      document.getElementById('prod-img-preview').innerHTML = `<img src="${item.photo}" alt="${this.escapeHtml(item.name)}" />`;
    }
    this.updateProfitPreview();
    this.navigate('add-product');
  },

  loadLogoDataUrl(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          resolve({
            dataUrl: canvas.toDataURL('image/png'),
            width: canvas.width,
            height: canvas.height
          });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  },

  async generateExtrato(mode) {
    const client = this.state.clients.find(c => c.id === this.state.selectedClientId);
    if (!client) return;

    this.closeModal('modal-extrato-tipo');
    this.closeModal('modal-extrato-periodo');

    let movs = this.state.movements
      .filter(m => m.clientId === client.id)
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    let periodLabel = 'Extrato Total';
    if (mode === 'period') {
      const start = document.getElementById('ext-date-start').value;
      const end = document.getElementById('ext-date-end').value;
      if (start) movs = movs.filter(m => m.date >= start);
      if (end) movs = movs.filter(m => m.date <= end);
      periodLabel = `Período: ${this.formatDateBR(start)} até ${this.formatDateBR(end)}`;
    }

    if (!window.jspdf || !window.jspdf.jsPDF) {
      this.toast('Biblioteca de PDF não carregada');
      return;
    }

    const logoData = await this.loadLogoDataUrl('logoes.png');
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const pageWidth = doc.internal.pageSize.getWidth();
    let y = 16;

    if (logoData && logoData.dataUrl) {
      const maxW = 54;
      const maxH = 18;
      const ratio = Math.min(maxW / logoData.width, maxH / logoData.height);
      const drawW = logoData.width * ratio;
      const drawH = logoData.height * ratio;
      doc.addImage(logoData.dataUrl, 'PNG', (pageWidth - drawW) / 2, y - 4, drawW, drawH);
      y += drawH + 2;
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(62, 44, 28);
      doc.text('SEVERO ESSENCE', pageWidth / 2, y, { align: 'center' });
      y += 6;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(184, 147, 82);
    doc.text('EXTRATO DE COMPRAS', pageWidth / 2, y, { align: 'center' });

    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(80, 70, 60);
    doc.text('Gerado pelo vendedor(a) Suzan Severo', pageWidth / 2, y, { align: 'center' });

    y += 5;
    doc.text(periodLabel, pageWidth / 2, y, { align: 'center' });

    y += 7;
    doc.setDrawColor(232, 222, 200);
    doc.line(14, y, pageWidth - 14, y);
    y += 6;
    doc.setFontSize(8);
    doc.setTextColor(124, 106, 89);
    doc.text('CLIENTE', pageWidth / 2, y, { align: 'center' });
    y += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(62, 44, 28);
    doc.text(`Nome: ${client.name}`, pageWidth / 2, y, { align: 'center' });
    y += 4;
    doc.line(14, y, pageWidth - 14, y);

    let balance = 0;
    const rows = movs.map((m, idx) => {
      const isPayment = m.type === 'payment';
      const isPending = isPayment && m.status === 'pending';

      if (isPayment && !isPending) {
        balance -= Number(m.total || 0);
      } else if (!isPayment) {
        balance += Number(m.total || 0);
      }

      const qtyLabel = isPayment ? (m.installmentLabel || '1/1') : String(m.qty);
      const rowTotal = isPayment
        ? (isPending ? `Pend. ${this.formatBRL(m.total)}` : `- ${this.formatBRL(m.total)}`)
        : this.formatBRL(m.total);

      return [
        String(idx + 1),
        m.title || '',
        qtyLabel,
        this.formatBRL(m.unitPrice),
        rowTotal,
        this.formatDateBR(m.date)
      ];
    });

    y += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(62, 44, 28);
    doc.text('Itens do Extrato', 14, y);

    doc.autoTable({
      startY: y + 3,
      head: [['#', 'Descrição', 'Qtd./Parc.', 'Vlr. Unit./Parc.', 'Vlr. Total', 'Data']],
      body: rows,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 9,
        cellPadding: 3,
        textColor: [47, 36, 27],
        lineColor: [232, 222, 200],
        lineWidth: 0.2
      },
      headStyles: {
        fillColor: [245, 236, 224],
        textColor: [62, 44, 28],
        fontStyle: 'bold'
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 62 },
        2: { cellWidth: 22, halign: 'center' },
        3: { cellWidth: 30, halign: 'right' },
        4: { cellWidth: 32, halign: 'right' },
        5: { cellWidth: 26, halign: 'right' }
      },
      margin: { left: 14, right: 14 }
    });

    let finalY = (doc.lastAutoTable ? doc.lastAutoTable.finalY : y + 10) + 10;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(47, 36, 27);
    doc.text(`Total de itens no extrato: ${movs.length}`, 14, finalY);

    finalY += 6;
    doc.setDrawColor(200, 192, 180);
    doc.line(14, finalY, pageWidth - 14, finalY);

    finalY += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(62, 44, 28);
    doc.text('TOTAL A PAGAR:', pageWidth / 2 - 22, finalY, { align: 'right' });
    doc.setTextColor(184, 74, 57);
    doc.text(this.formatBRL(balance), pageWidth / 2 - 18, finalY, { align: 'left' });

    finalY += 6;
    doc.setDrawColor(200, 192, 180);
    doc.line(14, finalY, pageWidth - 14, finalY);

    const generatedStr = new Date().toLocaleString('pt-BR');
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(124, 106, 89);
      doc.text(`Relatório gerado em: ${generatedStr}  |  Severo Essence`, 14, 287);
      doc.text(`Página ${i} de ${pageCount}`, pageWidth - 14, 287, { align: 'right' });
    }

    const safeClient = client.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    doc.save(`Extrato-${safeClient}.pdf`);
    this.toast('PDF baixado com sucesso!');
  },

  handleImageSelect(event, previewId, stateKey) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSide = 480;
        let { width, height } = img;
        if (width > height && width > maxSide) {
          height = (height * maxSide) / width;
          width = maxSide;
        } else if (height > maxSide) {
          width = (width * maxSide) / height;
          height = maxSide;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.72);

        this.state.uploads[stateKey] = compressed;
        document.getElementById(previewId).innerHTML = `<img src="${compressed}" alt="Preview" />`;
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  },

  startVoiceSearch(inputId) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      this.toast('Busca por voz não suportada neste navegador');
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = 'pt-BR';
    rec.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      const el = document.getElementById(inputId);
      if (el) {
        el.value = transcript;
        el.dispatchEvent(new Event('input'));
      }
    };
    rec.start();
    this.toast('Ouvindo...');
  },

  updateCounter(el, counterId, max) {
    document.getElementById(counterId).textContent = `${el.value.length}/${max}`;
  },

  escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
};
