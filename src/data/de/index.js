/** Contenus écrits directement en allemand : ils remplacent les contenus français correspondants. */
import { QS_FRANCOPHONIE, FACTS_FRANCOPHONIE } from '../francophonie.js';
import { QUIZ, FAKTEN, TAUSCH } from './quiz.js';
import { REDEWENDUNGEN } from './rebus.js';
import { KARTEN, KARTEN_PLUS, GITTER, GALGEN } from './mots.js';

const parRang = (fr, rows) => Object.fromEntries(fr.map((x, i) => [x[0], rows[i]]));

export default {
  quiz: { ...parRang(QS_FRANCOPHONIE, QUIZ), ...TAUSCH },
  faits: parRang(FACTS_FRANCOPHONIE, FAKTEN),
  expressions: REDEWENDUNGEN,
  interdits: KARTEN,
  interditsPlus: KARTEN_PLUS,
  meles: GITTER,
  cache: GALGEN,
};
