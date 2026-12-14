export const PLANET_PASSIVE_BONUS={
  Tellurique: {label:"Équilibrée",    metal:0.10,crystal:0.10,deut:0.10},
  Gazeuse:    {label:"Énergie +30%",  energy:0.30},
  Glaciale:   {label:"Deut +25%",     deut:0.25},
  Désertique: {label:"Énergie +20%",  energy:0.20},
  Océanique:  {label:"Deut +20%",     deut:0.20},
  Volcanique: {label:"Métal +15%",    metal:0.15},
  Forestière: {label:"Cristal +20%",  crystal:0.20},
};

export const multipliers={Paradisiaque:.75,Habitable:1,Marginale:1.2,Hostile:1.45,Inhospitalier:1.75};
export const resources={metal:'Métal',crystal:'Cristal',deut:'Deutérium',energy:'Énergie'};
export function adjustedBonus(type,level){
  const base=PLANET_PASSIVE_BONUS[type];
  if(!base)return null;
  const result={label:base.label};
  for(const key of Object.keys(resources)){
    if(base[key]!=null)result[key]=base[key]*(multipliers[level]??1);
  }
  return result;
}
const number=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2});
export const percent=value=>'+'+number.format(value*100)+' %';
