import QtQuick
import Quickshell
import Quickshell.Io
import Quickshell.Wayland
import "parse.js" as Parse

// Works out which web apps have something unread. There is one of these
// however many monitors there are; each bar widget only draws `items`.
Item {
  id: root

  property var shell: null
  property var manifest: null

  // [{ key, name, count, icon }]
  property var items: []
  // Favicons from the browsers' caches: { browser: { host: { url, icon } } }.
  property var cache: ({})
  // Last state of each open app, for Parse.step.
  property var states: ({})
  // Per-app rules from apps.json, by host.
  property var rules: ({})

  // Open web app windows. Reading the titles here keeps this current.
  readonly property var apps: {
    var out = {}
    var windows = ToplevelManager.toplevels.values
    for (var i = 0; i < windows.length; i++) {
      var id = Parse.parseAppId(windows[i].appId)
      if (!id) continue
      var key = id.browser + " " + id.host
      if (!out[key]) out[key] = { browser: id.browser, host: id.host, windows: [], titles: [] }
      out[key].windows.push(windows[i])
      out[key].titles.push(windows[i].title)
    }
    return out
  }

  onAppsChanged: Qt.callLater(refresh)
  onCacheChanged: Qt.callLater(refresh)
  onRulesChanged: Qt.callLater(refresh)

  function localPath(name) {
    return decodeURIComponent(String(Qt.resolvedUrl(name)).replace(/^file:\/\//, ""))
  }

  function entryFor(host) {
    var marker = "-" + host + "__"
    var entries = DesktopEntries.applications.values
    for (var i = 0; i < entries.length; i++) {
      if (String(entries[i].startupClass || "").indexOf(marker) > 0) return entries[i]
    }
    return null
  }

  function appIcon(entry) {
    var icon = entry ? String(entry.icon || "") : ""
    if (icon.indexOf("/") === 0) return "file://" + icon
    return Quickshell.iconPath(icon || "web-browser", "application-x-executable")
  }

  function refresh() {
    var nextStates = {}
    var next = []
    var keys = Object.keys(root.apps).sort()
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i]
      var app = root.apps[key]
      var rule = root.rules[app.host]
      var cached = (root.cache[app.browser] || {})[app.host]
      var state = Parse.step(root.states[key], rule, app.titles, cached ? cached.url : "")
      nextStates[key] = state
      if (state.count <= 0) continue
      var entry = root.entryFor(app.host)
      // The app's own favicon, as it is. Where there is none with a count in
      // it (other apps, or the cache not caught up yet): the app icon.
      var favicon = cached && Parse.iconCount(rule, cached.url) > 0 ? cached.icon : ""
      next.push({
        key: key,
        name: entry ? entry.name : app.host,
        count: state.count,
        icon: favicon || root.appIcon(entry)
      })
    }
    root.states = nextStates
    root.items = next
  }

  function focusApp(key) {
    var app = root.apps[key]
    if (app && app.windows.length > 0) app.windows[0].activate()
  }

  FileView {
    path: root.localPath("apps.json")
    onLoaded: {
      try { root.rules = JSON.parse(text()) } catch (error) { console.warn("unread-apps: apps.json:", error) }
    }
  }

  Process {
    id: watcher
    running: true
    command: ["/usr/bin/python3", root.localPath("bin/favicon-watch")]
    stdout: SplitParser {
      onRead: function(line) {
        try { root.cache = JSON.parse(line) } catch (error) { console.warn("unread-apps:", error) }
      }
    }
    stderr: SplitParser {
      onRead: function(line) { console.warn(line) }
    }
    onExited: restart.start()
  }

  Timer {
    id: restart
    interval: 10000
    onTriggered: watcher.running = true
  }
}
