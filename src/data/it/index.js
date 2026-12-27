/** Contenus écrits directement en italien : ils remplacent les contenus français correspondants. */
import { QS_FRANCOPHONIE, FACTS_FRANCOPHONIE } from '../francophonie.js';
import { QUIZ, FATTI, CAMBI } from './quiz.js';
import { MODI_DI_DIRE } from './rebus.js';
import { CARTE, CARTE_PIU, GRIGLIE, NASCOSTE } from './mots.js';

const parRang = (fr, rows) => Object.fromEntries(fr.map((x, i) => [x[0], rows[i]]));

export default {
  quiz: { ...parRang(QS_FRANCOPHONIE, QUIZ), ...CAMBI },
  faits: parRang(FACTS_FRANCOPHONIE, FATTI),
  expressions: MODI_DI_DIRE,
  interdits: CARTE,
  interditsPlus: CARTE_PIU,
  meles: GRIGLIE,
  cache: NASCOSTE,
};
