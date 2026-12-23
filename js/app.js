/**
 * Aplicação Principal — Severo Essence Semijoias
 * Depende de: js/db.js e html2pdf.js
 */

const app = {
  state: {
    view: 'home',
    previousView: 'home',
    period: 'month',
    clientFilter: 'all',
    selectedClientId: null,
    clients: [],
    movements: [],
    stock: [],
    uploads: {
      prodImgData: '',
      stkImgData: ''
    },
    lastExtratoText: '',
    lastExtratoFileName: 'Severo-Essence-Extrato.pdf'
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
    try {
      await this.refreshData();
    } catch (err) {
      console.error('Erro ao carregar dados:', err);
      this.toast('Erro ao carregar dados locais');
    }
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
    this.state.clients = clients;
    this.state.movements = movements;
    this.state.stock = stock;
  },

  renderAll() {
    this.renderKPIs();
    this.renderClients();
    this.renderStock();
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
    const hideFabViews = ['add-payment', 'add-installment', 'add-product', 'add-client', 'extrato', 'stock'];
    fab.style.display = hideFabViews.includes(viewName) ? 'none' : 'flex';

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
    const now = new Date();
    const [y, m] = dateIso.split('-').map(Number);
    if (this.state.period === 'year') return y === now.getFullYear();
    return y === now.getFullYear() && m === (now.getMonth() + 1);
  },

  getClientBalance(clientId) {
    const movs = this.state.movements.filter(m => m.clientId === clientId);
    let productsCount = 0;
    let paymentsCount = 0;
    let sold = 0;
    let paid = 0;
    let lastPayDate = '';

    movs.forEach(m => {
      if (m.type === 'product') {
        productsCount += Number(m.qty || 1);
        sold += Number(m.total || 0);
      } else if (m.type === 'payment') {
        paymentsCount += 1;
        paid += Number(m.total || 0);
        if (!lastPayDate || m.date > lastPayDate) lastPayDate = m.date;
      }
    });

    return {
      productsCount,
      paymentsCount,
      sold,
      paid,
      balance: Number((sold - paid).toFixed(2)),
      lastPayDate,
      movements: movs.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    };
  },

  setPeriod(period) {
    this.state.period = period;
    document.querySelectorAll('.period-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.period === period);
    });
    this.renderKPIs();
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
      } else if (m.type === 'payment') {
        totalReceived += Number(m.total || 0);
      }
    });

    let toReceive = 0;
    this.state.clients.forEach(c => {
      const bal = this.getClientBalance(c.id).balance;
      if (bal > 0) toReceive += bal;
    });

    document.getElementById('kpi-vendido').textContent = this.formatBRL(totalSold);
    document.getElementById('kpi-lucro').textContent = this.formatBRL(totalProfit);
    document.getElementById('kpi-recebido').textContent = this.formatBRL(totalReceived);
    document.getElementById('kpi-receber').textContent = this.formatBRL(toReceive);

    const totalProductsCatalog = this.state.movements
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
      if (query && !c.name.toLowerCase().includes(query)) return false;
      const bal = this.getClientBalance(c.id).balance;
      if (this.state.clientFilter === 'debtors') return bal > 0;
      if (this.state.clientFilter === 'credit') return bal <= 0;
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
      if (info.balance > 0) {
        balanceBadge = `<span class="badge badge-danger">Devendo ${this.formatBRL(info.balance)}</span>`;
      } else if (info.balance < 0) {
        balanceBadge = `<span class="badge badge-success">Haver ${this.formatBRL(Math.abs(info.balance))}</span>`;
      }

      return `
        <div class="client-card" onclick="app.openClient('${c.id}')">
          <div class="avatar-box">${c.name.charAt(0).toUpperCase()}</div>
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
        return `
          <div class="move-card payment">
            <div class="move-top">
              <div class="avatar-box" style="width:42px;height:42px;background:var(--success-bg);color:var(--success-text);">
                <i data-lucide="check-circle-2"></i>
              </div>
              <div>
                <div class="move-title">${this.escapeHtml(m.title)} ${m.installmentLabel ? `(${m.installmentLabel})` : ''}</div>
                <div class="move-date">${this.formatDateBR(m.date)} • ${this.escapeHtml(m.description || 'Pagamento')}</div>
              </div>
              <button class="btn-delete-move" onclick="app.removeMovement('${m.id}')" title="Excluir">
                <i data-lucide="trash-2" style="width:16px;"></i>
              </button>
            </div>
            <div class="badges-row">
              <span class="badge badge-success">Valor pago ${this.formatBRL(m.total)}</span>
            </div>
          </div>
        `;
      }

      const commission = Number(m.profit ?? m.total * 0.3);
      const pct = m.profitPercent ?? 30;
      const thumb = m.photo
        ? `<img src="${m.photo}" alt="${m.title}" />`
        : `<i data-lucide="gem"></i>`;

      return `
        <div class="move-card">
          <div class="move-top">
            <div class="avatar-box" style="width:46px;height:46px;">${thumb}</div>
            <div>
              <div class="move-title">${this.escapeHtml(m.title)}</div>
              <div class="move-date">${this.formatDateBR(m.date)}</div>
            </div>
            <button class="btn-delete-move" onclick="app.removeMovement('${m.id}')" title="Excluir">
              <i data-lucide="trash-2" style="width:16px;"></i>
            </button>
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

  async removeMovement(movementId) {
    await db.deleteMovement(movementId);
    await this.refreshData();
    this.renderAll();
    this.toast('Movimentação removida');
  },

  async savePayment(e) {
    e.preventDefault();
    const clientId = this.state.selectedClientId;
    if (!clientId) return;

    const value = Number(document.getElementById('pay-value').value);
    const desc = document.getElementById('pay-desc').value.trim() || 'Pagamento único';
    const date = document.getElementById('pay-date').value;

    await db.addMovement({
      clientId,
      type: 'payment',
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

    for (let i = 0; i < count; i++) {
      const d = new Date(baseDate);
      d.setMonth(d.getMonth() + i);
      const iso = d.toISOString().split('T')[0];

      await db.addMovement({
        clientId,
        type: 'payment',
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
    this.toast(`${count} parcela(s) gerada(s)!`);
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

    const created = await db.addClient({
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
    this.openClient(created.id);
    this.toast('Cliente cadastrado!');
  },

  async saveStockItem(e) {
    e.preventDefault();
    const name = document.getElementById('stk-name').value.trim();
    const price = Number(document.getElementById('stk-price').value);
    const profitPercent = Number(document.getElementById('stk-percent').value ?? 30);
    const qty = Math.max(1, Number(document.getElementById('stk-qty').value || 1));
    const photo = this.state.uploads.stkImgData || '';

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
  },

  renderStock() {
    const listEl = document.getElementById('stock-list');
    if (!listEl) return;

    if (!this.state.stock.length) {
      listEl.innerHTML = `<div class="empty-state">Nenhum item no estoque ainda.</div>`;
      return;
    }

    listEl.innerHTML = this.state.stock.map(item => `
      <div class="client-card" onclick="app.useStockItem('${item.id}')">
        <div class="avatar-box">
          ${item.photo ? `<img src="${item.photo}" alt="${item.name}" />` : `<i data-lucide="gem"></i>`}
        </div>
        <div class="client-info">
          <div class="client-name">${this.escapeHtml(item.name)}</div>
          <div class="client-obs">Unit: ${this.formatBRL(item.price)} • Comissão: ${item.profitPercent ?? 30}%</div>
          <div class="badges-row">
            <span class="badge badge-gold">Estoque: ${item.qty}</span>
          </div>
        </div>
        <i data-lucide="plus-circle" style="color: var(--brand-gold);"></i>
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
      document.getElementById('prod-img-preview').innerHTML = `<img src="${item.photo}" alt="${item.name}" />`;
    }
    this.updateProfitPreview();
    this.navigate('add-product');
  },

  generateExtrato(mode) {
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

    document.getElementById('ext-client-name').textContent = `Nome: ${client.name}`;
    document.getElementById('ext-period-label').textContent = periodLabel;

    let balance = 0;
    const tbody = document.getElementById('ext-tbody');
    tbody.innerHTML = movs.map((m, idx) => {
      const isPayment = m.type === 'payment';
      balance += isPayment ? -Number(m.total || 0) : Number(m.total || 0);
      const qtyLabel = isPayment ? (m.installmentLabel || '1/1') : m.qty;
      const rowTotal = isPayment ? `- ${this.formatBRL(m.total)}` : this.formatBRL(m.total);

      return `
        <tr>
          <td>${idx + 1}</td>
          <td>${this.escapeHtml(m.title)}</td>
          <td>${qtyLabel}</td>
          <td>${this.formatBRL(m.unitPrice)}</td>
          <td>${rowTotal}</td>
          <td>${this.formatDateBR(m.date)}</td>
        </tr>
      `;
    }).join('');

    const generatedStr = new Date().toLocaleString('pt-BR');
    const estimatedPages = Math.max(1, Math.ceil(movs.length / 18));

    document.getElementById('ext-total-items').textContent = movs.length;
    document.getElementById('ext-total-pay').textContent = this.formatBRL(balance);
    document.getElementById('ext-generated-at').innerHTML =
      `Relatório gerado em: ${generatedStr}<br />Severo Essence`;
    document.getElementById('ext-bottom-left').innerHTML =
      `Relatório gerado em: ${generatedStr}<br />Severo Essence`;
    document.getElementById('ext-page-label').textContent = `Página 1 de ${estimatedPages}`;

    const safeClient = client.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    this.state.lastExtratoFileName = `Extrato-${safeClient}.pdf`;

    const lines = [
      `*Severo Essence*`,
      `Extrato de compras — *${client.name}*`,
      `_${periodLabel}_`,
      `*TOTAL A PAGAR: ${this.formatBRL(balance)}*`
    ];
    this.state.lastExtratoText = lines.join('\n');

    this.navigate('extrato');
  },

  async _buildPdfBlob() {
    const source = document.getElementById('extrato-sheet');
    if (!source || !window.html2pdf) return null;

    // Clona o extrato num container isolado com largura fixa de folha A4
    const wrapper = document.createElement('div');
    wrapper.style.position = 'fixed';
    wrapper.style.left = '-9999px';
    wrapper.style.top = '0';
    wrapper.style.width = '720px';
    wrapper.style.background = '#FFFFFF';
    wrapper.style.padding = '20px';
    wrapper.style.zIndex = '-1';

    const clone = source.cloneNode(true);
    clone.style.width = '100%';
    clone.style.maxWidth = '100%';
    clone.style.border = 'none';
    clone.style.boxShadow = 'none';
    clone.style.padding = '0';
    clone.style.margin = '0';

    wrapper.appendChild(clone);
    document.body.appendChild(wrapper);

    try {
      const opt = {
        margin: [10, 10, 12, 10],
        filename: this.state.lastExtratoFileName,
        image: { type: 'jpeg', quality: 0.96 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          backgroundColor: '#FFFFFF',
          scrollX: 0,
          scrollY: 0,
          windowWidth: 760
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'] }
      };

      const blob = await html2pdf().set(opt).from(wrapper).outputPdf('blob');
      return blob;
    } finally {
      document.body.removeChild(wrapper);
    }
  },

  async downloadExtratoPDF() {
    if (!window.html2pdf) {
      window.print();
      return;
    }
    this.toast('A gerar PDF...');
    const blob = await this._buildPdfBlob();
    if (!blob) return;

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = this.state.lastExtratoFileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    this.toast('PDF descarregado!');
  },

  async shareExtratoPDF() {
    if (!window.html2pdf) {
      const text = encodeURIComponent(this.state.lastExtratoText || 'Extrato Severo Essence');
      window.open(`https://wa.me/?text=${text}`, '_blank');
      return;
    }

    try {
      this.toast('A preparar PDF para partilha...');
      const blob = await this._buildPdfBlob();
      if (!blob) return;

      const file = new File([blob], this.state.lastExtratoFileName, { type: 'application/pdf' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: this.state.lastExtratoFileName,
          text: this.state.lastExtratoText,
          files: [file]
        });
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = this.state.lastExtratoFileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);

      const text = encodeURIComponent(this.state.lastExtratoText);
      window.open(`https://wa.me/?text=${text}`, '_blank');
    } catch {
      this.toast('Partilha cancelada');
    }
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

  resetDemoData() {
    db.resetSeed();
    this.closeModal('modal-config');
    this.refreshData().then(() => {
      this.renderAll();
      this.navigate('home');
      this.toast('Dados de exemplo restaurados!');
    });
  },

  escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
};

document.addEventListener('DOMContentLoaded', () => app.init());
