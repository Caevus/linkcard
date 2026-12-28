// Message contract: the finished Message each Format posts. A mistake here looks plausible in the box and only shows after posting.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMessage } from "../js/message.js";

const article = {
  headline: "*Big* news_flash [live] ~now~ |x| `y` <b> C:\\temp x^2 &copy; AT&T",
  outlet: "The_Daily* (US)",
  date: "November 9, 2026",
  link: "https://example.com/a_b*c?d=~1",
};

const expected = {
  reddit: [
    "**\\*Big\\* news\\_flash \\[live\\] \\~now\\~ \\|x\\| \\`y\\` \\<b> C:\\\\temp x\\^2 \\&copy; AT&T**",
    "^(The\\_Daily\\* \\(US\\) · November 9, 2026)",
    "https://example.com/a_b*c?d=~1",
  ].join("\n\n"),
  email: [
    "*Big* news_flash [live] ~now~ |x| `y` <b> C:\\temp x^2 &copy; AT&T",
    "The_Daily* (US) · November 9, 2026",
    "https://example.com/a_b*c?d=~1",
  ].join("\n"),
  discord: [
    "**\\*Big\\* news\\_flash \\[live\\] \\~now\\~ \\|x\\| \\`y\\` \\<b> C:\\\\temp x^2 \\&copy; AT&T**",
    "-# The\\_Daily\\* (US) · November 9, 2026",
    "<https://example.com/a_b*c?d=~1>",
  ].join("\n"),
  whatsapp: [
    "**Big* news_flash [live] ~now~ |x| `y` <b> C:\\temp x^2 &copy; AT&T*",
    "The_Daily* (US) · November 9, 2026",
    "https://example.com/a_b*c?d=~1",
  ].join("\n"),
  social: [
    "*Big* news_flash [live] ~now~ |x| `y` <b> C:\\temp x^2 &copy; AT&T",
    "The_Daily* (US) · November 9, 2026",
    "https://example.com/a_b*c?d=~1",
  ].join("\n"),
  forums: [
    "[b]*Big* news_flash [live] ~now~ |x| `y` <b> C:\\temp x^2 &copy; AT&T[/b]",
    "The_Daily* (US) · November 9, 2026",
    "[url]https://example.com/a_b*c?d=~1[/url]",
  ].join("\n"),
  markdown: [
    "**\\*Big\\* news\\_flash \\[live\\] \\~now\\~ \\|x\\| \\`y\\` \\<b> C:\\\\temp x^2 \\&copy; AT&T**",
    "The\\_Daily\\* (US) · November 9, 2026",
    "<https://example.com/a_b*c?d=~1>",
  ].join("\n\n"),
};

const link = '<a href="https://example.com/a_b*c?d=~1">https://example.com/a_b*c?d=~1</a>';
const headlineHtml = "*Big* news_flash [live] ~now~ |x| `y` &lt;b&gt; C:\\temp x^2 &amp;copy; AT&amp;T";
const expectedHtml = {
  reddit: `<p><strong>${headlineHtml}</strong></p><p><sup>The_Daily* (US) · November 9, 2026</sup></p><p>${link}</p>`,
  email: `<p><strong>${headlineHtml}</strong><br>The_Daily* (US) · November 9, 2026<br>${link}</p>`,
};

for (const [format, text] of Object.entries(expected)) {
  test(`Message: ${format}`, () => {
    const message = buildMessage(article, format);
    assert.equal(message.text, text);
    assert.equal(message.html, expectedHtml[format]);
  });
}

test("Message: HTML in a headline stays text in the HTML versions", () => {
  const hostile = { ...article, headline: `<img src=x onerror="alert('hi')"> &amp;` };
  for (const format of ["email", "reddit"]) {
    const { html } = buildMessage(hostile, format);
    assert.ok(html.includes("<strong>&lt;img src=x onerror=&quot;alert(&#39;hi&#39;)&quot;&gt; &amp;amp;</strong>"), format);
    assert.ok(!html.includes("<img"), format);
  }
});

test("Message: length limits for X, Bluesky, and Threads", () => {
  const short = "https://example.com/a"; // X counts 23, Bluesky shows "example.com/a" (13), Threads counts 21
  const tooLong = (headline, link = short) =>
    buildMessage({ headline, outlet: "", date: "", link }, "social").tooLong.map((s) => `${s.name} ${s.limit}`);
  const a = (n) => "a".repeat(n);

  // Each headline is followed by one new line and the link.
  assert.deepEqual(tooLong(a(256)), []); // X: 256 + 1 + 23 = 280
  assert.deepEqual(tooLong(a(257)), ["X 280"]);
  assert.deepEqual(tooLong(a(286)), ["X 280"]); // Bluesky: 286 + 1 + 13 = 300
  assert.deepEqual(tooLong(a(287)), ["X 280", "Bluesky 300"]);
  assert.deepEqual(tooLong(a(478)), ["X 280", "Bluesky 300"]); // Threads: 478 + 1 + 21 = 500
  assert.deepEqual(tooLong(a(479)), ["X 280", "Bluesky 300", "Threads 500"]);

  // A long link counts in full on Threads only.
  assert.deepEqual(tooLong("Headline", `https://example.com/news/${a(600)}?utm=${a(50)}`), ["Threads 500"]);

  // X counts wide characters and emoji as 2, whatever an emoji is made of; accents and curly quotes count as 1.
  for (const two of ["中", "👨‍👩‍👧‍👦", "👍🏽", "🇺🇸", "1️⃣", "❤️"]) {
    assert.deepEqual(tooLong(two.repeat(128)).filter((s) => s.startsWith("X")), [], two);
    assert.deepEqual(tooLong(two.repeat(128) + "a").filter((s) => s.startsWith("X")), ["X 280"], two);
  }
  assert.deepEqual(tooLong("é’".normalize("NFD").repeat(128)), []);
});
