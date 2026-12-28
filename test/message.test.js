// Message contract: the finished Message each Format posts. A mistake here looks plausible in the box and only shows after posting.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMessage } from "../js/message.js";

const article = {
  headline: "*Big* news_flash [live] ~now~ |x| `y` <b> C:\\temp x^2",
  outlet: "The_Daily* (US)",
  date: "November 9, 2026",
  link: "https://example.com/a_b*c?d=~1",
};

const expected = {
  reddit: [
    "**\\*Big\\* news\\_flash \\[live\\] \\~now\\~ \\|x\\| \\`y\\` \\<b> C:\\\\temp x\\^2**",
    "^(The\\_Daily\\* \\(US\\) · November 9, 2026)",
    "https://example.com/a_b*c?d=~1",
  ].join("\n\n"),
  email: [
    "*Big* news_flash [live] ~now~ |x| `y` <b> C:\\temp x^2",
    "The_Daily* (US) · November 9, 2026",
    "https://example.com/a_b*c?d=~1",
  ].join("\n"),
  discord: [
    "**\\*Big\\* news\\_flash \\[live\\] \\~now\\~ \\|x\\| \\`y\\` \\<b> C:\\\\temp x^2**",
    "-# The\\_Daily\\* (US) · November 9, 2026",
    "<https://example.com/a_b*c?d=~1>",
  ].join("\n"),
  whatsapp: [
    "**Big* news_flash [live] ~now~ |x| `y` <b> C:\\temp x^2*",
    "The_Daily* (US) · November 9, 2026",
    "https://example.com/a_b*c?d=~1",
  ].join("\n"),
  social: [
    "*Big* news_flash [live] ~now~ |x| `y` <b> C:\\temp x^2",
    "The_Daily* (US) · November 9, 2026",
    "https://example.com/a_b*c?d=~1",
  ].join("\n"),
  forums: [
    "[b]*Big* news_flash [live] ~now~ |x| `y` <b> C:\\temp x^2[/b]",
    "The_Daily* (US) · November 9, 2026",
    "[url]https://example.com/a_b*c?d=~1[/url]",
  ].join("\n"),
  markdown: [
    "**\\*Big\\* news\\_flash \\[live\\] \\~now\\~ \\|x\\| \\`y\\` \\<b> C:\\\\temp x^2**",
    "The\\_Daily\\* (US) · November 9, 2026",
    "<https://example.com/a_b*c?d=~1>",
  ].join("\n\n"),
};

const link = '<a href="https://example.com/a_b*c?d=~1">https://example.com/a_b*c?d=~1</a>';
const headlineHtml = "*Big* news_flash [live] ~now~ |x| `y` &lt;b&gt; C:\\temp x^2";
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
