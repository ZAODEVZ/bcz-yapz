#!/usr/bin/env python3
"""Build a private index of Zaal's past X Spaces from his own X data archive.

Read only and offline. It reads an extracted X data archive (the folder that
holds data/), writes index.json and index.md to a folder OUTSIDE this repo,
and never copies, uploads, posts or signs in anywhere.

Sources it reads, all inside the archive Zaal downloads himself:
  data/spaces-metadata.js   one entry per Space: id, creator, hosts, speakers,
                            created and ended times, participant counts
  data/account.js           the archive owner's account id and @username
  data/spaces_media/        the Spaces audio files the account recorded

The archive gives speakers as user ids only. To show @usernames for other
people, pass --names with a CSV of user_id,username. Without it, ids stay ids.

Speaker names and voices are other people's data: the index stays private.
This repo is public, so the output folder may not be inside it. It may not be
inside any other git repo either, unless git ignores it. An index.json or
index.md that this script did not make is never overwritten.

Usage:
  python3 scripts/spaces-archive.py --archive ~/Downloads/twitter-archive \\
      --out ~/zao-private/spaces-library [--names names.csv]
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import subprocess
import sys
from dataclasses import asdict, dataclass, field
from pathlib import Path

AUDIO_EXTS = {".mp3", ".m4a", ".aac", ".mp4", ".wav", ".ogg", ".opus"}
REPO_ROOT = Path(__file__).resolve().parent.parent
GENERATOR = "scripts/spaces-archive.py"
MD_MARKER = f"<!-- made by {GENERATOR} -->"


class ArchiveError(Exception):
    """The archive is missing a file or holds something this script cannot read."""


@dataclass
class Speaker:
    user_id: str
    username: str | None = None
    start: str | None = None
    end: str | None = None


@dataclass
class Space:
    id: str
    created_at: str | None
    ended_at: str | None
    creator_id: str | None
    host_ids: list[str] = field(default_factory=list)
    speakers: list[Speaker] = field(default_factory=list)
    total_participated: int | None = None
    audio_files: list[str] = field(default_factory=list)


def read_ytd(path: Path) -> list:
    """Parse an archive data file: 'window.YTD.<name>.part0 = [ ... ]'."""
    if not path.is_file():
        raise ArchiveError(f"missing {path}")
    text = path.read_text(encoding="utf-8-sig")
    body = text.strip()
    if body.startswith("window."):
        eq = body.find("=")
        if eq == -1:
            raise ArchiveError(f"{path.name}: 'window.' prefix with no '='")
        body = body[eq + 1 :].strip()
    try:
        data = json.loads(body.rstrip(";"))
    except json.JSONDecodeError as exc:
        raise ArchiveError(f"{path.name}: not valid JSON after the prefix ({exc})") from exc
    if not isinstance(data, list):
        raise ArchiveError(f"{path.name}: expected a list")
    return data


def unwrap(entry: object) -> dict:
    """Archive entries are often {'someKey': {...}}; return the inner dict."""
    if not isinstance(entry, dict):
        return {}
    if len(entry) == 1:
        inner = next(iter(entry.values()))
        if isinstance(inner, dict):
            return inner
    return entry


def _str(value: object) -> str | None:
    return None if value is None or value == "" else str(value)


def _int(value: object) -> int | None:
    try:
        return int(value)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return None


def parse_speaker(raw: object) -> Speaker | None:
    if isinstance(raw, (str, int)):
        return Speaker(user_id=str(raw))
    d = unwrap(raw)
    uid = _str(d.get("userId") or d.get("user_id") or d.get("id"))
    if uid is None:
        return None
    return Speaker(
        user_id=uid,
        start=_str(d.get("start") or d.get("startedAt")),
        end=_str(d.get("end") or d.get("endedAt")),
    )


def merge_space(first: Space, later: Space) -> None:
    """Fold a second row with the same Space id into the first. The first value wins."""
    for name in ("created_at", "ended_at", "creator_id", "total_participated"):
        if getattr(first, name) is None:
            setattr(first, name, getattr(later, name))
    first.host_ids += [h for h in later.host_ids if h not in first.host_ids]
    known = {sp.user_id: sp for sp in first.speakers}
    for sp in later.speakers:
        old = known.get(sp.user_id)
        if old is None:
            first.speakers.append(sp)
        else:
            old.start, old.end = old.start or sp.start, old.end or sp.end


def parse_spaces(
    entries: list, skipped: dict[str, int] | None = None, warnings: list[str] | None = None
) -> list[Space]:
    """Parse Space entries. Rows it cannot use are counted in `skipped`, never dropped silently.

    Rows that repeat a Space id are merged and reported in `warnings`.
    """
    if skipped is None:
        skipped = {}
    skipped.setdefault("spaces_without_id", 0)
    skipped.setdefault("malformed_speakers", 0)
    spaces: dict[str, Space] = {}
    repeats = 0
    for entry in entries:
        d = unwrap(entry)
        sid = _str(d.get("id"))
        if sid is None:
            skipped["spaces_without_id"] += 1
            continue
        speakers: list[Speaker] = []
        seen: set[str] = set()
        for raw in d.get("speakers") or []:
            sp = parse_speaker(raw)
            if sp is None:
                skipped["malformed_speakers"] += 1
            elif sp.user_id not in seen:
                seen.add(sp.user_id)
                speakers.append(sp)
        space = Space(
            id=sid,
            created_at=_str(d.get("createdAt")),
            ended_at=_str(d.get("endedAt")),
            creator_id=_str(d.get("creatorUserId")),
            host_ids=[str(h) for h in d.get("hostUserIds") or []],
            speakers=speakers,
            total_participated=_int(d.get("totalParticipated")),
        )
        if sid in spaces:
            merge_space(spaces[sid], space)
            repeats += 1
        else:
            spaces[sid] = space
    if repeats and warnings is not None:
        warnings.append(
            f"{repeats} metadata row(s) repeated a Space id and were merged; where rows differ, the first value was kept"
        )
    return sorted(spaces.values(), key=lambda s: (s.created_at or "", s.id))


def read_owner(archive: Path) -> tuple[str | None, str | None]:
    path = archive / "data" / "account.js"
    if not path.is_file():
        return None, None
    for entry in read_ytd(path):
        d = unwrap(entry)
        if d.get("accountId"):
            return _str(d.get("accountId")), _str(d.get("username"))
    return None, None


def read_names(path: Path | None) -> tuple[dict[str, str], int]:
    """Read user_id,username rows. Returns the map and how many rows were skipped."""
    if path is None:
        return {}, 0
    if not path.is_file():
        raise ArchiveError(f"--names {path} does not exist")
    names: dict[str, str] = {}
    skipped = 0
    with path.open(newline="", encoding="utf-8-sig") as fh:
        for row in csv.DictReader(fh):
            uid = (row.get("user_id") or "").strip()
            name = (row.get("username") or "").strip().lstrip("@")
            if uid and name:
                names[uid] = name
            else:
                skipped += 1
    return names, skipped


def attach_audio(spaces: list[Space], archive: Path) -> list[str]:
    """Match audio files to Spaces by the space id in the file name.

    Returns every other entry in spaces_media (audio that matched no Space, other file
    types, broken links, linked folders), so nothing is silently dropped.
    """
    media = archive / "data" / "spaces_media"
    if not media.is_dir():
        return []
    def unreadable(exc: OSError) -> None:
        raise ArchiveError(f"cannot read {exc.filename}: {exc.strerror}. Nothing was written.")

    found: list[Path] = []
    for root, dirs, names in os.walk(media, onerror=unreadable):
        # os.walk does not go into a linked folder, so the link itself is reported.
        found += [Path(root) / n for n in names]
        found += [Path(root) / d for d in dirs if os.path.islink(os.path.join(root, d))]
    unmatched: list[str] = []
    for f in sorted(found):
        rel = f.relative_to(archive).as_posix()
        usable = f.is_file() and f.suffix.lower() in AUDIO_EXTS
        hits = [s for s in spaces if s.id in f.name] if usable else []
        if len(hits) == 1:
            hits[0].audio_files.append(rel)
        else:
            unmatched.append(rel)
    return unmatched


def is_inside(child: Path, parent: Path) -> bool:
    # Compare the folders on disk, not their text: a Mac opens one folder under any capitals.
    real = child.resolve()
    return any(os.path.exists(p) and os.path.samefile(p, parent) for p in (real, *real.parents))


def check_git(path: Path) -> None:
    """Refuse a path that sits in any git repo, unless git ignores it."""
    real = path.resolve()
    repo = next((p for p in real.parents if os.path.lexists(p / ".git")), None)
    if repo is None:
        return
    env = {k: v for k, v in os.environ.items() if k not in ("GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE")}
    try:
        code = subprocess.run(
            ["git", "-C", str(repo), "check-ignore", "-q", "--", str(real)],
            env=env,
            capture_output=True,
        ).returncode
    except OSError as exc:
        raise ArchiveError(f"{path} is in the git repo {repo} and git could not be run ({exc})") from exc
    if code != 0:
        raise ArchiveError(
            f"{path} is in the git repo {repo} and git does not ignore it. Speaker data is private: "
            "write the library outside any repo, or to a folder git ignores."
        )


def is_link(path: Path) -> bool:
    """True if the last part of the path is a symlink, a junction, or resolves somewhere else.

    Links in the parent folders do not count: macOS reaches /var through one. check_target
    still refuses a target that resolves inside the repo.
    """
    if os.path.islink(path):
        return True
    is_junction = getattr(os.path, "isjunction", None)  # Python 3.12+
    if is_junction is not None and is_junction(path):
        return True
    if os.path.lexists(path):
        absolute = os.path.abspath(path)
        expected = os.path.join(os.path.realpath(os.path.dirname(absolute)), os.path.basename(absolute))
        return os.path.normcase(os.path.realpath(path)) != os.path.normcase(expected)
    return False


def check_target(target: Path) -> None:
    """Refuse a write that is a link or that would land inside the public repo."""
    if is_link(target):
        raise ArchiveError(f"{target} is a link or junction; refusing to write through it")
    if is_inside(target, REPO_ROOT):
        raise ArchiveError(f"{target} resolves inside this public repo; refusing to write it")
    check_git(target)


def made_here(target: Path) -> bool:
    """True if an existing index file carries this script's mark."""
    try:
        text = target.read_text(encoding="utf-8")
        if target.suffix == ".json":
            data = json.loads(text)
            return isinstance(data, dict) and data.get("generator") == GENERATOR
        return text.startswith(MD_MARKER)
    except (OSError, ValueError):
        return False


def check_existing(target: Path) -> None:
    if os.path.lexists(target) and not made_here(target):
        raise ArchiveError(f"{target} exists and this script did not make it; refusing to overwrite it")


def write_pair(out: Path, files: dict[str, str]) -> None:
    """Write every file to a temp name first, then rename, so no half pair is left behind."""
    targets = {name: out / name for name in files}
    for target in targets.values():
        check_target(target)
        check_existing(target)
    pid = os.getpid()
    temps: dict[str, Path] = {}
    backups: dict[str, Path] = {}
    placed: list[str] = []
    try:
        for name, text in files.items():
            tmp = out / f".{name}.tmp-{pid}"
            check_target(tmp)
            tmp.write_text(text, encoding="utf-8")
            temps[name] = tmp
        for name, target in targets.items():
            if os.path.lexists(target):
                bak = out / f".{name}.bak-{pid}"
                os.replace(target, bak)
                backups[name] = bak
        for name, tmp in temps.items():
            check_target(targets[name])
            os.replace(tmp, targets[name])
            placed.append(name)
    except BaseException:
        # Roll back: drop what this run placed and put the old files back.
        for name in placed:
            if os.path.lexists(targets[name]):
                targets[name].unlink()
        for name, bak in backups.items():
            os.replace(bak, targets[name])
        backups.clear()
        raise
    finally:
        for path in list(temps.values()) + list(backups.values()):
            if os.path.lexists(path):
                path.unlink()


def render_md(
    spaces: list[Space],
    owner: str | None,
    unmatched: list[str],
    skipped: dict[str, int] | None = None,
    warnings: list[str] | None = None,
) -> str:
    with_audio = sum(1 for s in spaces if s.audio_files)
    lines = [
        MD_MARKER,
        "# X Spaces library (private)",
        "",
        f"Archive owner: @{owner}" if owner else "Archive owner: unknown (no account.js)",
        f"Spaces: {len(spaces)}. With audio in the archive: {with_audio}. Without: {len(spaces) - with_audio}.",
        "",
        "| Date | Space id | Hosts | Speakers | Audio |",
        "| --- | --- | --- | --- | --- |",
    ]
    for s in spaces:
        who = ", ".join(f"@{sp.username}" if sp.username else sp.user_id for sp in s.speakers) or "-"
        hosts = ", ".join(s.host_ids) or "-"
        audio = ", ".join(s.audio_files) or "none"
        lines.append(f"| {(s.created_at or '-')[:10]} | {s.id} | {hosts} | {who} | {audio} |")
    if unmatched:
        lines += ["", "Files in spaces_media that were not used:", ""] + [f"- {u}" for u in unmatched]
    if skipped and any(skipped.values()):
        lines += ["", "Skipped while reading:", ""] + [f"- {k}: {v}" for k, v in skipped.items() if v]
    if warnings:
        lines += ["", "Warnings:", ""] + [f"- {w}" for w in warnings]
    return "\n".join(lines) + "\n"


def build(archive: Path, out: Path, names_csv: Path | None = None) -> dict:
    if is_inside(out, REPO_ROOT):
        raise ArchiveError(
            f"--out {out} is inside this repo, which is public. Speaker data is private: "
            "write the library somewhere outside the repo."
        )
    for name in ("index.json", "index.md"):  # before mkdir, so a refusal leaves nothing behind
        check_git(out / name)
    skipped: dict[str, int] = {}
    warnings: list[str] = []
    entries = read_ytd(archive / "data" / "spaces-metadata.js")
    spaces = parse_spaces(entries, skipped, warnings)
    if entries and not spaces:
        raise ArchiveError(
            f"spaces-metadata.js has {len(entries)} entries but none has a Space id; "
            "the archive format may have changed. Nothing was written."
        )
    if not (archive / "data" / "account.js").is_file():
        warnings.append("data/account.js is missing: the owner's @username is unknown")
    if not (archive / "data" / "spaces_media").is_dir():
        warnings.append("data/spaces_media is missing: no audio files were matched")
    extra = sorted(p.name for p in (archive / "data").glob("spaces-metadata?*.js"))
    if extra:
        warnings.append(f"not read, so their Spaces are missing from this index: {', '.join(extra)}")
    owner_id, owner_name = read_owner(archive)
    names, skipped["names_rows"] = read_names(names_csv)
    if owner_id and owner_name:
        names.setdefault(owner_id, owner_name)
    for s in spaces:
        for sp in s.speakers:
            sp.username = names.get(sp.user_id)
    unmatched = attach_audio(spaces, archive)
    index = {
        "generator": GENERATOR,
        "owner": {"account_id": owner_id, "username": owner_name},
        "counts": {
            "spaces": len(spaces),
            "with_audio": sum(1 for s in spaces if s.audio_files),
            "unmatched_audio": len(unmatched),
        },
        "spaces": [asdict(s) for s in spaces],
        "unmatched_audio": unmatched,
        "skipped": skipped,
        "warnings": warnings,
    }
    out.mkdir(parents=True, exist_ok=True)
    if is_inside(out, REPO_ROOT):  # re-check after mkdir, in case a link appeared on the way
        raise ArchiveError(f"--out {out} resolves inside this public repo")
    write_pair(
        out,
        {
            "index.json": json.dumps(index, indent=2) + "\n",
            "index.md": render_md(spaces, owner_name, unmatched, skipped, warnings),
        },
    )
    return index


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--archive", required=True, type=Path, help="extracted X data archive folder (holds data/)")
    ap.add_argument("--out", required=True, type=Path, help="private output folder, outside this repo")
    ap.add_argument("--names", type=Path, default=None, help="optional CSV of user_id,username")
    args = ap.parse_args(argv)
    try:
        index = build(args.archive.expanduser(), args.out.expanduser(), args.names)
    except ArchiveError as exc:
        print(f"spaces-archive: {exc}", file=sys.stderr)
        return 1
    c = index["counts"]
    for w in index["warnings"]:
        print(f"spaces-archive: warning: {w}", file=sys.stderr)
    for k, v in index["skipped"].items():
        if v:
            print(f"spaces-archive: skipped {v} ({k})", file=sys.stderr)
    print(f"spaces {c['spaces']}, with audio {c['with_audio']}, unused media files {c['unmatched_audio']}")
    print(f"wrote {args.out / 'index.json'} and index.md")
    return 0


if __name__ == "__main__":
    sys.exit(main())
