<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Severo Essence | Gestão de Vendas</title>

  <link rel="icon" type="image/png" href="logo.png" />
  <link rel="apple-touch-icon" href="logo.png" />

  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />

  <script src="https://unpkg.com/lucide@latest"></script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"></script>
  <link rel="stylesheet" href="css/style.css" />
</head>
<body>
  <div class="app-container">

    <!-- ==================== TELA 1: HOME / RESUMO ==================== -->
    <section id="view-home" class="view active">
      <header class="header-curved">
        <div class="header-top">
          <button class="icon-btn" onclick="app.navigate('home')" title="Início">
            <i data-lucide="home"></i>
          </button>
          <div class="header-brand">
            <img src="logoes.png" alt="Severo Essence" class="header-logo-img" />
            <span class="header-subtitle">Bem-vinda(o), Suzan Severo</span>
          </div>
          <div style="width: 36px;"></div>
        </div>

        <div class="period-tabs">
          <button class="period-tab active" data-period="month" onclick="app.setPeriod('month')">Mês Atual</button>
          <button class="period-tab" data-period="year" onclick="app.setPeriod('year')">Ano Atual</button>
          <button class="period-tab" data-period="all" onclick="app.setPeriod('all')">Todos</button>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card">
            <span class="kpi-label"><i data-lucide="trending-up"></i> Total Vendido</span>
            <strong class="kpi-value" id="kpi-vendido">R$ 0,00</strong>
          </div>
          <div class="kpi-card">
            <span class="kpi-label"><i data-lucide="badge-dollar-sign"></i> Lucro Total</span>
            <strong class="kpi-value" id="kpi-lucro">R$ 0,00</strong>
          </div>
          <div class="kpi-card">
            <span class="kpi-label"><i data-lucide="check-circle-2"></i> Recebido</span>
            <strong class="kpi-value" id="kpi-recebido">R$ 0,00</strong>
          </div>
          <div class="kpi-card">
            <span class="kpi-label"><i data-lucide="clock"></i> A Receber</span>
            <strong class="kpi-value" id="kpi-receber">R$ 0,00</strong>
          </div>
        </div>
      </header>

      <main class="content">
        <div class="search-bar">
          <div class="search-input-wrap">
            <i data-lucide="search" class="search-icon"></i>
            <input type="text" id="search-client" placeholder="Buscar cliente pelo nome..." oninput="app.renderClients()" />
          </div>
          <button class="btn-square btn-gold" onclick="app.startVoiceSearch('search-client')" title="Buscar por voz">
            <i data-lucide="mic"></i>
          </button>
          <button class="btn-square btn-soft" onclick="app.cycleClientFilter()" id="btn-filter" title="Filtrar clientes">
            <i data-lucide="sliders-horizontal"></i>
          </button>
        </div>

        <div class="pills-row">
          <div class="pill-badge">Clientes: <strong id="count-clients">0</strong></div>
          <div class="pill-badge">Produtos: <strong id="count-products">0</strong></div>
        </div>

        <div id="clients-list" class="cards-list"></div>
      </main>
    </section>

    <!-- ==================== TELA 2: MOVIMENTAÇÕES DO CLIENTE ==================== -->
    <section id="view-client" class="view">
      <header class="header-curved header-compact">
        <div class="header-top">
          <button class="icon-btn" onclick="app.navigate('home')">
            <i data-lucide="chevron-left"></i>
          </button>
          <div class="header-brand">
            <img src="logoes.png" alt="Severo Essence" class="header-logo-img header-logo-sm" />
            <span class="header-subtitle gold-text" id="client-view-name">Cliente</span>
          </div>
          <button class="icon-btn" onclick="app.openModal('modal-extrato-tipo')" title="Gerar Extrato">
            <i data-lucide="download"></i>
          </button>
        </div>
      </header>

      <main class="content">
        <div class="summary-card">
          <div class="pills-row">
            <div class="pill-badge">Produtos: <strong id="client-count-products">0</strong></div>
            <div class="pill-badge">Pagamentos: <strong id="client-count-payments">0</strong></div>
          </div>
          <div class="saldo-box" id="client-saldo-box">
            <span class="saldo-label">Saldo Total</span>
            <strong class="saldo-value" id="client-saldo-value">R$ 0,00</strong>
            <span class="saldo-status" id="client-saldo-status">Sem pendências</span>
          </div>
        </div>

        <div id="movements-list" class="cards-list"></div>
      </main>
    </section>

    <!-- ==================== TELA 3: ADICIONAR PAGAMENTO ==================== -->
    <section id="view-add-payment" class="view">
      <header class="header-curved header-compact">
        <div class="header-top">
          <button class="icon-btn" onclick="app.backToClient()">
            <i data-lucide="arrow-left"></i>
          </button>
          <div class="header-brand">
            <img src="logoes.png" alt="Severo Essence" class="header-logo-img header-logo-sm" />
            <span class="header-subtitle">Adicionar Pagamento</span>
          </div>
          <div style="width: 36px;"></div>
        </div>
      </header>

      <main class="content">
        <form id="form-payment" class="form-card" onsubmit="app.savePayment(event)">
          <div class="form-group">
            <label>Valor do pagamento *</label>
            <input type="number" step="0.01" min="0.01" id="pay-value" placeholder="R$ 0,00" required />
          </div>
          <div class="form-group">
            <label>Descrição</label>
            <textarea id="pay-desc" maxlength="200" placeholder="Ex: PIX, dinheiro, entrada..." oninput="app.updateCounter(this, 'pay-desc-count', 200)"></textarea>
            <span class="char-counter" id="pay-desc-count">0/200</span>
          </div>
          <div class="form-group">
            <label>Data do pagamento</label>
            <input type="date" id="pay-date" required />
          </div>
          <button type="submit" class="btn-primary">Criar Pagamento</button>
        </form>
      </main>
    </section>

    <!-- ==================== TELA 4: ADICIONAR PARCELAMENTO ==================== -->
    <section id="view-add-installment" class="view">
      <header class="header-curved header-compact">
        <div class="header-top">
          <button class="icon-btn" onclick="app.backToClient()">
            <i data-lucide="arrow-left"></i>
          </button>
          <div class="header-brand">
            <img src="logoes.png" alt="Severo Essence" class="header-logo-img header-logo-sm" />
            <span class="header-subtitle">Adicionar Parcelamento</span>
          </div>
          <div style="width: 36px;"></div>
        </div>
      </header>

      <main class="content">
        <form id="form-installment" class="form-card" onsubmit="app.saveInstallment(event)">
          <div class="form-group">
            <label>Valor total a ser parcelado *</label>
            <input type="number" step="0.01" min="0.01" id="inst-total" placeholder="R$ 0,00" oninput="app.calcInstallmentPreview()" required />
          </div>
          <div class="form-group">
            <label>Número de parcelas</label>
            <select id="inst-count" onchange="app.calcInstallmentPreview()">
              <option value="1">1 parcela (à vista)</option>
              <option value="2">2 parcelas</option>
              <option value="3">3 parcelas</option>
              <option value="4">4 parcelas</option>
              <option value="5">5 parcelas</option>
              <option value="6">6 parcelas</option>
              <option value="10">10 parcelas</option>
              <option value="12">12 parcelas</option>
            </select>
          </div>
          <div class="preview-box">
            <span>Valor de cada parcela:</span>
            <strong id="inst-preview-val">R$ 0,00</strong>
          </div>
          <div class="form-group">
            <label>Descrição</label>
            <textarea id="inst-desc" maxlength="200" placeholder="Descrição do parcelamento..." oninput="app.updateCounter(this, 'inst-desc-count', 200)"></textarea>
            <span class="char-counter" id="inst-desc-count">0/200</span>
          </div>
          <div class="form-group">
            <label>Data do primeiro vencimento</label>
            <input type="date" id="inst-date" required />
          </div>
          <button type="submit" class="btn-primary">Criar Parcelamento</button>
        </form>
      </main>
    </section>

    <!-- ==================== TELA 5: ADICIONAR PRODUTO ==================== -->
    <section id="view-add-product" class="view">
      <header class="header-curved header-compact">
        <div class="header-top">
          <button class="icon-btn" onclick="app.backToClient()">
            <i data-lucide="arrow-left"></i>
          </button>
          <div class="header-brand">
            <img src="logoes.png" alt="Severo Essence" class="header-logo-img header-logo-sm" />
            <span class="header-subtitle">Adicionar Produto</span>
          </div>
          <div style="width: 36px;"></div>
        </div>
      </header>

      <main class="content">
        <form id="form-product" class="form-card" onsubmit="app.saveProduct(event)">
          <label class="field-title">Imagem do produto</label>
          <div class="image-upload-row">
            <div class="image-preview" id="prod-img-preview">
              <i data-lucide="image"></i>
            </div>
            <div class="image-actions">
              <label class="btn-outline">
                <i data-lucide="images"></i> Galeria
                <input type="file" accept="image/*" hidden onchange="app.handleImageSelect(event, 'prod-img-preview', 'prodImgData')" />
              </label>
              <label class="btn-outline">
                <i data-lucide="camera"></i> Câmera
                <input type="file" accept="image/*" capture="environment" hidden onchange="app.handleImageSelect(event, 'prod-img-preview', 'prodImgData')" />
              </label>
            </div>
          </div>

          <div class="form-group">
            <label>Nome do produto *</label>
            <div class="input-with-btn">
              <input type="text" id="prod-name" placeholder="Ex: Trio de brincos 1900184" required />
              <button type="button" class="btn-square btn-gold" onclick="app.startVoiceSearch('prod-name')">
                <i data-lucide="mic"></i>
              </button>
            </div>
          </div>

          <div class="form-group">
            <label>Valor unitário (venda) *</label>
            <input type="number" step="0.01" min="0.01" id="prod-price" placeholder="R$ 0,00" oninput="app.updateProfitPreview()" required />
          </div>

          <div class="form-group">
            <label>Data da venda</label>
            <input type="date" id="prod-date" required />
          </div>

          <label class="field-title">Tipo de cálculo de lucro</label>
          <div class="radio-row">
            <label class="radio-option">
              <input type="radio" name="profit-type" value="percent" checked onchange="app.toggleProfitType()" />
              <span>Porcentagem</span>
            </label>
            <label class="radio-option">
              <input type="radio" name="profit-type" value="cost" onchange="app.toggleProfitType()" />
              <span>Custo</span>
            </label>
          </div>

          <div id="profit-percent-box" class="soft-box">
            <div class="soft-box-header">
              <span>Porcentagem de ganho / comissão</span>
              <strong id="prod-percent-label">30%</strong>
            </div>
            <input type="range" id="prod-percent" min="0" max="100" value="30" oninput="app.updateProfitPreview()" />
          </div>

          <div id="profit-cost-box" class="soft-box" style="display: none;">
            <label>Valor de custo unitário (R$)</label>
            <input type="number" step="0.01" min="0" id="prod-cost" placeholder="R$ 0,00" oninput="app.updateProfitPreview()" />
          </div>

          <div class="soft-box">
            <label class="field-title" style="margin-bottom: 8px; display: block;">Quantidade de produtos</label>
            <div class="qty-stepper">
              <button type="button" class="btn-qty" onclick="app.stepQty(-1)">−</button>
              <input type="number" id="prod-qty" value="1" min="1" onchange="app.updateProfitPreview()" />
              <button type="button" class="btn-qty" onclick="app.stepQty(1)">+</button>
            </div>
          </div>

          <div class="preview-box">
            <span>Total venda / Lucro estimado:</span>
            <strong id="prod-total-preview">R$ 0,00 / R$ 0,00</strong>
          </div>

          <button type="submit" class="btn-primary">Adicionar Produto</button>
        </form>
      </main>
    </section>

    <!-- ==================== TELA 6: ADICIONAR CLIENTE (SEM FOTO) ==================== -->
    <section id="view-add-client" class="view">
      <header class="header-curved header-compact">
        <div class="header-top">
          <button class="icon-btn" onclick="app.navigate('home')">
            <i data-lucide="arrow-left"></i>
          </button>
          <div class="header-brand">
            <img src="logoes.png" alt="Severo Essence" class="header-logo-img header-logo-sm" />
            <span class="header-subtitle">Adicionar Cliente</span>
          </div>
          <div style="width: 36px;"></div>
        </div>
      </header>

      <main class="content">
        <form id="form-client" class="form-card" onsubmit="app.saveClient(event)">
          <div class="form-group">
            <label>Nome do cliente *</label>
            <input type="text" id="cli-name" placeholder="Nome completo" required />
          </div>

          <div class="form-group">
            <label>Nível de pagador *</label>
            <select id="cli-tier" required>
              <option value="excelente">Excelente (em dia)</option>
              <option value="bom">Bom pagador</option>
              <option value="atencao">Atenção</option>
            </select>
          </div>

          <button type="button" class="btn-toggle-extra" id="btn-toggle-extra" onclick="app.toggleClientExtra()">
            <i data-lucide="chevron-down"></i> Quer adicionar mais detalhes?
          </button>

          <div id="client-extra-fields" style="display: none; margin-top: 12px;">
            <div class="form-group">
              <label>CPF/CNPJ</label>
              <input type="text" id="cli-doc" placeholder="000.000.000-00" />
            </div>
            <div class="form-group">
              <label>Endereço</label>
              <input type="text" id="cli-address" placeholder="Rua, número, bairro" />
            </div>
            <div class="form-group">
              <label>WhatsApp</label>
              <input type="tel" id="cli-phone" placeholder="(51) 99999-9999" />
            </div>
            <div class="form-group">
              <label>Email</label>
              <input type="email" id="cli-email" placeholder="cliente@email.com" />
            </div>
            <div class="form-group">
              <label>Data de nascimento</label>
              <input type="date" id="cli-birth" />
            </div>
            <div class="form-group">
              <label>Sexo</label>
              <select id="cli-gender">
                <option value="">Selecionar...</option>
                <option value="F">Feminino</option>
                <option value="M">Masculino</option>
                <option value="O">Outro</option>
              </select>
            </div>
            <div class="form-group">
              <label>Observações</label>
              <textarea id="cli-notes" maxlength="500" placeholder="Preferências, horários, observações..." oninput="app.updateCounter(this, 'cli-notes-count', 500)"></textarea>
              <span class="char-counter" id="cli-notes-count">0/500</span>
            </div>
          </div>

          <button type="submit" class="btn-primary" style="margin-top: 16px;">Adicionar Cliente</button>
        </form>
      </main>
    </section>

    <!-- ==================== TELA 7: EXTRATO VISUAL & PDF ==================== -->
    <section id="view-extrato" class="view">
      <header class="header-curved header-compact no-print">
        <div class="header-top">
          <button class="icon-btn" onclick="app.backToClient()">
            <i data-lucide="x"></i>
          </button>
          <div class="header-brand">
            <img src="logoes.png" alt="Severo Essence" class="header-logo-img header-logo-sm" />
            <span class="header-subtitle">Extrato de Compras</span>
          </div>
          <button class="icon-btn" onclick="app.downloadExtratoPDF()" title="Baixar PDF">
            <i data-lucide="file-down"></i>
          </button>
        </div>
      </header>

      <main class="content">
        <div class="extrato-sheet" id="extrato-sheet">
          <div class="extrato-header">
            <img src="logoes.png" alt="Severo Essence" class="extrato-logo-img" />
            <p class="extrato-sub">EXTRATO DE COMPRAS</p>
            <p>Gerado pelo vendedor(a) <strong>Suzan Severo</strong></p>
            <p id="ext-period-label">Extrato Total</p>
            <div class="extrato-client-box">
              <span>CLIENTE</span>
              <strong id="ext-client-name">Nome: Cliente</strong>
            </div>
          </div>

          <div class="extrato-legend">
            <strong>Legenda dos campos da tabela:</strong><br />
            Qtd./Parc. = Quantidade do produto ou parcela (ex: 1/3) • Vlr. Unit./Parc. = Valor unitário ou da parcela.<br />
            Descrições longas são quebradas em múltiplas linhas automaticamente.
          </div>

          <h4 class="extrato-section-title">Itens do Extrato</h4>

          <table class="extrato-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Descrição</th>
                <th>Qtd./Parc.</th>
                <th>Vlr. Unit./Parc.</th>
                <th>Vlr. Total</th>
                <th>Data</th>
              </tr>
            </thead>
            <tbody id="ext-tbody"></tbody>
          </table>

          <div class="extrato-footer">
            <p class="extrato-count-line">Total de itens no extrato: <strong id="ext-total-items">0</strong></p>
            <div class="extrato-total-divider"></div>
            <div class="extrato-total-plain">
              <span>TOTAL A PAGAR:</span>
              <strong id="ext-total-pay">R$ 0,00</strong>
            </div>
            <div class="extrato-total-divider"></div>
            <p class="extrato-meta" id="ext-generated-at"></p>
            <div class="extrato-bottom-bar">
              <span id="ext-bottom-left"></span>
              <span id="ext-page-label">Página 1 de 1</span>
            </div>
          </div>
        </div>

        <div class="extrato-actions no-print">
          <button class="btn-primary" onclick="app.downloadExtratoPDF()">
            <i data-lucide="file-down"></i> Baixar PDF
          </button>
          <button class="btn-whatsapp" onclick="app.shareExtratoPDF()">
            <i data-lucide="share-2"></i> Compartilhar PDF / WhatsApp
          </button>
        </div>
      </main>
    </section>

    <!-- ==================== TELA 8: ESTOQUE (COM CADASTRO + FOTO) ==================== -->
    <section id="view-stock" class="view">
      <header class="header-curved header-compact">
        <div class="header-top">
          <button class="icon-btn" onclick="app.navigate('home')">
            <i data-lucide="home"></i>
          </button>
          <div class="header-brand">
            <img src="logoes.png" alt="Severo Essence" class="header-logo-img header-logo-sm" />
            <span class="header-subtitle">Estoque</span>
          </div>
          <div style="width: 36px;"></div>
        </div>
      </header>
      <main class="content">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;">
          <p class="muted-text" style="margin:0;">Catálogo rápido de peças vendidas recentemente e disponíveis para relançamento.</p>
          <button type="button" class="btn-outline" style="white-space:nowrap;" onclick="app.openModal('modal-add-stock')">
            <i data-lucide="plus"></i> Novo item
          </button>
        </div>
        <div id="stock-list" class="cards-list"></div>
      </main>
    </section>

    <!-- ==================== BOTÃO FLUTUANTE (FAB) ==================== -->
    <button id="fab-btn" class="fab" onclick="app.handleFabClick()" title="Adicionar">
      <i data-lucide="plus"></i>
    </button>

    <!-- ==================== BARRA INFERIOR ==================== -->
    <nav class="bottom-nav no-print" id="bottom-nav">
      <button class="nav-item active" data-target="home" onclick="app.navigate('home')">
        <i data-lucide="home"></i>
      </button>
      <button class="nav-item" onclick="app.handleFabClick()" title="Ação Rápida">
        <i data-lucide="sparkles"></i>
      </button>
      <button class="nav-item" data-target="stock" onclick="app.navigate('stock')">
        <i data-lucide="package"></i>
      </button>
      <button class="nav-item" onclick="app.openModal('modal-config')" title="Configurações">
        <i data-lucide="settings"></i>
      </button>
    </nav>

    <!-- ==================== MODAL: NOVO PRODUTO NO ESTOQUE ==================== -->
    <div class="modal-overlay" id="modal-add-stock" onclick="app.closeModalOnOverlay(event, 'modal-add-stock')">
      <div class="modal-card" style="max-width:420px;max-height:88vh;overflow-y:auto;">
        <h3>Adicionar ao Estoque</h3>
        <form id="form-stock" onsubmit="app.saveStockItem(event)">
          <label class="field-title">Imagem do produto</label>
          <div class="image-upload-row">
            <div class="image-preview" id="stk-img-preview">
              <i data-lucide="image"></i>
            </div>
            <div class="image-actions">
              <label class="btn-outline">
                <i data-lucide="images"></i> Galeria
                <input type="file" accept="image/*" hidden onchange="app.handleImageSelect(event, 'stk-img-preview', 'stkImgData')" />
              </label>
              <label class="btn-outline">
                <i data-lucide="camera"></i> Câmera
                <input type="file" accept="image/*" capture="environment" hidden onchange="app.handleImageSelect(event, 'stk-img-preview', 'stkImgData')" />
              </label>
            </div>
          </div>

          <div class="form-group">
            <label>Nome do produto *</label>
            <input type="text" id="stk-name" placeholder="Ex: Brinco gota dourado" required />
          </div>

          <div class="form-group">
            <label>Valor unitário (R$) *</label>
            <input type="number" step="0.01" min="0.01" id="stk-price" placeholder="0,00" required />
          </div>

          <div class="form-group">
            <label>Comissão / lucro (%)</label>
            <input type="number" step="1" min="0" max="100" id="stk-percent" value="30" required />
          </div>

          <div class="form-group">
            <label>Quantidade em estoque *</label>
            <input type="number" step="1" min="1" id="stk-qty" value="1" required />
          </div>

          <div class="modal-actions">
            <button type="button" class="btn-outline" style="justify-content:center;" onclick="app.closeModal('modal-add-stock')">Cancelar</button>
            <button type="submit" class="btn-primary">Salvar</button>
          </div>
        </form>
      </div>
    </div>

    <!-- ==================== MODAL: AÇÃO RÁPIDA ==================== -->
    <div class="modal-overlay" id="modal-quick-action" onclick="app.closeModalOnOverlay(event, 'modal-quick-action')">
      <div class="modal-card">
        <div class="modal-icon-top"><i data-lucide="store"></i></div>
        <h3>O que você gostaria de fazer?</h3>

        <p class="modal-section-title">Pagamentos</p>
        <div class="modal-grid">
          <button class="action-tile" onclick="app.closeModal('modal-quick-action'); app.navigate('add-payment')">
            <i data-lucide="credit-card"></i>
            <span>Novo Pagamento</span>
          </button>
          <button class="action-tile" onclick="app.closeModal('modal-quick-action'); app.navigate('add-installment')">
            <i data-lucide="calendar-range"></i>
            <span>Nova Parcela</span>
          </button>
        </div>

        <div class="modal-divider"><span>ou</span></div>

        <p class="modal-section-title">Produtos</p>
        <div class="modal-grid">
          <button class="action-tile" onclick="app.closeModal('modal-quick-action'); app.navigate('stock')">
            <i data-lucide="archive"></i>
            <span>Do Estoque</span>
          </button>
          <button class="action-tile" onclick="app.closeModal('modal-quick-action'); app.navigate('add-product')">
            <i data-lucide="plus-square"></i>
            <span>Novo Produto</span>
          </button>
        </div>
      </div>
    </div>

    <!-- ==================== MODAL: TIPO DE EXTRATO ==================== -->
    <div class="modal-overlay" id="modal-extrato-tipo" onclick="app.closeModalOnOverlay(event, 'modal-extrato-tipo')">
      <div class="modal-card">
        <h3 style="text-align: left; margin-bottom: 14px;">Tipo de Extrato</h3>
        <button class="extrato-opt" onclick="app.generateExtrato('total')">
          <div class="extrato-opt-icon"><i data-lucide="file-text"></i></div>
          <div class="extrato-opt-text">
            <strong>Gerar extrato total</strong>
            <span>Gera o extrato completo</span>
          </div>
          <i data-lucide="chevron-right"></i>
        </button>
        <button class="extrato-opt" onclick="app.openDatePeriodModal()">
          <div class="extrato-opt-icon"><i data-lucide="calendar-days"></i></div>
          <div class="extrato-opt-text">
            <strong>Definir uma data</strong>
            <span>Escolha um período específico</span>
          </div>
          <i data-lucide="chevron-right"></i>
        </button>
      </div>
    </div>

    <!-- ==================== MODAL: PERÍODO DO EXTRATO ==================== -->
    <div class="modal-overlay" id="modal-extrato-periodo" onclick="app.closeModalOnOverlay(event, 'modal-extrato-periodo')">
      <div class="modal-card">
        <h3>Selecionar Período</h3>
        <div class="form-group" style="margin-top: 12px;">
          <label>Data inicial</label>
          <input type="date" id="ext-date-start" />
        </div>
        <div class="form-group">
          <label>Data final</label>
          <input type="date" id="ext-date-end" />
        </div>
        <div class="modal-actions">
          <button class="btn-outline" onclick="app.closeModal('modal-extrato-periodo')">Cancelar</button>
          <button class="btn-primary" onclick="app.generateExtrato('period')">Confirmar</button>
        </div>
      </div>
    </div>

    <!-- ==================== MODAL: CONFIGURAÇÕES ==================== -->
    <div class="modal-overlay" id="modal-config" onclick="app.closeModalOnOverlay(event, 'modal-config')">
      <div class="modal-card">
        <h3>Severo Essence</h3>
        <p class="muted-text" style="text-align: center; margin-bottom: 14px;">Dados salvos localmente (pronto para migrar ao Firestore).</p>
        <button class="btn-outline" style="width: 100%; justify-content: center; margin-bottom: 10px;" onclick="app.resetDemoData()">
          <i data-lucide="rotate-ccw"></i> Restaurar dados de exemplo
        </button>
        <button class="btn-primary" onclick="app.closeModal('modal-config')">Fechar</button>
      </div>
    </div>

    <div id="toast" class="toast"></div>
  </div>

  <script src="js/db.js"></script>
  <script src="js/app.js"></script>
</body>
</html>
