import importlib.machinery
import importlib.util
import os
import sqlite3
import struct
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True
SCRIPT = os.path.join(os.path.dirname(__file__), "..", "bin", "favicon-watch")
loader = importlib.machinery.SourceFileLoader("favicon_watch", SCRIPT)
watch = importlib.util.module_from_spec(importlib.util.spec_from_loader(loader.name, loader))
loader.exec_module(watch)


def make_cache(path, icon_url):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    db = sqlite3.connect(path)
    db.executescript(
        f"""
        create table icon_mapping(id integer primary key, page_url text, icon_id integer);
        create table favicons(id integer primary key, url text, icon_type integer);
        create table favicon_bitmaps(id integer primary key, icon_id integer, image_data blob, width integer);
        insert into favicons values (1, '{icon_url}', 1);
        insert into icon_mapping values (1, 'https://web.whatsapp.com/', 1);
        insert into favicon_bitmaps values (1, 1, x'00', 16);
        insert into favicon_bitmaps values (2, 1, x'0102', 32);
        """
    )
    db.commit()
    db.close()


PAGES = {"web.whatsapp.com": "https://web.whatsapp.com/"}


class ReadTest(unittest.TestCase):
    def test_reads_main_page_icon(self):
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "Favicons")
            make_cache(path, "f02")
            self.assertEqual(
                watch.read(path, PAGES),
                {"web.whatsapp.com": {"url": "f02", "icon": "data:image/png;base64,AQI="}},
            )

    def test_each_browser_gets_its_own_icons(self):
        with tempfile.TemporaryDirectory() as config:
            make_cache(os.path.join(config, "BraveSoftware/Brave-Browser/Default/Favicons"), "brave")
            make_cache(os.path.join(config, "google-chrome/Default/Favicons"), "chrome")
            found = watch.snapshot(config, PAGES, {})
            self.assertEqual(found["brave"]["web.whatsapp.com"]["url"], "brave")
            self.assertEqual(found["chrome"]["web.whatsapp.com"]["url"], "chrome")
            self.assertEqual(set(found), {"brave", "chrome"})

    def test_newest_cache_wins_between_chrome_and_chromium(self):
        with tempfile.TemporaryDirectory() as config:
            stale = os.path.join(config, "google-chrome/Default/Favicons")
            fresh = os.path.join(config, "chromium/Default/Favicons")
            make_cache(stale, "stale")
            make_cache(fresh, "fresh")
            os.utime(stale, (1000, 1000))
            found = watch.snapshot(config, PAGES, {})
            self.assertEqual(found["chrome"]["web.whatsapp.com"]["url"], "fresh")

    def test_no_browser_is_not_an_error(self):
        with tempfile.TemporaryDirectory() as config:
            self.assertEqual(watch.snapshot(config, PAGES, {}), {})

    def test_pages_come_from_apps_json(self):
        self.assertEqual(
            watch.load_pages(),
            {
                "mail.google.com": "https://mail.google.com/mail/u/0/",
                "web.whatsapp.com": "https://web.whatsapp.com/",
            },
        )


GMAIL_ID = "fmgjjmmmlfnkbppncabfkddbjimcfncm"


def record(command, payload):
    return struct.pack("<HB", len(payload) + 1, command) + payload


def session(window, tab, app_name, addresses):
    """A session file with one window holding one tab with this history."""
    name = app_name.encode()
    data = b"SNSS" + struct.pack("<i", 3)
    data += record(15, struct.pack("<Iii", 0, window, len(name)) + name)
    data += record(0, struct.pack("<ii", window, tab))
    for index, address in enumerate(addresses):
        url = address.encode()
        data += record(6, struct.pack("<Iiii", 0, tab, index, len(url)) + url)
    return data


class AppsTest(unittest.TestCase):
    def write(self, folder, data, name="Apps_1"):
        path = os.path.join(folder, name)
        os.makedirs(folder, exist_ok=True)
        with open(path, "wb") as file:
            file.write(data)
        return path

    def test_maps_app_id_to_the_host_it_opened_at(self):
        with tempfile.TemporaryDirectory() as folder:
            data = session(1, 2, "_crx_" + GMAIL_ID, ["https://mail.google.com/mail/", "https://example.com/"])
            self.assertEqual(watch.read_apps(self.write(folder, data)), {GMAIL_ID: "mail.google.com"})

    def test_cut_off_file_keeps_what_was_whole(self):
        with tempfile.TemporaryDirectory() as folder:
            data = session(1, 2, "_crx_" + GMAIL_ID, ["https://mail.google.com/"])
            path = self.write(folder, data + struct.pack("<HB", 500, 6))
            self.assertEqual(watch.read_apps(path), {GMAIL_ID: "mail.google.com"})

    def test_remembers_apps_after_their_session_file_is_gone(self):
        with tempfile.TemporaryDirectory() as config:
            sessions = os.path.join(config, "google-chrome/Default/Sessions")
            path = self.write(sessions, session(1, 2, "_crx_" + GMAIL_ID, ["https://mail.google.com/"]))
            apps, seen = {}, {}
            watch.update_apps(config, apps, seen)
            os.remove(path)
            self.write(sessions, b"not a session", "Apps_2")
            watch.update_apps(config, apps, seen)
            self.assertEqual(apps, {"chrome": {GMAIL_ID: "mail.google.com"}})


if __name__ == "__main__":
    unittest.main()
