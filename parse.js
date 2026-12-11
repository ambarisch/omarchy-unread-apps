// Reads unread counts. Used by Service.qml and tests/. What is particular to
// one app lives in apps.json; each function takes that app's entry as `rule`,
// undefined for an app that has none.

// "brave-mail.google.com__-Default" -> { browser: "brave", host: "mail.google.com" },
// or null for a window that is not a web app in the default profile. Chromium
// and Google Chrome both use "chrome".
function parseAppId(appId) {
  var match = /^(chrome|brave|msedge|vivaldi|opera)-(.+?)__.*-Default$/.exec(String(appId || ""))
  return match ? { browser: match[1], host: match[2] } : null
}

function number(digits) {
  return parseInt(String(digits).replace(/,/g, ""), 10)
}

// First match of a pattern from apps.json. A bad pattern matches nothing.
function find(pattern, text) {
  if (!pattern) return null
  try {
    return new RegExp(pattern).exec(String(text || ""))
  } catch (error) {
    return null
  }
}

// The count a window title states, or null when this title says nothing
// either way and the favicon cache has to answer.
function titleCount(rule, title) {
  if (rule) {
    var match = find(rule.title, title)
    if (!match) return null
    return match[1] ? number(match[1]) : 0
  }
  var leading = /^\(([\d,]+)\+?\)/.exec(String(title || ""))
  return leading ? number(leading[1]) : 0
}

// The count a favicon address stands for, or null if it is not one we know.
function iconCount(rule, url) {
  if (!rule) return null
  var match = find(rule.iconCount, url)
  if (match && match[1]) return number(match[1])
  return find(rule.iconClear, url) ? 0 : null
}

// Next state of one app, given the titles of its open windows and the favicon
// address in Chrome's cache. A title that states a count wins. Otherwise the
// cache is applied only when it changes, so a cache that lags behind the title
// cannot bring an old number back.
function step(previous, rule, titles, cachedUrl) {
  var url = cachedUrl || ""
  var fromTitle = null
  for (var i = 0; i < titles.length; i++) {
    var count = titleCount(rule, titles[i])
    if (count !== null) fromTitle = Math.max(fromTitle || 0, count)
  }
  if (fromTitle !== null) return { count: fromTitle, url: url }
  if (previous && previous.url === url) return previous
  var cached = iconCount(rule, url)
  if (cached !== null) return { count: cached, url: url }
  return { count: previous ? previous.count : 0, url: url }
}

if (typeof module !== "undefined") {
  module.exports = { parseAppId: parseAppId, titleCount: titleCount, iconCount: iconCount, step: step }
}
