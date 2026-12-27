/** Contenus écrits directement en espagnol : ils remplacent les contenus français correspondants. */
import { QS_FRANCOPHONIE, FACTS_FRANCOPHONIE } from '../francophonie.js';
import { PREGUNTAS, DATOS, CAMBIOS } from './quiz.js';
import { DICHOS } from './rebus.js';
import { CARTAS, CARTAS_MAS, SOPAS, OCULTAS } from './mots.js';

const parRang = (fr, rows) => Object.fromEntries(fr.map((x, i) => [x[0], rows[i]]));

export default {
  quiz: { ...parRang(QS_FRANCOPHONIE, PREGUNTAS), ...CAMBIOS },
  faits: parRang(FACTS_FRANCOPHONIE, DATOS),
  expressions: DICHOS,
  interdits: CARTAS,
  interditsPlus: CARTAS_MAS,
  meles: SOPAS,
  cache: OCULTAS,
};
