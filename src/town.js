// Selected, fictionalised 1700s port districts, bounded independently of Earth.
import { TOWNS, GOOD_BASE } from './town-catalogue.js';
export { TOWNS } from './town-catalogue.js';
export const GOODS = Object.keys(GOOD_BASE);
export const TOWN_BOUNDS = { minX: -42, maxX: 42, minZ: -12, maxZ: 72 };
export const CARGO_LIMIT = 24;
export function townLayout(id) {
  const town = TOWNS[id];
  if (!town) return null;
  const plans = {
    quay:[8,24,40,56], loose:[6,25,43,62], plaza:[5,20,49,65],
    warehouses:[8,27,48,65], avenue:[7,24,45,63], fishing:[5,28,52],
    lanes:[4,19,35,51,66], canal:[6,25,48,65], yard:[5,23,51,66],
    bazaar:[6,21,44,62], river:[5,24,45,64], fort:[6,28,50,65],
  };
  const rows = plans[town.plan], seed = [...id].reduce((n,c)=>n+c.charCodeAt(0),0);
  const buildings = [];
  for (let row=0;row<rows.length;row++) for (const side of [-1,1]) {
    const original=id==='port-royal';
    buildings.push({x:side*(original?24:23+(seed+row)%5),
      z:original?8+row*16:rows[row]+(side>0?(seed%3)-1:0),
      w:original?17:15+(seed+row)%4,d:original?12:10+(seed+row*2)%3,
      h:original?7+(row%2)*2:5.7+(seed+row*3+(side>0?2:0))%5,
      service:''});
  }
  const services=[{id:'tender',name:'Return to ship',x:0,z:-8}];
  const names={market:'Exchange & provisions',tavern:town.tavern,yard:'Shipwright & prize broker',inn:'Harbour lodgings · save point'};
  const slots={market:0,tavern:3,yard:(rows.length-2)*2,inn:(rows.length-1)*2+1};
  if(rows.length===3)slots.yard=4;
  for(const [service,i] of Object.entries(slots)) {
    const b=buildings[i];b.service=service;
    services.push({id:service,name:names[service],x:b.x-Math.sign(b.x)*(b.w/2+3),z:b.z});
  }
  // Preserve Port Royal's established service thresholds for existing voyages.
  if(id==='port-royal')for(const v of services) {
    const at={market:[-12,8],tavern:[13,24],yard:[-13,41],inn:[13,57]}[v.id];
    if(at){v.x=at[0];v.z=at[1];}
  }
  services.push({id:'notice',name:'Harbour notices',x:0,z:39});
  const alley={id:'smuggler',name:'Back-alley smuggler · rumours & rare stock',x:-14,z:33};
  return { ...town, id, services, alley, buildings, bounds: TOWN_BOUNDS };
}
export function nearService(layout, player) {
  const list = layout.alley ? [...layout.services, layout.alley] : layout.services;
  return list.find(s => Math.hypot(s.x - player.x, s.z - player.z) < 3.3) || null;
}
export function priceAt(id, good) {
  if (!TOWNS[id] || !GOODS.includes(good)) return null;
  const base = GOOD_BASE[good], town = TOWNS[id];
  const buy = base + (town.export === good ? -5 : town.imports.includes(good) ? 12 : 7);
  return { buy, sell: buy - 4 };
}
export function acceptCargo(value) {
  let remaining = CARGO_LIMIT;
  return Object.fromEntries(GOODS.map(g => {
    const n = Number.isFinite(value?.[g]) ? Math.min(remaining, Math.max(0, Math.floor(value[g]))) : 0;
    remaining -= n; return [g, n];
  }));
}
export function trade(gold, cargo, id, good, buying) {
  const prices = priceAt(id, good), stock = acceptCargo(cargo);
  if (!prices || !Number.isFinite(gold) || gold < 0) return null;
  if (buying && (gold < prices.buy || Object.values(stock).reduce((a, b) => a + b, 0) >= CARGO_LIMIT)) return null;
  if (!buying && stock[good] === 0) return null;
  stock[good] += buying ? 1 : -1;
  return { gold: gold + (buying ? -prices.buy : prices.sell), cargo: stock };
}
