const test = require("node:test")
const assert = require("node:assert")
const { parseAppId, pageTitle, titleCount, iconCount, step } = require("../parse.js")

const apps = require("../apps.json")

const GMAIL = apps["mail.google.com"]
const WA = apps["web.whatsapp.com"]
const icon = n => `https://ssl.gstatic.com/ui/v1/icons/mail/rfr/unreadcountfavicon/5/${n}.png`

test("web app window names", () => {
  assert.deepEqual(parseAppId("chrome-mail.google.com__-Default"), { browser: "chrome", host: "mail.google.com" })
  assert.deepEqual(parseAppId("brave-web.whatsapp.com__-Default"), { browser: "brave", host: "web.whatsapp.com" })
  assert.deepEqual(parseAppId("msedge-discord.com__channels_@me-Default"), { browser: "msedge", host: "discord.com" })
  assert.deepEqual(parseAppId("chrome-fmgjjmmmlfnkbppncabfkddbjimcfncm-Default"), { browser: "chrome", appId: "fmgjjmmmlfnkbppncabfkddbjimcfncm" })
  assert.equal(parseAppId("chrome-tooshort-Default"), null)
  assert.equal(parseAppId("google-chrome"), null)
  assert.equal(parseAppId("brave-browser"), null)
  assert.equal(parseAppId("foot"), null)
})

test("an installed app's name is dropped from its title", () => {
  assert.equal(pageTitle("Gmail - Inbox (2) - a@b.com - Gmail", "Gmail"), "Inbox (2) - a@b.com - Gmail")
  assert.equal(pageTitle("Chat - (3) Chat", "Chat"), "(3) Chat")
  assert.equal(pageTitle("WhatsApp Web", "WhatsApp Web"), "WhatsApp Web")
  assert.equal(pageTitle("(3) Chat", ""), "(3) Chat")
})

test("gmail titles", () => {
  assert.equal(titleCount(GMAIL, "Inbox (1) - a@b.com - Gmail"), 1)
  assert.equal(titleCount(GMAIL, "Inbox (1,204) - a@b.com - Gmail"), 1204)
  assert.equal(titleCount(GMAIL, "Inbox - a@b.com - Gmail"), 0)
  assert.equal(titleCount(GMAIL, "Join our webinar - a@b.com - Gmail"), null)
  assert.equal(titleCount(GMAIL, "Inbox - is full - a@b.com - Gmail"), null)
})

test("other titles", () => {
  assert.equal(titleCount(undefined, "(3) Discord"), 3)
  assert.equal(titleCount(undefined, "Google Calendar - Week of December 7, 2026"), 0)
  assert.equal(titleCount(WA, "web.whatsapp.com"), null)
})

test("favicon addresses", () => {
  assert.equal(iconCount(GMAIL, icon(0)), 0)
  assert.equal(iconCount(GMAIL, icon(2)), 2)
  assert.equal(iconCount(GMAIL, icon("4_2x")), 4)
  assert.equal(iconCount(GMAIL, icon("0_2x")), 0)
  assert.equal(iconCount(WA, "https://web.whatsapp.com/favicon/1x/f02/v4/"), 2)
  assert.equal(iconCount(WA, "https://web.whatsapp.com/favicon/1x/favicon/v4/"), 0)
  assert.equal(iconCount(undefined, "https://calendar.google.com/favicons_2026/calendar_11_32.ico"), null)
})

test("a lagging cache does not bring back a read email", () => {
  let s = step(undefined, GMAIL, ["Inbox (1) - a@b.com - Gmail"], icon(1))
  s = step(s, GMAIL, ["Inbox - a@b.com - Gmail"], icon(1))
  s = step(s, GMAIL, ["Subject - a@b.com - Gmail"], icon(1))
  assert.equal(s.count, 0)
})

test("with an email open, a cache change applies", () => {
  let s = step(undefined, GMAIL, ["Subject - a@b.com - Gmail"], icon(0))
  s = step(s, GMAIL, ["Subject - a@b.com - Gmail"], icon(2))
  assert.equal(s.count, 2)
})

test("cache arriving after start applies", () => {
  let s = step(undefined, WA, ["web.whatsapp.com"], "")
  assert.equal(s.count, 0)
  s = step(s, WA, ["web.whatsapp.com"], "https://web.whatsapp.com/favicon/1x/f01/v4/")
  assert.equal(s.count, 1)
})

test("a bad pattern matches nothing instead of throwing", () => {
  assert.equal(titleCount({ title: "(" }, "(3) x"), null)
  assert.equal(iconCount({ iconCount: "(" }, icon(1)), null)
})
