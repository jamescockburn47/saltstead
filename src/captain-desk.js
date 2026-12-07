import './captain-desk.css';
import { captainPage } from './captain-pages.js';
const TABS=[['voyage','Voyage'],['stores','Stores'],['crew','The crew'],['work','Workshop'],['research','Research'],['career','Your command'],['ports','Harbours']];
export class CaptainDesk {
  constructor(game) {
    this.game=game;this.open=false;this.tab='voyage';this.clock=0;
    this.launch=document.createElement('button');this.launch.id='captain-desk-open';this.launch.className='hud';
    this.launch.innerHTML='<span>⌁</span> Captain’s desk <kbd>H</kbd>';
    this.launch.onclick=()=>this.show();document.body.append(this.launch);
    this.root=document.createElement('section');this.root.id='captain-desk';this.root.hidden=true;
    this.root.setAttribute('role','dialog');this.root.setAttribute('aria-modal','true');this.root.setAttribute('aria-label','Captain’s desk');
    this.root.innerHTML=`<div class="desk-book"><header><div><span class="desk-kicker">SALTSTEAD · CAPTAIN’S PAPERS</span>
      <h1></h1></div><button class="desk-close" aria-label="Close captain’s desk">×</button></header>
      <div class="desk-layout"><nav aria-label="Captain’s papers"></nav><main class="desk-page"></main></div>
      <footer><span class="desk-message">The helmsman keeps the course while you attend to the ship.</span><span>ESC · return aboard</span></footer></div>`;
    document.body.append(this.root);this.root.querySelector('.desk-close').onclick=()=>this.hide();
    for(const [id,name]of TABS){const b=document.createElement('button');b.textContent=name;b.dataset.tab=id;b.onclick=()=>this.show(id);this.root.querySelector('nav').append(b);}
    this.root.addEventListener('click',e=>{if(e.target===this.root)this.hide();});
    for(const event of ['mousedown','mousemove','wheel'])this.root.addEventListener(event,e=>e.stopPropagation());
    addEventListener('keydown',e=>{
      if(this.game.adventure?.active)return;
      if(this.open){
        if(e.code==='Tab'){const buttons=[...this.root.querySelectorAll('button:not(:disabled)')],first=buttons[0],last=buttons.at(-1);
          if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
        if(e.code==='Escape'||e.code==='KeyH'){e.preventDefault();this.hide();}e.stopImmediatePropagation();}
      else if(e.code==='KeyH'&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){e.preventDefault();e.stopImmediatePropagation();this.show();}
    },true);
  }
  show(tab=this.tab){
    if(this.game.adventure?.active)return;
    if(this.game.mode==='helm')this.game.toggleTiller();
    this.game.keys.clear();this.game.dragging=false;this.tab=tab;this.open=true;this.root.hidden=false;
    this.game.signals?.ui?.hide?.();this.render();
    this.root.querySelector('.desk-message').textContent=this.game.course&&this.game.crew>=1?'The helmsman keeps the course while you attend to the ship.':this.game.portui.open?'The harbour holds your ship while the chandler works.':'Your ship is still at sea. Lay a course for the helmsman before turning to your papers.';
    this.root.querySelector(`[data-tab="${tab}"]`)?.focus({preventScroll:true});
  }
  hide(){this.open=false;this.root.hidden=true;this.game.keys.clear();this.launch.focus({preventScroll:true});}
  render(){
    if(!this.open)return;
    this.root.querySelector('h1').textContent=this.game.shipName||'The Sea Rover';
    for(const b of this.root.querySelectorAll('[data-tab]')){b.classList.toggle('selected',b.dataset.tab===this.tab);b.setAttribute('aria-current',b.dataset.tab===this.tab?'page':'false');}
    const page=this.root.querySelector('.desk-page'),scroll=page.scrollTop;
    const view=captainPage(this.game,this.tab);
    page.replaceChildren();
    const eyebrow=document.createElement('span');eyebrow.className='desk-kicker';eyebrow.textContent=view.eyebrow||'ABOARD YOUR SHIP';
    const title=document.createElement('h2');title.textContent=view.title;
    const copy=document.createElement('p');copy.className='desk-intro';copy.textContent=view.copy||'';
    page.append(eyebrow,title,copy);
    for(const section of view.sections||[]){
      const wrap=document.createElement('section');wrap.className='desk-section';
      if(section.title){const h=document.createElement('h3');h.textContent=section.title;wrap.append(h);}
      if(section.text){const p=document.createElement('p');p.textContent=section.text;wrap.append(p);}
      if(section.rows){const dl=document.createElement('dl');for(const [name,value]of section.rows){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=name;dd.textContent=value;dl.append(dt,dd);}wrap.append(dl);}
      if(section.meter!=null){const meter=document.createElement('meter');meter.min=0;meter.max=1;meter.value=section.meter;meter.setAttribute('aria-label',section.title||'Condition');wrap.append(meter);}
      for(const action of section.actions||[]){const b=document.createElement('button');b.className='desk-action';b.textContent=action.label;b.disabled=!!action.disabled;
        b.onclick=async()=>{if(this.busy)return;this.busy=true;b.disabled=true;try{const result=await action.run();
          if(result?.message)this.message(result.message);else if(typeof result==='string')this.message(result);
          await this.game.persist();
        }catch(error){this.message(`Could not finish: ${error.message}`);}finally{this.busy=false;this.render();}};wrap.append(b);}
      page.append(wrap);
    }
    page.scrollTop=scroll;
  }
  message(text){this.root.querySelector('.desk-message').textContent=text;this.game.say(text,7);}
  update(dt){this.clock+=dt;if(this.open&&this.clock>3&&!this.busy&&!this.root.querySelector('.desk-action:focus,.desk-action:hover')){this.clock=0;this.render();}
    this.launch.hidden=!!this.game.adventure?.active;
  }
}
