const STORAGE_KEY = 'severo_essence_db_v1';

const DEFAULT_SEED = {
  sellerName: 'Suzan Severo',
  brandName: 'Severo Essence',
  clients: [],
  movements: [],
  stock: []
};

const db = {
  driver: 'local',
  firestoreRef: null,

  initFirestore(firestoreAdapter) {
    this.firestoreRef = firestoreAdapter;
    this.driver = 'firestore';
  },

  disableFirestore() {
    this.firestoreRef = null;
    this.driver = 'local';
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

  async getClients() {
    if (this.driver === 'firestore' && this.firestoreRef) {
      const { getDocs, collection, db: fs } = this.firestoreRef;
      const snap = await getDocs(collection(fs, 'severo_clients'));
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    }
    return this._readLocal().clients;
  },

  async addClient(client) {
    const record = { ...client, id: client.id || 'cli-' + Date.now() };
    if (this.driver === 'firestore' && this.firestoreRef) {
      const { setDoc, doc, db: fs } = this.firestoreRef;
      await setDoc(doc(fs, 'severo_clients', record.id), record);
      return record;
    }
    const data = this._readLocal();
    data.clients.unshift(record);
    this._writeLocal(data);
    return record;
  },

  async updateClient(clientId, patch) {
    if (this.driver === 'firestore' && this.firestoreRef) {
      const { setDoc, doc, db: fs } = this.firestoreRef;
      await setDoc(doc(fs, 'severo_clients', clientId), patch, { merge: true });
      return;
    }
    const data = this._readLocal();
    data.clients = data.clients.map(c => (c.id === clientId ? { ...c, ...patch } : c));
    this._writeLocal(data);
  },

  async deleteClient(clientId) {
    if (this.driver === 'firestore' && this.firestoreRef) {
      const { deleteDoc, doc, db: fs } = this.firestoreRef;
      await deleteDoc(doc(fs, 'severo_clients', clientId));
      return;
    }
    const data = this._readLocal();
    data.clients = data.clients.filter(c => c.id !== clientId);
    this._writeLocal(data);
  },

  async getMovements() {
    if (this.driver === 'firestore' && this.firestoreRef) {
      const { getDocs, collection, db: fs } = this.firestoreRef;
      const snap = await getDocs(collection(fs, 'severo_movements'));
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    }
    return this._readLocal().movements;
  },

  async addMovement(movement) {
    const record = {
      ...movement,
      id: movement.id || 'mov-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)
    };
    if (this.driver === 'firestore' && this.firestoreRef) {
      const { setDoc, doc, db: fs } = this.firestoreRef;
      await setDoc(doc(fs, 'severo_movements', record.id), record);
      return record;
    }
    const data = this._readLocal();
    data.movements.push(record);
    this._writeLocal(data);
    return record;
  },

  async updateMovement(movementId, patch) {
    if (this.driver === 'firestore' && this.firestoreRef) {
      const { setDoc, doc, db: fs } = this.firestoreRef;
      await setDoc(doc(fs, 'severo_movements', movementId), patch, { merge: true });
      return;
    }
    const data = this._readLocal();
    data.movements = data.movements.map(m => (m.id === movementId ? { ...m, ...patch } : m));
    this._writeLocal(data);
  },

  async deleteMovement(movementId) {
    if (this.driver === 'firestore' && this.firestoreRef) {
      const { deleteDoc, doc, db: fs } = this.firestoreRef;
      await deleteDoc(doc(fs, 'severo_movements', movementId));
      return;
    }
    const data = this._readLocal();
    data.movements = data.movements.filter(m => m.id !== movementId);
    this._writeLocal(data);
  },

  async getStock() {
    if (this.driver === 'firestore' && this.firestoreRef) {
      const { getDocs, collection, db: fs } = this.firestoreRef;
      const snap = await getDocs(collection(fs, 'severo_stock'));
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    }
    return this._readLocal().stock;
  },

  async updateStockItem(stockId, patch) {
    if (this.driver === 'firestore' && this.firestoreRef) {
      const { setDoc, doc, db: fs } = this.firestoreRef;
      await setDoc(doc(fs, 'severo_stock', stockId), patch, { merge: true });
      return;
    }
    const data = this._readLocal();
    data.stock = data.stock.map(s => (s.id === stockId ? { ...s, ...patch } : s));
    this._writeLocal(data);
  },

  async upsertStockItem(item) {
    const existingList = await this.getStock();
    const idx = existingList.findIndex(s => s.name.toLowerCase() === item.name.toLowerCase());
    let target;

    if (idx >= 0) {
      const current = existingList[idx];
      const currentQty = Number(current.qty || 0);
      const nextQty = item.deltaQty
        ? Math.max(0, currentQty + Number(item.deltaQty))
        : Math.max(0, Number(item.qty ?? currentQty));
      target = {
        ...current,
        ...item,
        photo: item.photo || current.photo || '',
        qty: nextQty
      };
    } else {
      target = {
        id: 'stk-' + Date.now(),
        name: item.name,
        price: item.price,
        profitPercent: item.profitPercent ?? 30,
        qty: Math.max(0, Number(item.qty ?? 1)),
        photo: item.photo || ''
      };
    }

    if (this.driver === 'firestore' && this.firestoreRef) {
      const { setDoc, doc, db: fs } = this.firestoreRef;
      await setDoc(doc(fs, 'severo_stock', target.id), target, { merge: true });
      return target;
    }

    const data = this._readLocal();
    const localIdx = data.stock.findIndex(s => s.id === target.id);
    if (localIdx >= 0) data.stock[localIdx] = target;
    else data.stock.unshift(target);
    this._writeLocal(data);
    return target;
  }
};
