// Original vector boss illustration; player portraits live in a separate module.
export {hunterAvatar} from './athlete-portraits.js';
let serial=0;
const clamp=(value,max)=>Math.max(0,Math.min(max,Math.floor(Number(value)||0)));

function defs(id, c) {
  return `<defs>
    <linearGradient id="${id}-metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#476079"/><stop offset=".42" stop-color="#203247"/><stop offset=".7" stop-color="#0c1828"/><stop offset="1" stop-color="#34465c"/></linearGradient>
    <linearGradient id="${id}-cloth" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c.edge}"/><stop offset=".22" stop-color="${c.cloth}"/><stop offset=".76" stop-color="#0b1222"/><stop offset="1" stop-color="${c.dark}"/></linearGradient>
    <linearGradient id="${id}-blade" x1="0" y1="0" x2="1" y2=".7"><stop stop-color="#f1fdff"/><stop offset=".38" stop-color="${c.bright}"/><stop offset=".42" stop-color="${c.mid}"/><stop offset="1" stop-color="${c.dark}"/></linearGradient>
    <linearGradient id="${id}-face" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#bbd2d9"/><stop offset=".5" stop-color="#66818f"/><stop offset="1" stop-color="#263c50"/></linearGradient>
    <radialGradient id="${id}-aura"><stop stop-color="${c.mid}" stop-opacity=".2"/><stop offset=".52" stop-color="${c.mid}" stop-opacity=".075"/><stop offset="1" stop-color="${c.mid}" stop-opacity="0"/></radialGradient>
    <filter id="${id}-glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="${id}-soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="8"/></filter>
  </defs>`;
}

// phase: 0 = intact, 1 = fractured, 2 = defeated. All states remain still.
export function gateBoss({phase=0}={}) {
  const p=clamp(phase,2),id=`tempo-gate-${++serial}`,c={bright:p===2?'#9efbd6':'#c5b1ff',mid:p===2?'#44bfa3':'#8c6aee',dark:'#292044'};
  return `<svg class="gate-boss-art" viewBox="0 0 320 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="${id}-title ${id}-desc" focusable="false">
    <title id="${id}-title">Eşik Muhafızı${p===2?' · Yenildi':p===1?' · Zırhı çatladı':''}</title><desc id="${id}-desc">Rünlü bir kapının önünde duran özgün kristal muhafız.</desc>
    ${defs(id,{...c,cloth:'#171c35',edge:'#65588c'})}
    <ellipse cx="160" cy="128" rx="132" ry="108" fill="url(#${id}-aura)"/>
    <g fill="none" stroke="${c.mid}"><path d="M58 217V116a102 102 0 0 1 204 0v101" stroke-width="2" opacity=".5"/><path d="M70 217V117a90 90 0 0 1 180 0v100" stroke-width="7" opacity=".13"/><path d="M54 153h13M54 183h13M253 153h13M253 183h13M83 67l8 7M229 74l8-7M154 17h12" stroke-width="3" opacity=".7"/></g>
    <path d="M52 217h216M72 225h176" stroke="${c.mid}" opacity=".35"/>
    <ellipse cx="160" cy="216" rx="84" ry="11" fill="#030815" opacity=".75"/>
    <g opacity="${p===2?'.32':'1'}">
      <path d="M119 103l-27 17-17 52 20 28 25-32 13-24M201 103l27 17 17 52-20 28-25-32-13-24" fill="url(#${id}-metal)" stroke="#77639b" stroke-width="1.3"/>
      <path d="M111 115l-31 5 15-39 39 19zM209 115l31 5-15-39-39 19z" fill="#383250" stroke="${c.mid}"/>
      <path d="M86 112l12-21 22 10M234 112l-12-21-22 10" fill="none" stroke="${c.bright}" opacity=".6"/>
      <path d="M129 103l31-15 31 15 18 37-10 37-17 13 13 28-30-8-27 9 7-29-26-13-9-37z" fill="url(#${id}-metal)" stroke="#786792" stroke-width="1.5"/>
      <path d="M124 117l36 13 37-13-10 29-27 15-26-16z" fill="#4b4262" stroke="${c.mid}"/>
      <path d="M135 153l25 15 26-15-4 23-22 13-20-13z" fill="#26233c" stroke="#63517f"/>
      <path d="M129 78l-3-21 16-28 17 11 19-11 16 29-4 21-16 22h-30z" fill="url(#${id}-metal)" stroke="${c.mid}" stroke-width="1.2"/>
      <path d="M132 58l-15-25 22 11M188 58l15-25-22 11" fill="#47405a" stroke="${c.mid}"/>
      <path d="M138 66l16 6 6 13 6-13 17-6-6 18-17 12-17-12z" fill="#080c1c"/>
      <path d="M140 70l11 4M169 74l11-4" stroke="${c.bright}" stroke-width="2.6" filter="url(#${id}-glow)"/>
      <path d="M160 117l11 23-11 25-11-25z" fill="${c.dark}" stroke="${c.bright}"/>
      <path d="M160 127l5 13-5 14-5-14z" fill="${c.bright}" filter="url(#${id}-glow)"/>
      <path d="M93 158l16 11-14 27-9-10zM227 158l-16 11 14 27 9-10z" fill="#302c47" stroke="#786495"/>
      ${p>=1?`<path d="M169 102l-9 13 8 8-11 19 9 10-10 17M122 122l15 9-6 12M196 133l-11 9 5 9" fill="none" stroke="${c.bright}" stroke-width="1.7" filter="url(#${id}-glow)"/>`:''}
    </g>
    ${p===2?`<g fill="${c.bright}" filter="url(#${id}-glow)"><path d="M160 99l17 30-17 35-17-35z"/><path d="M114 103l4 10-4 12-4-12zM209 86l4 9-4 12-4-12zM136 63l3 7-3 9-3-9zM181 191l3 7-3 9-3-9z"/></g><circle cx="160" cy="131" r="48" fill="none" stroke="${c.mid}" stroke-dasharray="2 7"/>`:''}
  </svg>`;
}
