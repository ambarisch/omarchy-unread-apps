# Unread Apps

An Omarchy bar widget that shows an icon for each web app with something unread.
Click the icon to focus the app. When nothing is unread, it takes no space.

![Gmail and WhatsApp icons with unread counts in the bar](preview.png)

## Supported apps

- **Gmail** and **WhatsApp**, shown with their own favicon, number included.
- **Any web app whose window title starts with a count**, like `(3) Discord`,
  shown with its app icon. Hover for the count.

Apps must run in their own window, either as Omarchy web apps or installed from
the browser (⋮ → Cast, save and share → Install page as app), in
Chrome, Chromium, Brave, Edge, Vivaldi or Opera. Only Chrome has been tested so
far; reports about the others are welcome. No browser extension is needed.

## Install

```bash
omarchy plugin add https://github.com/ambarisch/omarchy-unread-apps.git --enable
```

Remove with `omarchy plugin remove ambarisch.unread-apps`.

Needs `/usr/bin/python3`, which Omarchy includes.

## Where counts come from

| App | Source |
|---|---|
| Gmail, inbox view | window title, `Inbox (N)` |
| Gmail, any other view | the browser's favicon cache |
| WhatsApp | the browser's favicon cache |
| Other web apps | window title starting with `(N)` |

## Privacy

The plugin makes no network requests. It reads the titles of web app windows,
and reads (never writes) two things in your browser's profile:

- the `Favicons` database, looking up only the pages listed in `apps.json`
- the `Sessions/Apps_*` files, to learn which site each installed app is

## Limits

- Only open web apps get an icon.
- A newly installed app can take a few seconds to be recognised.
- Counts read from the favicon cache can lag by 10 to 20 seconds.
- A browser update that changes the layout of the cache or session files would
  break what is read from them.
- WhatsApp does not count reactions in its icon, so they don't show here.
- Gmail's title is only understood in English. In other languages its count
  comes from the cache, with the lag above.
- Default browser profile only, and Gmail's first account.

## Adding an app

Apps whose title starts with `(N)` need no setup. Others need an entry in
`apps.json`, keyed by host name:

| Key | Meaning |
|---|---|
| `page` | page whose favicon to look up in the cache |
| `title` | pattern for a window title that states the count; the first group is the number, none means zero |
| `iconCount` | pattern for a favicon address; the first group is the number |
| `iconClear` | pattern for the favicon address that means nothing is unread |

All keys are optional, and patterns are JavaScript regular expressions
(backslashes doubled in JSON). Updating the plugin replaces this file, so please
send rules that work as a pull request.

## Development

`bin/dev-install` links your checkout into Omarchy. Tests (Node is needed only
for these):

```bash
node --test tests/*.test.js
/usr/bin/python3 -m unittest discover -s tests
```

## License

MIT
