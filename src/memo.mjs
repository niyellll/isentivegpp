// Memo 001/GPP/XII/2026. Nominal values in rupiah.
export function tiers(omzet, role) {
  const mil = omzet / 1000000;
  if (role === 'SALES') {
    const amount = mil > 4000 ? 2000 : mil > 3000 ? 1500 : mil > 2000 ? 1000 :
      mil > 300 ? 600 : mil > 200 ? 400 : mil >= 50 ? 250 : 0;
    return [amount * 1000, 0];
  }
  const bands = role === 'SUBSIDI'
    ? [[2000,750,750],[1000,500,500],[500,350,350],[300,250,250]]
    : [[3000,3500,1000],[2000,2500,750],[1000,1500,500],[500,750,250],[300,500,150],[100,200,100]];
  const [,base,scd] = bands.find(([min]) => mil >= min) || [0,0,0];
  return [base*1000,scd*1000];
}

export function weights(channel, role) {
  if (channel === 'GT') return [70,20,10,0];
  if (channel === 'KOSMETIK') return [65,25,10,0];
  if (channel === 'MT') return role === 'SALES' ? [50,20,20,10] : [50,30,10,10];
  throw Error('Kanal harus GT, MT atau KOSMETIK');
}
