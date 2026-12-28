// How a text is written, told from its characters: which way it reads, its language, and the device fonts it
// needs. The stored typefaces cover Latin, Cyrillic, and Greek (fonts.js). The scripts here use the person's own.

/**
 * Each script without a stored font: its language and device fonts. The first one present sets the language, so
 * kana means Japanese and Hangul means Korean, and Han characters alone are taken for Chinese.
 */
const DEVICE = [
  [/[\p{Script=Hiragana}\p{Script=Katakana}]/u, "ja",
    '"Hiragino Sans", "Yu Gothic", Meiryo, "Noto Sans CJK JP", "Noto Sans JP"'],
  [/\p{Script=Hangul}/u, "ko", '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans CJK KR", "Noto Sans KR"'],
  [/\p{Script=Han}/u, "zh-Hans", '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC"'],
  [/\p{Script=Arabic}/u, "ar", '"Geeza Pro", "Segoe UI", "Noto Sans Arabic", "Noto Naskh Arabic", Tahoma'],
  [/\p{Script=Hebrew}/u, "he", '"Arial Hebrew", "Segoe UI", "Noto Sans Hebrew", Arial'],
];
const RIGHT_TO_LEFT = /[\p{Script=Hebrew}\p{Script=Arabic}]/u;
const BEYOND_LATIN_1 = /(?![\u0000-\u00ff])[\p{L}\p{M}]/u;

/**
 * @returns {{rtl:boolean, lang:string, fonts:string, tall:boolean}} `rtl`: the first letter reads right to left.
 *   `lang` and `fonts` are empty unless the text needs device fonts; Japanese kanji beside kana counts as
 *   Japanese. `tall`: it has letters that may rise or hang further than English ones do.
 */
export function writingOf(text) {
  const needed = DEVICE.filter(([script]) => script.test(text));
  // one set of Chinese-character forms per text: kana or Hangul rules out the Chinese fonts
  const fonts = needed.filter(([, lang], i) => !(lang === "zh-Hans" && i > 0 && /^(ja|ko)$/.test(needed[0][1])));
  return {
    rtl: RIGHT_TO_LEFT.test(text.match(/\p{L}/u)?.[0] ?? ""),
    lang: needed[0]?.[1] ?? "",
    fonts: fonts.map(([, , list]) => list).join(", "),
    tall: BEYOND_LATIN_1.test(text),
  };
}
