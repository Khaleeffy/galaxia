import {adjustedBonus,percent,PLANET_PASSIVE_BONUS,multipliers} from './bonuses';

const amounts={
  Tellurique:{metal:.1,crystal:.1,deut:.1},
  Gazeuse:{energy:.3},Glaciale:{deut:.25},Désertique:{energy:.2},
  Océanique:{deut:.2},Volcanique:{metal:.15},Forestière:{crystal:.2}
};
test.each([['Paradisiaque',.75],['Habitable',1],['Marginale',1.2],['Hostile',1.45],['Inhospitalier',1.75]])(
  '%s uses the same production factor for all seven planet types',(level,factor)=>{
    expect(multipliers[level]).toBe(factor);
    for(const [type,base] of Object.entries(amounts)){
      const result=adjustedBonus(type,level);
      expect(Object.keys(result)).toEqual(['label',...Object.keys(base)]);
      for(const [key,value] of Object.entries(base)){
        expect(result[key]).toBeCloseTo(value*factor);
        expect(PLANET_PASSIVE_BONUS[type][key]).toBe(value);
      }
    }
  }
);
test('display retains fractional bonuses without floating point artefacts',()=>{
  expect(percent(adjustedBonus('Glaciale','Inhospitalier').deut)).toBe('+43,75 %');
  expect(percent(adjustedBonus('Volcanique','Hostile').metal)).toBe('+21,75 %');
  expect(percent(adjustedBonus('Forestière','Marginale').crystal)).toBe('+24 %');
  expect(adjustedBonus('inconnue','Hostile')).toBeNull();
});
