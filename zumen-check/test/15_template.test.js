// 画面の器（src/template.html）の約束ごと。
// 画面そのものはブラウザでしか確かめられないが、「崩すと静かに壊れる」
// 取り決めだけは Node で押さえておく。
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "src", "template.html"), "utf8");
const uiJs = fs.readFileSync(path.join(root, "src", "js", "30_ui.js"), "utf8");

function block(re) {
  const m = re.exec(html);
  return m ? m[1] : null;
}

// 照合結果は別ウインドウに出す。30_ui.js は <style id="result-css"> の中身だけを
// 別ウインドウへ写すので、メインページ側の変数（--border など）に頼っていると、
// 別ウインドウでだけ色や罫線が消える（エラーにはならないので気付けない）。
exports.結果ウインドウのスタイルはそれだけで完結している = () => {
  const css = block(/<style id="result-css">([\s\S]*?)<\/style>/);
  assert.ok(css, '<style id="result-css"> がある');
  assert.ok(uiJs.includes('getElementById("result-css")'), "30_ui.js が result-css を別ウインドウへ写している");
  const defined = new Set();
  css.replace(/(--[\w-]+)\s*:/g, (_, v) => defined.add(v));
  const used = new Set();
  css.replace(/var\(\s*(--[\w-]+)/g, (_, v) => used.add(v));
  assert.ok(used.size > 0, "変数を使っている");
  for (const v of used) assert.ok(defined.has(v), v + " は result-css の中で定義されていない");
  // 変数は .zr に付けるので、結果の画面の外（body など）では使えない
  const outside = css.replace(/\.zr[^{]*\{[^}]*\}/g, "");
  assert.equal(/var\(/.test(outside), false, ".zr の外で変数を使っている: " + outside.trim().slice(0, 120));
};

// 30_ui.js が結果の画面で使うクラスは、result-css に定義があること
// （メインページ側のスタイルに書いてしまうと、別ウインドウでは効かない）
exports.結果ウインドウで使うクラスは結果用のスタイルにある = () => {
  const css = block(/<style id="result-css">([\s\S]*?)<\/style>/);
  for (const cls of [
    "zr-head", "zr-title", "zr-files", "zr-verdict", "zr-cards", "zr-card", "zr-note", "zr-legend",
    "zr-scroll", "zr-table", "zr-chip", "zr-none", "zr-stale", "zr-btn", "zr-body",
  ]) {
    assert.ok(new RegExp("\\." + cls + "\\b").test(css), "." + cls + " が result-css に無い");
    assert.ok(uiJs.includes(cls), cls + " を 30_ui.js が使っていない（消し忘れのスタイル）");
  }
};

// 画面の骨組み: 照合の操作はヘッダーの帯（<main> の外）、図面2枚は .panels の中で
// 左右に並び、照合結果の表はページの中には置かない（別ウインドウ）。
exports.照合の操作は帯にあり図面は左右に並ぶ = () => {
  const body = block(/<body>([\s\S]*?)<!--@SCRIPTS-->/);
  assert.ok(body, "body がある");
  const iCheck = body.indexOf('<section id="check">');
  const iMain = body.indexOf("<main>");
  assert.ok(iCheck > 0 && iMain > 0 && iCheck < iMain, "#check は <main> より前（ヘッダーの帯）");
  const check = body.slice(iCheck, iMain);
  for (const id of ["ck-labels", "ck-spacing", "ck-total", "tol", "cmp-unit", "ck-marks", "run-check", "csv-dl", "result-open"]) {
    assert.ok(check.includes('id="' + id + '"'), "#" + id + " が帯の中にある");
  }
  const panels = /<div class="panels">([\s\S]*?)<\/div>\s*<!--/.exec(body);
  assert.ok(panels, ".panels がある");
  assert.ok(
    panels[1].indexOf('id="panel-base-body"') < panels[1].indexOf('id="panel-cmp-body"'),
    "基準が左・比較が右の順"
  );
  assert.equal(body.includes('id="result"'), false, "結果の表はページの中に置かない");
  assert.ok(body.includes('id="result-dock"'), "別ウインドウを開けないときの表示先はある");
  // 左右に並べる指定と、狭い画面で積み直す指定
  assert.ok(/\.panels\s*\{[^}]*display:\s*flex/.test(html), ".panels は横並び");
  assert.ok(/@media[^{]*max-width[^{]*\{[\s\S]*?\.panels\s*\{[^}]*flex-direction:\s*column/.test(html), "狭い画面では縦に積む");
};
