/** Succès qu'on vient de débloquer (écran de fin, manette du Mode Fête, classement mondial). null s'il n'y en a pas. */
import { h } from './dom.js';

export const achList = (list) => (list.length ? h('div.ach-list', list.map((a) => h('div.ach.anim-pop', h('span', a.icon), h('div', h('b', a.name), h('small', a.desc))))) : null);
