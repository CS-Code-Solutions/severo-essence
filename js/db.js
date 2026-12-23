/**
 * Camada de Dados Isolada — Severo Essence
 * Hoje: LocalStorage (funciona offline e sem configuração).
 * Futuro: Trocar os métodos internos para Firestore (coleções: clients, movements, stock).
 */

const STORAGE_KEY = 'severo_essence_db_v1';

// Seed inicial alinhado às telas enviadas (Raquel R$ 249,80, Deivid haver R$ 0,20, Maico)
const DEFAULT_SEED = {
  sellerName: 'Suzan Severo',
  brandName: 'Severo Essence',
  clients: [
    {
      id: 'cli-raquel',
      name: 'Raquel',
      tier: 'bom',
      photo: '',
      notes: 'Sem observação',
      lastPaymentDate: '2026-12-18',
      extra: { doc: '', address: '', phone: '', email: '', birth: '', gender: 'F' }
    },
    {
      id: 'cli-deivid',
      name: 'Deivid',
      tier: 'excelente',
      photo: '',
      notes: 'Sem observação',
      lastPaymentDate: '2026-12-08',
      extra: { doc: '', address: '', phone: '', email: '', birth: '', gender: 'M' }
    },
    {
      id: 'cli-maico',
      name: 'Maico',
      tier: 'excelente',
      photo: '',
      notes: 'Sem observação',
      lastPaymentDate: '',
      extra: { doc: '', address: '', phone: '', email: '', birth: '', gender: 'M' }
    }
  ],
  movements: [
    {
      id: 'mov-1',
      clientId: 'cli-raquel',
      type: 'product',
      title: 'gargantilha 106',
      qty: 1,
      unitPrice: 99.90,
      total: 99.90,
      profitPercent: 30,
      profit: 29.97,
      date: '2026-12-11',
      photo: ''
    },
    {
      id: 'mov-2',
      clientId: 'cli-raquel',
      type: 'product',
      title: 'pulseira 731',
      qty: 1,
      unitPrice: 79.90,
      total: 79.90,
      profitPercent: 30,
      profit: 23.97,
      date: '2026-12-11',
      photo: ''
    },
    {
      id: 'mov-3',
      clientId: 'cli-raquel',
      type: 'payment',
      title: 'Pagamento único',
      installmentLabel: '1/1',
      qty: 1,
      unitPrice: 179.80,
      total: 179.80,
      date: '2026-12-18',
      description: 'Pagamento único'
    },
    {
      id: 'mov-4',
      clientId: 'cli-raquel',
      type: 'product',
      title: 'corrente menina 2406674',
      qty: 1,
      unitPrice: 119.90,
      total: 119.90,
      profitPercent: 30,
      profit: 35.97,
      date: '2026-12-18',
      photo: ''
    },
    {
      id: 'mov-5',
      clientId: 'cli-raquel',
      type: 'product',
      title: 'trio de brincos 1900184',
      qty: 1,
      unitPrice: 129.90,
      total: 129.90,
      profitPercent: 30,
      profit: 38.97,
      date: '2026-12-19',
      photo: ''
    },
    {
      id: 'mov-6',
      clientId: 'cli-deivid',
      type: 'product',
      title: 'conjunto pérola essence',
      qty: 1,
      unitPrice: 180.00,
      total: 180.00,
      profitPercent: 30,
      profit: 54.00,
      date: '2026-12-02',
      photo: ''
    },
    {
      id: 'mov-7',
      clientId: 'cli-deivid',
      type: 'payment',
      title: 'Pagamento único',
      installmentLabel: '1/1',
      qty: 1,
      unitPrice: 180.20,
      total: 180.20,
      date: '2026-12-08',
      description: 'PIX'
    }
  ],
  stock: [
    { id: 'stk-1', name: 'trio de brincos 1900184', price: 129.90, profitPercent: 30, qty: 4, photo: '' },
    { id: 'stk-2', name: 'corrente menina 2406674', price: 119.90, profitPercent: 30, qty: 3, photo: '' },
    { id: 'stk-3', name: 'gargantilha 106', price: 99.90, profitPercent: 30, qty: 5, photo: '' }
  ]
};

const db = {
  // Mude para 'firestore' quando plugar o SDK modular do Firebase
  driver: 'local',
  firestoreRef: null, // ex.: { db, collection, doc, getDocs, addDoc, deleteDoc, setDoc }

  initFirestore(firestoreAdapter) {
    this.firestoreRef = firestoreAdapter;
    this.driver = 'firestore';
  },

  _readLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        this._writeLocal(DEFAULT_SEED);
        return structuredClone(DEFAULT_SEED);
      }
      return JSON.parse(raw);
    } catch {
      return structuredClone(DEFAULT_SEED);
    }
  },

  _writeLocal(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  },

  resetSeed() {
    const fresh = structuredClone(DEFAULT_SEED);
    this._writeLocal(fresh);
    return fresh;
  },

  // --- CLIENTS ---
  async getClients() {
    if (this.driver === 'firestore' && this.firestoreRef) {
      const snap = await this.firestoreRef.getDocs(
        this.firestoreRef.collection(this.firestoreRef.db, 'severo_clients')
      );
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    }
    return this._readLocal().clients;
  },

  async addClient(client) {
    const record = { ...client, id: client.id || 'cli-' + Date.now() };
    if (this.driver === 'firestore' && this.firestoreRef) {
      await this.firestoreRef.setDoc(
        this.firestoreRef.doc(this.firestoreRef.db, 'severo_clients', record.id),
        record
      );
      return record;
    }
    const data = this._readLocal();
    data.clients.unshift(record);
    this._writeLocal(data);
    return record;
  },

  async updateClient(clientId, patch) {
    if (this.driver === 'firestore' && this.firestoreRef) {
      await this.firestoreRef.setDoc(
        this.firestoreRef.doc(this.firestoreRef.db, 'severo_clients', clientId),
        patch,
        { merge: true }
      );
      return;
    }
    const data = this._readLocal();
    data.clients = data.clients.map(c => (c.id === clientId ? { ...c, ...patch } : c));
    this._writeLocal(data);
  },

  // --- MOVEMENTS ---
  async getMovements() {
    if (this.driver === 'firestore' && this.firestoreRef) {
      const snap = await this.firestoreRef.getDocs(
        this.firestoreRef.collection(this.firestoreRef.db, 'severo_movements')
      );
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    }
    return this._readLocal().movements;
  },

  async addMovement(movement) {
    const record = { ...movement, id: movement.id || 'mov-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) };
    if (this.driver === 'firestore' && this.firestoreRef) {
      await this.firestoreRef.setDoc(
        this.firestoreRef.doc(this.firestoreRef.db, 'severo_movements', record.id),
        record
      );
      return record;
    }
    const data = this._readLocal();
    data.movements.push(record);
    this._writeLocal(data);
    return record;
  },

  async deleteMovement(movementId) {
    if (this.driver === 'firestore' && this.firestoreRef) {
      const { deleteDoc, doc, db } = this.firestoreRef;
      await deleteDoc(doc(db, 'severo_movements', movementId));
      return;
    }
    const data = this._readLocal();
    data.movements = data.movements.filter(m => m.id !== movementId);
    this._writeLocal(data);
  },

  // --- STOCK ---
  async getStock() {
    if (this.driver === 'firestore' && this.firestoreRef) {
      const snap = await this.firestoreRef.getDocs(
        this.firestoreRef.collection(this.firestoreRef.db, 'severo_stock')
      );
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    }
    return this._readLocal().stock;
  },

  async upsertStockItem(item) {
    const data = this._readLocal();
    const idx = data.stock.findIndex(s => s.name.toLowerCase() === item.name.toLowerCase());
    if (idx >= 0) {
      data.stock[idx] = { ...data.stock[idx], ...item, qty: Math.max(0, (data.stock[idx].qty || 0) + (item.deltaQty || 0)) };
    } else {
      data.stock.unshift({
        id: 'stk-' + Date.now(),
        name: item.name,
        price: item.price,
        profitPercent: item.profitPercent ?? 30,
        qty: Math.max(0, item.qty ?? 1),
        photo: item.photo || ''
      });
    }
    this._writeLocal(data);
    if (this.driver === 'firestore' && this.firestoreRef) {
      const target = data.stock.find(s => s.name.toLowerCase() === item.name.toLowerCase());
      if (target) {
        await this.firestoreRef.setDoc(
          this.firestoreRef.doc(this.firestoreRef.db, 'severo_stock', target.id),
          target
        );
      }
    }
  }
};
