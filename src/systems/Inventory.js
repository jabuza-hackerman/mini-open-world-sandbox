// Lightweight stack-based inventory used by Phase 4 collectibles and shop items.
export class Inventory {
  constructor() { this.items = []; }
  list() { return this.items.map((item) => ({ ...item })); }
  count(id) { return this.items.find((item) => item.id === id)?.quantity || 0; }
  add(id, quantity = 1) {
    if (typeof id !== 'string' || !id || !Number.isFinite(quantity) || quantity <= 0) return false;
    const existing = this.items.find((item) => item.id === id);
    if (existing) existing.quantity += Math.floor(quantity);
    else this.items.push({ id, quantity: Math.floor(quantity) });
    return true;
  }
  remove(id, quantity = 1) {
    const existing = this.items.find((item) => item.id === id);
    const amount = Math.floor(quantity);
    if (!existing || !Number.isFinite(amount) || amount <= 0 || existing.quantity < amount) return false;
    existing.quantity -= amount;
    if (existing.quantity <= 0) this.items = this.items.filter((item) => item.id !== id);
    return true;
  }
  serialize() { return this.list(); }
  load(items) {
    if (!Array.isArray(items)) { this.items = []; return; }
    this.items = items.reduce((valid, item) => {
      if (typeof item === 'string') valid.push({ id: item, quantity: 1 });
      else if (item && typeof item.id === 'string' && Number.isFinite(item.quantity) && item.quantity > 0) valid.push({ id: item.id, quantity: Math.floor(item.quantity) });
      return valid;
    }, []);
  }
}
