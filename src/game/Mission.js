// Phase 4 exploration objectives and score tracking.
export class MissionSystem {
  constructor() { this.reset(); }
  reset() {
    this.activeMission = { id: 'town-explorer', title: 'Harborview Explorer', objective: 'Find all 3 hidden golden stars', target: 3 };
    this.completedIds = [];
    this.collectedIds = [];
    this.score = 0;
  }
  collectStar(id) {
    if (!id || this.collectedIds.includes(id)) return false;
    this.collectedIds.push(id);
    this.score += 100;
    if (this.collectedIds.length >= 3 && !this.completedIds.includes('town-explorer')) this.completedIds.push('town-explorer');
    return true;
  }
  getStatus() {
    return { active: this.activeMission ? { ...this.activeMission } : null, completed: [...this.completedIds], collectedIds: [...this.collectedIds], score: this.score };
  }
  load(data) {
    this.reset();
    if (!data || typeof data !== 'object') return;
    this.completedIds = Array.isArray(data.completed) ? data.completed.filter((id) => typeof id === 'string') : [];
    this.collectedIds = Array.isArray(data.collectedIds) ? data.collectedIds.filter((id) => typeof id === 'string') : [];
    this.score = Number.isFinite(data.score) ? Math.max(0, data.score) : this.collectedIds.length * 100;
  }
}
