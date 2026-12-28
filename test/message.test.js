// Message contract: the finished Message each Format posts. A mistake here looks plausible in the box and only shows after posting.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMessage } from "../js/message.js";

const article = {
  headline: "*Big* news_flash [live] ~now~ |x| `y` <b> C:\\temp",
  outlet: "The_Daily*",
  date: "November 9, 2026",
  link: "https://example.com/a_b*c?d=~1",
};

const expected = {
  discord: [
    "**\\*Big\\* news\\_flash \\[live\\] \\~now\\~ \\|x\\| \\`y\\` \\<b> C:\\\\temp**",
    "-# The\\_Daily\\* · November 9, 2026",
    "<https://example.com/a_b*c?d=~1>",
  ].join("\n"),
  whatsapp: [
    "**Big* news_flash [live] ~now~ |x| `y` <b> C:\\temp*",
    "The_Daily* · November 9, 2026",
    "https://example.com/a_b*c?d=~1",
  ].join("\n"),
  social: [
    "*Big* news_flash [live] ~now~ |x| `y` <b> C:\\temp",
    "The_Daily* · November 9, 2026",
    "https://example.com/a_b*c?d=~1",
  ].join("\n"),
  forums: [
    "[b]*Big* news_flash [live] ~now~ |x| `y` <b> C:\\temp[/b]",
    "The_Daily* · November 9, 2026",
    "[url]https://example.com/a_b*c?d=~1[/url]",
  ].join("\n"),
  markdown: [
    "**\\*Big\\* news\\_flash \\[live\\] \\~now\\~ \\|x\\| \\`y\\` \\<b> C:\\\\temp**",
    "The\\_Daily\\* · November 9, 2026",
    "<https://example.com/a_b*c?d=~1>",
  ].join("\n\n"),
};

for (const [format, text] of Object.entries(expected)) {
  test(`Message: ${format}`, () => {
    assert.equal(buildMessage(article, format).text, text);
  });
}
