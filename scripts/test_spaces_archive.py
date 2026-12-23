"""Tests for scripts/spaces-archive.py. Run: npm run test:py

All data here is made up. No real Space, user id or username appears.
"""

import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import unittest
import uuid
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("spaces_archive", HERE / "spaces-archive.py")
spaces_archive = importlib.util.module_from_spec(_spec)
sys.modules["spaces_archive"] = spaces_archive  # dataclasses look the module up by name
_spec.loader.exec_module(spaces_archive)

SPACES = [
    {
        "spaceMetadata": {
            "id": "1SpaceB",
            "creatorUserId": "100",
            "hostUserIds": ["100", "200"],
            "createdAt": "2026-02-02T18:00:00.000Z",
            "endedAt": "2026-02-02T19:00:00.000Z",
            "totalParticipated": "42",
            "speakers": [
                {"userId": "100", "start": "2026-02-02T18:00:00.000Z", "end": "2026-02-02T19:00:00.000Z"},
                {"userId": "300"},
                {"userId": "300"},
            ],
        }
    },
    {
        "spaceMetadata": {
            "id": "1SpaceA",
            "creatorUserId": "100",
            "hostUserIds": ["100"],
            "createdAt": "2026-01-01T18:00:00.000Z",
            "speakers": ["100"],
        }
    },
]
ACCOUNT = [{"account": {"accountId": "100", "username": "test_host"}}]


def make_archive(root: Path, audio: list[str]) -> Path:
    data = root / "archive" / "data"
    data.mkdir(parents=True)
    (data / "spaces-metadata.js").write_text(
        "window.YTD.spaces_metadata.part0 = " + json.dumps(SPACES), encoding="utf-8"
    )
    (data / "account.js").write_text("window.YTD.account.part0 = " + json.dumps(ACCOUNT), encoding="utf-8")
    media = data / "spaces_media"
    media.mkdir()
    for name in audio:
        (media / name).write_bytes(b"x")
    return root / "archive"


class ReadYtdTest(unittest.TestCase):
    def test_strips_window_prefix(self):
        with tempfile.TemporaryDirectory() as t:
            archive = make_archive(Path(t), [])
            data = spaces_archive.read_ytd(archive / "data" / "spaces-metadata.js")
            self.assertEqual(len(data), 2)

    def test_missing_file_is_an_error(self):
        with tempfile.TemporaryDirectory() as t:
            with self.assertRaises(spaces_archive.ArchiveError):
                spaces_archive.read_ytd(Path(t) / "nope.js")


class BuildTest(unittest.TestCase):
    def run_build(self, audio, names=None):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        root = Path(t.name)
        archive = make_archive(root, audio)
        names_csv = None
        if names is not None:
            names_csv = root / "names.csv"
            names_csv.write_text("user_id,username\n" + "".join(f"{k},{v}\n" for k, v in names.items()))
        out = root / "library"
        index = spaces_archive.build(archive, out, names_csv)
        return index, out

    def test_spaces_sorted_oldest_first_with_counts(self):
        index, out = self.run_build(["1SpaceB.m4a"])
        self.assertEqual([s["id"] for s in index["spaces"]], ["1SpaceA", "1SpaceB"])
        self.assertEqual(index["counts"], {"spaces": 2, "with_audio": 1, "unmatched_audio": 0})
        self.assertTrue((out / "index.json").is_file())
        self.assertIn("Spaces: 2. With audio in the archive: 1. Without: 1.", (out / "index.md").read_text())

    def test_speakers_deduplicated_and_owner_named(self):
        index, _ = self.run_build([])
        b = index["spaces"][1]
        self.assertEqual([sp["user_id"] for sp in b["speakers"]], ["100", "300"])
        self.assertEqual(b["speakers"][0]["username"], "test_host")
        self.assertIsNone(b["speakers"][1]["username"])
        self.assertEqual(b["total_participated"], 42)
        self.assertEqual(index["spaces"][0]["speakers"][0]["user_id"], "100")

    def test_every_unused_media_file_is_listed(self):
        unused = ["1SpaceA.flac", "1SpaceA.ts", "1SpaceA.webm", "noending"]
        index, out = self.run_build(unused)
        self.assertEqual(index["unmatched_audio"], [f"data/spaces_media/{n}" for n in unused])
        text = (out / "index.md").read_text()
        for name in unused:
            self.assertIn(name, text)

    def test_linked_subfolder_and_broken_link_are_listed(self):
        with tempfile.TemporaryDirectory() as t:
            root = Path(t)
            archive = make_archive(root, [])
            media = archive / "data" / "spaces_media"
            (root / "outside").mkdir()
            try:  # real symlinks only: os.walk treats a Windows junction as a plain folder
                os.symlink(root / "outside", media / "linked", target_is_directory=True)
                os.symlink(root / "gone", media / "broken")
            except OSError:
                self.skipTest("this account may not make symlinks")
            index = spaces_archive.build(archive, root / "library")
            self.assertEqual(
                index["unmatched_audio"], ["data/spaces_media/broken", "data/spaces_media/linked"]
            )

    def test_repeated_space_id_is_merged_and_warned(self):
        SPACES.append(
            {
                "spaceMetadata": {
                    "id": "1SpaceB",
                    "createdAt": "2030-01-01T00:00:00.000Z",
                    "hostUserIds": ["200", "500"],
                    "speakers": [{"userId": "300", "start": "s"}, {"userId": "400"}],
                }
            }
        )
        self.addCleanup(SPACES.pop)
        index, _ = self.run_build([])
        self.assertEqual(index["counts"]["spaces"], 2)
        b = index["spaces"][1]
        self.assertEqual([sp["user_id"] for sp in b["speakers"]], ["100", "300", "400"])
        self.assertEqual(b["speakers"][1]["start"], "s")
        self.assertEqual(b["host_ids"], ["100", "200", "500"])
        self.assertEqual(b["created_at"], "2026-02-02T18:00:00.000Z")
        self.assertEqual(len(index["warnings"]), 1)
        self.assertIn("repeated a Space id", index["warnings"][0])

    def test_names_csv_fills_other_speakers(self):
        index, _ = self.run_build([], names={"300": "@guest_one"})
        self.assertEqual(index["spaces"][1]["speakers"][1]["username"], "guest_one")

    def test_unmatched_audio_is_reported_not_dropped(self):
        index, out = self.run_build(["1SpaceA.mp3", "mystery.mp3", "notes.txt"])
        self.assertEqual(index["spaces"][0]["audio_files"], ["data/spaces_media/1SpaceA.mp3"])
        self.assertEqual(
            index["unmatched_audio"], ["data/spaces_media/mystery.mp3", "data/spaces_media/notes.txt"]
        )
        self.assertIn("mystery.mp3", (out / "index.md").read_text())

    def test_refuses_output_inside_the_public_repo(self):
        with tempfile.TemporaryDirectory() as t:
            archive = make_archive(Path(t), [])
            inside = spaces_archive.REPO_ROOT / "content" / f"spaces-library-test-{uuid.uuid4().hex}"
            with self.assertRaises(spaces_archive.ArchiveError):
                spaces_archive.build(archive, inside)
            self.assertFalse(inside.exists())

    def test_main_returns_1_on_missing_archive(self):
        with tempfile.TemporaryDirectory() as t:
            code = spaces_archive.main(["--archive", str(Path(t) / "none"), "--out", str(Path(t) / "lib")])
            self.assertEqual(code, 1)


def make_link(target: Path, link: Path) -> None:
    """A symlink on macOS and Linux, a junction on Windows (no admin right needed)."""
    if os.name == "nt":
        import _winapi

        _winapi.CreateJunction(str(target), str(link))
    else:
        os.symlink(target, link)


class SafetyTest(unittest.TestCase):
    def test_refuses_index_file_that_is_a_link(self):
        with tempfile.TemporaryDirectory() as t:
            root = Path(t)
            archive = make_archive(root, [])
            out = root / "library"
            out.mkdir()
            elsewhere = root / "elsewhere"
            elsewhere.mkdir()
            make_link(elsewhere, out / "index.json")
            with self.assertRaises(spaces_archive.ArchiveError):
                spaces_archive.build(archive, out)
            self.assertEqual(list(elsewhere.iterdir()), [])
            self.assertFalse((out / "index.md").exists())

    def test_link_check_alone_refuses_a_link_that_points_outside_any_repo(self):
        # Nothing else in check_target can refuse this one: it is outside the repo and git.
        with tempfile.TemporaryDirectory() as t:
            root = Path(t)
            (root / "elsewhere").mkdir()
            make_link(root / "elsewhere", root / "index.json")
            with self.assertRaisesRegex(spaces_archive.ArchiveError, "link or junction"):
                spaces_archive.check_target(root / "index.json")

    def test_a_linked_parent_folder_does_not_make_a_plain_file_a_link(self):
        # macOS reaches its temp folder through the /var -> /private/var link.
        with tempfile.TemporaryDirectory() as t:
            root = Path(t)
            archive = make_archive(root, [])
            (root / "real").mkdir()
            make_link(root / "real", root / "alias")
            out = root / "alias" / "library"
            spaces_archive.build(archive, out)
            spaces_archive.build(archive, out)  # second run: both index files already exist
            self.assertFalse(spaces_archive.is_link(out / "index.json"))
            self.assertEqual(sorted(p.name for p in out.iterdir()), ["index.json", "index.md"])

    def test_refuses_target_file_that_resolves_inside_the_repo(self):
        target = spaces_archive.REPO_ROOT / "content" / "index.json"
        with self.assertRaises(spaces_archive.ArchiveError):
            spaces_archive.check_target(target)

    def test_no_half_pair_when_the_second_rename_fails(self):
        with tempfile.TemporaryDirectory() as t:
            root = Path(t)
            archive = make_archive(root, [])
            out = root / "library"
            spaces_archive.build(archive, out)
            old_json = (out / "index.json").read_text()
            old_md = (out / "index.md").read_text()
            real_replace = os.replace

            def flaky(src, dst):
                if str(src).endswith(f".index.md.tmp-{os.getpid()}"):
                    raise OSError("disk full")
                return real_replace(src, dst)

            SPACES.append({"spaceMetadata": {"id": "1SpaceC", "createdAt": "2026-03-03T00:00:00.000Z"}})
            self.addCleanup(SPACES.pop)
            archive2 = make_archive(root / "second", [])
            with mock.patch.object(spaces_archive.os, "replace", flaky):
                with self.assertRaises(OSError):
                    spaces_archive.build(archive2, out)
            self.assertEqual((out / "index.json").read_text(), old_json)
            self.assertEqual((out / "index.md").read_text(), old_md)
            self.assertEqual(sorted(p.name for p in out.iterdir()), ["index.json", "index.md"])


class SkippedAndWarningsTest(unittest.TestCase):
    def test_skipped_rows_are_counted(self):
        with tempfile.TemporaryDirectory() as t:
            root = Path(t)
            SPACES.append({"spaceMetadata": {"createdAt": "2026-03-03T00:00:00.000Z"}})
            SPACES.append({"spaceMetadata": {"id": "1SpaceD", "speakers": [{"start": "x"}]}})
            self.addCleanup(SPACES.pop)
            self.addCleanup(SPACES.pop)
            archive = make_archive(root, [])
            names_csv = root / "names.csv"
            names_csv.write_text("user_id,username\n300,guest_one\n400\n")
            index = spaces_archive.build(archive, root / "library", names_csv)
            self.assertEqual(
                index["skipped"], {"spaces_without_id": 1, "malformed_speakers": 1, "names_rows": 1}
            )
            self.assertIn("spaces_without_id: 1", (root / "library" / "index.md").read_text())

    def test_warns_when_account_and_media_are_missing(self):
        with tempfile.TemporaryDirectory() as t:
            root = Path(t)
            archive = make_archive(root, [])
            (archive / "data" / "account.js").unlink()
            (archive / "data" / "spaces_media").rmdir()
            index = spaces_archive.build(archive, root / "library")
            self.assertEqual(len(index["warnings"]), 2)
            self.assertIn("account.js", index["warnings"][0])
            self.assertIn("spaces_media", index["warnings"][1])

    def test_all_entries_skipped_is_an_error_not_an_empty_index(self):
        with tempfile.TemporaryDirectory() as t:
            root = Path(t)
            data = root / "archive" / "data"
            data.mkdir(parents=True)
            renamed = [{"spaceMetadata": {"spaceId": "1SpaceA"}}, {"spaceMetadata": {"spaceId": "1SpaceB"}}]
            (data / "spaces-metadata.js").write_text(
                "window.YTD.spaces_metadata.part0 = " + json.dumps(renamed), encoding="utf-8"
            )
            out = root / "library"
            with self.assertRaises(spaces_archive.ArchiveError):
                spaces_archive.build(root / "archive", out)
            self.assertFalse((out / "index.json").exists())

    def test_missing_names_file_is_a_clear_error(self):
        with tempfile.TemporaryDirectory() as t:
            root = Path(t)
            archive = make_archive(root, [])
            with self.assertRaises(spaces_archive.ArchiveError):
                spaces_archive.build(archive, root / "library", root / "no-such-names.csv")
            code = spaces_archive.main(
                ["--archive", str(archive), "--out", str(root / "lib2"), "--names", str(root / "nope.csv")]
            )
            self.assertEqual(code, 1)


class OutputFolderTest(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.root = Path(t.name)
        self.archive = make_archive(self.root, [])

    def git_repo(self, ignore: str = "") -> Path:
        repo = self.root / "clone"
        repo.mkdir()
        subprocess.run(["git", "init", "-q", str(repo)], check=True)
        (repo / ".gitignore").write_text(ignore, encoding="utf-8")
        return repo

    def test_inside_check_compares_folders_not_text(self):
        # On a Mac, resolve() keeps the capitals as typed, so two texts can name one folder.
        # Stand in for that with a link and a resolve() that leaves the text alone.
        (self.root / "repo").mkdir()
        make_link(self.root / "repo", self.root / "alias")
        with mock.patch.object(Path, "resolve", lambda self, strict=False: self):
            self.assertTrue(
                spaces_archive.is_inside(self.root / "alias" / "content", self.root / "repo")
            )

    def test_refuses_the_public_repo_typed_in_other_capitals(self):
        repo = spaces_archive.REPO_ROOT
        other = repo.parent / repo.name.swapcase()
        if not (other.exists() and os.path.samefile(other, repo)):
            self.skipTest("this file system tells capitals apart")
        with self.assertRaises(spaces_archive.ArchiveError):
            spaces_archive.build(self.archive, other / "content" / f"caps-test-{uuid.uuid4().hex}")

    def test_refuses_a_folder_in_another_git_repo(self):
        out = self.git_repo() / "library"
        with self.assertRaises(spaces_archive.ArchiveError):
            spaces_archive.build(self.archive, out)
        self.assertFalse(out.exists())

    def test_allows_a_folder_that_git_ignores(self):
        out = self.git_repo("private/\n") / "private" / "library"
        spaces_archive.build(self.archive, out)
        spaces_archive.build(self.archive, out)
        self.assertTrue((out / "index.json").is_file())

    def test_does_not_overwrite_a_file_it_did_not_make(self):
        for name, text in (("index.json", '{"mine": true}'), ("index.md", "# My notes\n")):
            with self.subTest(name=name):
                out = self.root / f"notes-{name}"
                out.mkdir()
                (out / name).write_text(text, encoding="utf-8")
                with self.assertRaises(spaces_archive.ArchiveError):
                    spaces_archive.build(self.archive, out)
                self.assertEqual((out / name).read_text(encoding="utf-8"), text)
                self.assertEqual([p.name for p in out.iterdir()], [name])

    def test_warns_about_a_second_metadata_file(self):
        (self.archive / "data" / "spaces-metadata-part1.js").write_text("x", encoding="utf-8")
        index = spaces_archive.build(self.archive, self.root / "library")
        self.assertEqual(len(index["warnings"]), 1)
        self.assertIn("spaces-metadata-part1.js", index["warnings"][0])

    def test_unreadable_media_folder_is_an_error(self):
        real_scandir = os.scandir

        def denied(path="."):
            if str(path).endswith("spaces_media"):
                raise PermissionError(13, "Permission denied", str(path))
            return real_scandir(path)

        out = self.root / "library"
        with mock.patch("os.scandir", denied):
            with self.assertRaises(spaces_archive.ArchiveError):
                spaces_archive.build(self.archive, out)
        self.assertFalse((out / "index.json").exists())


if __name__ == "__main__":
    unittest.main()
