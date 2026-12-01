import charFalu from "./char-falu.json";
import charWeitaf from "./char-weitaf.json";
import charWeitam from "./char-weitam.json";
import charZhiliu from "./char-zhiliu.json";
import charLise from "./char-lise.json";
import charXibi from "./char-xibi.json";
import charLandi from "./char-landi.json";
import charFeina from "./char-feina.json";
import charNifu from "./char-nifu.json";
import charBaiheng from "./char-baiheng.json";
import charShuimu from "./char-shuimu.json";
import charBaonu from "./char-baonu.json";
import charSaiqi from "./char-saiqi.json";
import charZhangyu from "./char-zhangyu.json";
import charAote from "./char-aote.json";
import charLinen from "./char-linen.json";
import charHeitao from "./char-heitao.json";
import charTuosi from "./char-tuosi.json";
import charSonglu from "./char-songlu.json";
import charDafu from "./char-dafu.json";
import charKezhou from "./char-kezhou.json";
import charHaier from "./char-haier.json";
import charMaer from "./char-maer.json";
import charYeer from "./char-yeer.json";
import charYuming from "./char-yuming.json";
import charSuyi from "./char-suyi.json";
import charKami from "./char-kami.json";
import charFuluo from "./char-fuluo.json";
import charXier from "./char-xier.json";
import charSplise from "./char-splise.json";
import charKajia from "./char-kajia.json";
// Protagonistes multi-éléments : chaque entrée de build porte un champ
// `element` ("Dark", "Light"…) ; la fiche n'affiche que les builds de
// l'élément actif (cf. activeBuilds dans CharacterDetailClient).
import charEve from "./char-eve.json";
import charProtagonistFemale from "./char-protagonist-female.json";
import charProtagonistMale from "./char-protagonist-male.json";

// Nouveau perso : importer son JSON (import charXxx from "./char-xxx.json"),
// puis ajouter ...charXxx dans le tableau ci-dessous.

export const allBuilds = [
  ...charSplise,
  ...charKajia,
  ...charFalu,
  ...charWeitaf,
  ...charWeitam,
  ...charZhiliu,
  ...charLise,
  ...charXibi,
  ...charLandi,
  ...charFeina,
  ...charNifu,
  ...charBaiheng,
  ...charShuimu,
  ...charBaonu,
  ...charSaiqi,
  ...charZhangyu,
  ...charAote,
  ...charLinen,
  ...charHeitao,
  ...charTuosi,
  ...charSonglu,
  ...charDafu,
  ...charKezhou,
  ...charHaier,
  ...charMaer,
  ...charYeer,
  ...charYuming,
  ...charSuyi,
  ...charKami,
  ...charFuluo,
  ...charXier,
  ...charEve,
  ...charProtagonistFemale,
  ...charProtagonistMale,
];
