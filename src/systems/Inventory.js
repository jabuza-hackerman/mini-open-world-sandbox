// Phase 1 stub — Collectible items & inventory panel will be implemented in Phase 4.

export class Inventory {
  constructor() {
    this.items = [];
  }

  list() {
    return [...this.items];
  }

  serialize() {
    return [...this.items];
  }

  load(items) {
    this.items = Array.isArray(items) ? [...items] : [];
  }
}
