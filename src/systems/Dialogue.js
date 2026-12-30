// Branching conversations on top of the HUD dialogue box, plus the "met" record for saves.
export class DialogueSystem {
  constructor(hud) {
    this.hud = hud;
    this.session = null; // { npc, node }
    this.met = new Set();
  }

  // Any code path that hides the box (Esc, M, menu) ends the conversation
  get active() {
    if (this.session && !this.hud.isDialogueOpen()) this.session = null;
    return this.session;
  }

  start(npc) {
    const id = this.met.has(npc.id) ? 'again' : 'start';
    this.met.add(npc.id);
    this.session = { npc };
    this._show(id);
  }

  _show(id) {
    const { npc } = this.session;
    const node = npc.def.dialogue[id];
    this.session.node = node;
    this.hud.showDialogue(npc.name, node.text, npc.def.badge, (node.choices || []).map(([label]) => label), (i) => this.choose(i));
  }

  choose(index) {
    const choice = this.active?.node.choices?.[index];
    if (!choice) return;
    if (choice[1]) this._show(choice[1]);
    else this.close();
  }

  // E key: closes plain messages; choice screens wait for a pick
  advance() {
    if (!this.active?.node.choices) this.close();
  }

  close() {
    this.session = null;
    this.hud.hideDialogue();
  }

  serialize() {
    return { met: [...this.met] };
  }

  load(data) {
    this.close();
    this.met = new Set(Array.isArray(data?.met) ? data.met : []);
  }
}
