export class StarterUI {
  constructor(action) {
    this.root = document.createElement('aside'); this.root.id = 'starter-guide';
    this.root.innerHTML = '<button class="starter-heading" aria-expanded="true">First command · your helmsman’s guide ▾</button><div><p></p><button class="starter-action"></button><small>M: chart & course · T: take the helm · C: cancel course<br>Q: anchor · E: put in when slow beside a port</small></div>';
    const style = document.createElement('style');
    style.textContent = '#starter-guide{position:fixed;right:16px;bottom:76px;width:min(310px,calc(100vw - 32px));z-index:90;background:#14272bec;color:#f3e4bb;border:1px solid #b29b63;border-radius:6px;padding:12px;font:14px/1.5 Georgia,serif;box-shadow:0 4px 20px #0006}#starter-guide button{width:100%;cursor:pointer;background:#b99850;color:#102125;border:0;border-radius:3px;padding:9px;font:inherit}#starter-guide .starter-heading{background:none;color:#efd29a;padding:0;text-align:left;font-weight:bold}#starter-guide p{margin:10px 0}#starter-guide small{display:block;margin-top:10px;font-size:11px;opacity:.8}#starter-guide [hidden]{display:none}@media(max-height:650px){#starter-guide{bottom:76px;font-size:12px;width:265px}}';
    document.head.append(style); document.body.append(this.root);
    this.copy = this.root.querySelector('p'); this.button = this.root.querySelector('.starter-action');
    const heading = this.root.querySelector('.starter-heading'), body = this.root.querySelector('div');
    heading.onclick = () => { body.hidden = !body.hidden; heading.setAttribute('aria-expanded', String(!body.hidden)); };
    this.button.onclick = async () => {
      if (this.busy) return;
      this.busy = true;
      try { await action(); } catch (error) { this.copy.textContent = `Could not save progress: ${error.message}`; }
      finally { this.busy = false; }
    };
    // Focused buttons must not also activate the ship's hotkeys.
    for (const event of ['keydown', 'keyup']) this.root.addEventListener(event, e => e.stopPropagation());
  }
  show(copy, action, hidden = false) {
    this.root.hidden = hidden;
    if (this.busy) return;
    this.copy.textContent = copy; this.button.textContent = action;
  }
}
