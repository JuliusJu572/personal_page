import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import publish_site as site


class SiteTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root, self.bundle, self.backup = (Path(temp.name) / name for name in ("root", "dist", "backup"))
        for name in ("index.html", "download/index.html", "pricing/index.html", "guide/index.html", "assets/main.js"):
            for directory, data in ((self.root, "prior"), (self.bundle, "new")):
                (directory / name).parent.mkdir(parents=True, exist_ok=True)
                (directory / name).write_text(data)
        self.protected = self.root / "releases/latest.txt"
        self.protected.parent.mkdir()
        self.protected.write_text("untouched")

    def test_assets_before_html_and_rollback(self):
        files = site.collect(self.bundle, self.root)
        self.assertEqual([files[0], files[-1]], [Path("assets/main.js"), Path("index.html")])
        site.install(self.root, self.bundle, self.backup)
        self.assertEqual((self.root / "index.html").read_text(), "new")
        site.restore(self.root, self.backup, self.bundle)
        self.assertTrue(all((self.root / filename).read_text() == "prior" for filename in files))
        self.assertEqual(self.protected.read_text(), "untouched")

    def test_new_pages_are_withdrawn_only_when_still_owned_by_this_release(self):
        (self.root / "guide/index.html").unlink()
        (self.root / "download/index.html").unlink()
        site.install(self.root, self.bundle, self.backup)
        (self.root / "download/index.html").write_text("different revision")
        site.restore(self.root, self.backup, self.bundle)
        self.assertFalse((self.root / "guide/index.html").exists())
        self.assertEqual((self.root / "download/index.html").read_text(), "different revision")

    def test_failed_write_rolls_back_prior_entries(self):
        copy = site.copy_atomic

        def fail(src, dst):
            if src == self.bundle / "guide/index.html":
                raise OSError("interrupted")
            copy(src, dst)

        with patch.object(site, "copy_atomic", side_effect=fail), self.assertRaises(OSError):
            site.install(self.root, self.bundle, self.backup)
        self.assertEqual((self.root / "assets/main.js").read_text(), "prior")
        self.assertEqual((self.root / "download/index.html").read_text(), "prior")

    def test_cannot_replace_release_or_publish_a_partial_site(self):
        (self.bundle / "releases").mkdir()
        with self.assertRaises(ValueError):
            site.install(self.root, self.bundle, self.backup)
        (self.bundle / "releases").rmdir()
        (self.bundle / "guide/index.html").unlink()
        with self.assertRaises(ValueError):
            site.install(self.root, self.bundle, self.backup)
        self.assertEqual((self.root / "index.html").read_text(), "prior")


if __name__ == "__main__":
    unittest.main()
