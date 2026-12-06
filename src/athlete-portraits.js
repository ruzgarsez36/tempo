import {fighterFor,stageForLevel,fighterImage} from './fighter-stages.js';
let renderId=0;
export function hunterAvatar({style='sentinel',level=1}={}){
  const fighter=fighterFor(style),stage=stageForLevel(level),id=`tempo-athlete-${++renderId}`;
  return `<svg class="hunter-avatar-art playable-portrait athlete-portrait stage-${stage.id}" viewBox="0 0 360 540" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="${id}-title ${id}-desc" focusable="false" style="--portrait-accent:${fighter.color}" data-fighter-stage="${stage.id}">
    <title id="${id}-title">${fighter.name} · ${stage.name}</title><desc id="${id}-desc">${fighter.description}. ${stage.detail} Dövüş ve fitness animesinden esinlenen özgün oyun karakteri.</desc>
    <defs><radialGradient id="${id}-light"><stop stop-color="${fighter.accent}" stop-opacity=".12"/><stop offset="1" stop-color="${fighter.accent}" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="180" cy="288" rx="175" ry="219" fill="url(#${id}-light)"/>
    <ellipse cx="180" cy="511" rx="86" ry="9" fill="#020715" opacity=".6"/>
    <image class="portrait-figure" href="${fighterImage(style,level)}" x="10" y="0" width="340" height="510" preserveAspectRatio="xMidYMid meet"/>
  </svg>`;
}
