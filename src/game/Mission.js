// Phase 1 stub — Delivery, Exploration, and Collection missions will be implemented in Phase 4.

export class MissionSystem {
  constructor() {
    this.activeMission = null;
    this.completedIds = [];
  }

  getStatus() {
    return { active: this.activeMission, completed: [...this.completedIds] };
  }
}
