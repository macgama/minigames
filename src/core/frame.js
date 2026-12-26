/** Mode Fête sur un seul appareil : l'écran et la manette tournent dans deux cadres d'une même page (games/fete-distance.js) et la préviennent ici. */
export const framed = (() => { try { return window.parent !== window && window.parent.location.origin === location.origin && /^#\/distance/.test(window.parent.location.hash); } catch { return false; } })();
/** part : 'host' ou 'pad' ; phase : ce qui s'y passe. */
export const tellFrame = (m) => { if (framed) window.parent.postMessage({ fete: 1, ...m }, location.origin); };
