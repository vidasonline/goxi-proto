// --------- Estado base
const state = {
  screen: 1,
  // visíveis
  happiness: 70, health: 72, energy: 68, clean: 75, anxiety: 20,
  // ocultas (podemos usar nos cálculos)
  nutrition: 60, hydration: 60, independence: 40, stamina: 35, obedience: 30,
  lastAction: null, lookingDownUntil: 0,
};

const $  = (s, r=document)=>r.querySelector(s);
const $$ = (s, r=document)=>[...r.querySelectorAll(s)];
const clamp = (v,a=0,b=100)=>Math.max(a,Math.min(b,v));

// ---------- HUD
const debugList = $("#debugMetrics");
function renderHUD(){
  debugList.innerHTML = [
    ["happiness",state.happiness],["health",state.health],["energy",state.energy],
    ["clean",state.clean],["anxiety",state.anxiety],
    ["nutrition",state.nutrition],["hydration",state.hydration],
    ["independence",state.independence],["stamina",state.stamina],["obedience",state.obedience],
  ].map(([k,v])=>`<li><span>${k}</span><strong>${v.toFixed(0)}</strong></li>`).join("");
  $("#lastEvent").textContent = state.lastAction ? `last: ${state.lastAction}` : "—";
}

// ---------- construir UI de anéis em TODAS as .ring
function ensureRings(){
  $$(".ring").forEach(el=>{
    if(el.children.length) return;
    el.innerHTML = `
      <svg viewBox="0 0 90 90" aria-hidden="true">
        <circle class="bg" cx="45" cy="45" r="36"></circle>
        <circle class="fg" cx="45" cy="45" r="36"></circle>
      </svg>
      <label>${el.getAttribute("data-key")}</label>
    `;
  });
}

function setRing(el,pct){
  const r = 36, C = 2*Math.PI*r;
  const filled = (clamp(pct)/100)*C, rest = C - filled;
  el.style.strokeDasharray = `${filled} ${rest}`;
}

function renderRings(){
  $$(".ring").forEach(w=>{
    const key = w.getAttribute("data-key");
    setRing($(".fg", w), state[key]);
  });
}

// ---------- Navegação
function showScreen(i){
  state.screen=i;
  $$(".screen").forEach(s=>s.classList.remove("active"));
  $(`.screen[data-screen="${i}"]`).classList.add("active");
  $("#viewport").setAttribute("data-screen", `#${i}`);
  if(i>=2 && i<=9){ state.lookingDownUntil = performance.now()+3000; } // olha para baixo 3s
  updateFace(); renderHUD(); renderRings();
}

let current=1; showScreen(current);
window.addEventListener("wheel",e=>{
  if(e.deltaY>5) current = current>=9 ? 1 : current+1;
  else if(e.deltaY<-5) current = current<=1 ? 9 : current-1;
  showScreen(current);
});
window.addEventListener("keydown",e=>{
  if(e.key==="Enter" && state.screen>=2 && state.screen<=9){
    const a = $(`.screen[data-screen="${state.screen}"]`).getAttribute("data-action");
    doAction(a);
  }
});

// ---------- Cara/olhos
function updateFace(){
  const now = performance.now();
  const lookDown = now < state.lookingDownUntil;
  const y = lookDown ? 10 : (Math.sin(now/1300)*2);
  const x = Math.sin(now/1600)*2;
  $$(".pupil").forEach(p=>{
    p.style.setProperty("--pupilX", `${x}px`);
    p.style.setProperty("--pupilY", `${y}px`);
  });
}

// ---------- Ações e efeitos
const actionEffects = {
  feed(){ state.nutrition+=18; state.happiness+=6; state.energy+=2; state.lastAction="Feed"; },
  hydrate(){ state.hydration+=20; state.anxiety-=4; state.happiness+=3; state.lastAction="Hydration"; },
  play(){ state.happiness+=12; state.energy-=8; state.clean-=2; state.lastAction="Play"; },
  bath(){ state.clean+=22; state.anxiety-=6; state.lastAction="Bath"; },
  med(){ state.health+=12; state.anxiety-=3; state.lastAction="Med"; },
  train(){ state.obedience+=10; state.stamina+=4; state.happiness+=4; state.energy-=5; state.lastAction="Treinar"; },
  needs(){ state.clean+=26; state.health+=6; state.anxiety-=5; state.lastAction="Necessidades"; },
  hug(){ state.anxiety-=14; state.happiness+=8; state.lastAction="Hug"; }
};

function doAction(k){
  const fn = actionEffects[k];
  if(!fn) return;
  fn();
  clampAll(); renderHUD(); renderRings();
}

function clampAll(){
  Object.keys(state).forEach(k=>{
    if(typeof state[k] === "number") state[k] = clamp(state[k]);
  });
}

// ---------- Decaimento e derivação por segundo
function derive(){
  // energia regenera ligeiro se ansiedade baixa; caso contrário cai devagar
  state.energy += state.anxiety>60 ? -0.25 : 0.12;

  // saúde melhora se nutrição/hidratação/clean >=30
  const bad = [state.nutrition,state.hydration,state.clean].filter(v=>v<30).length;
  if(bad===0) state.health+=0.14; else state.health -= 0.22*bad;

  // felicidade “puxa” para média de (energia+saúde+clean)
  const base=(state.energy+state.health+state.clean)/3;
  state.happiness += (base-state.happiness)*0.05 - (state.anxiety-20)*0.005;

  clampAll();
}

ensureRings();
renderRings();
renderHUD();
setInterval(()=>{
  state.nutrition -= 0.6;
  state.hydration -= 0.6;
  state.clean     -= 0.15;
  state.anxiety   += 0.2;

  derive();
  renderHUD(); renderRings(); updateFace();
}, 1000);

// ---------- Persistência simples
const SAVE_KEY="goxi-mvp";
window.addEventListener("beforeunload",()=>{
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
});
try{
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
  if(saved && typeof saved==="object") Object.assign(state, saved);
}catch{}
