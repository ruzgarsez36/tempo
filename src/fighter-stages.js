// Appearance is derived from earned level, never from a manually selected outfit.
export const FIGHTER_STAGES=Object.freeze([
  {id:'noob',name:'Noob',code:'N',level:1,last:24,range:'1–24',detail:'Genç, ince yapılı başlangıç hâli.'},
  {id:'beginner',name:'Beginner',code:'B',level:25,last:49,range:'25–49',detail:'Kasları belirginleşen atletik görünüm.'},
  {id:'expert',name:'Expert',code:'E',level:50,last:74,range:'50–74',detail:'Gelişmiş kaslar ve güçlü bir duruş.'},
  {id:'pro',name:'Pro',code:'P',level:75,last:100,range:'75–100',detail:'İleri kas gelişimi ve profesyonel dövüşçü görünümü.'},
]);
export const FIGHTERS=Object.freeze([
  {id:'sentinel',name:'Gölge',color:'#75e8ff',accent:'#3d90ed',icon:'activity',description:'Siyah saçlı, mavi gözlü; camgöbeği detaylı antrenman şortuyla sporcu'},
  {id:'oracle',name:'Fırtına',color:'#d6adff',accent:'#9363ef',icon:'wind',description:'Gümüş saçlı, gri-mor gözlü; mor detaylı antrenman şortuyla sporcu'},
  {id:'vanguard',name:'Demir',color:'#ffe0a1',accent:'#d49b4c',icon:'dumbbell',description:'Kumral saçlı, kahverengi gözlü; kehribar detaylı antrenman şortuyla sporcu'},
]);
export function stageForLevel(level=1){const l=Number.isFinite(Number(level))?Math.max(1,Math.floor(Number(level))):1;return FIGHTER_STAGES.find(s=>l<=s.last)||FIGHTER_STAGES[3];}
export function fighterFor(style){return FIGHTERS.find(f=>f.id===style)||FIGHTERS[0];}
export const fighterImage=(style,level)=>`/art/fighters/${fighterFor(style).id}-${stageForLevel(level).id}.png`;
