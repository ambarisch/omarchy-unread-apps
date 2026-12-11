// Reads unread counts. Used by Service.qml and tests/. What is particular to
// one app lives in apps.json; each function takes that app's entry as `rule`,
// undefined for an app that has none.

// What a window name says about the web app in it, or null for any other
// window. Only the default profile counts. Chromium and Google Chrome both use
// "chrome".
//   "brave-mail.google.com__-Default" -> { browser: "brave", host: "mail.google.com" }
//   "chrome-<32 letters>-Default"     -> { browser: "chrome", appId: "<32 letters>" }
function parseAppId(name) {
  var text = String(name || "")
  var opened = /^(chrome|brave|msedge|vivaldi|opera)-(.+?)__.*-Default$/.exec(text)
  if (opened) return { browser: opened[1], host: opened[2] }
  var installed = /^(chrome|brave|msedge|vivaldi|opera)-([a-p]{32})-Default$/.exec(text)
  return installed ? { browser: installed[1], appId: installed[2] } : null
}

// An installed app's window can put the app's name before the page's title.
function pageTitle(title, appName) {
  var text = String(title || "")
  var prefix = appName ? appName + " - " : ""
  return prefix && text.indexOf(prefix) === 0 ? text.slice(prefix.length) : text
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
  module.exports = { parseAppId: parseAppId, pageTitle: pageTitle, titleCount: titleCount, iconCount: iconCount, step: step }
}
