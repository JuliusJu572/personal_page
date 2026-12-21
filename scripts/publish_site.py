"""Install a checked dist tree without replacing the shared downloads directory."""
import argparse
import filecmp
import json
import os
from pathlib import Path
import shutil
import tempfile


def check(condition, message):
    if not condition:
        raise ValueError(message)


def copy_atomic(src, dst):
    dst.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.NamedTemporaryFile(dir=str(dst.parent), delete=False) as tmp:
        name = tmp.name
        try:
            with src.open("rb") as incoming:
                shutil.copyfileobj(incoming, tmp)
            tmp.flush()
            os.fchmod(tmp.fileno(), 0o644)
            os.replace(name, str(dst))
        finally:
            if os.path.exists(name):
                os.unlink(name)


def collect(directory, target):
    check(directory.is_dir() and target.is_dir(), "Missing site directory")
    files = []
    for src in directory.rglob("*"):
        relative = src.relative_to(directory)
        check(not src.is_symlink(), "Symlink in site bundle")
        check(relative.parts[0] not in ("releases", "api", "auth", "admin")
              and not any(part.startswith(".") for part in relative.parts), "Reserved path in site bundle")
        dst = target / relative
        check(not dst.is_symlink() and target.resolve() in dst.resolve().parents, "Unexpected deployment path")
        if src.is_file():
            check(not dst.exists() or dst.is_file(), "Path occupied by directory")
            files.append(relative)
    # Install the versioned assets first, then the prerendered pages, then the main entry.
    return sorted(files, key=lambda name: (str(name) == "index.html", name.suffix == ".html", str(name)))


def restore(root, backup, bundle):
    for name in collect(backup, root):
        copy_atomic(backup / name, root / name)
    # Only withdraw pages introduced by this build that still have the deployed contents.
    # Keep hashed assets available to tabs opened while the new release was live.
    fresh = set(json.loads((backup.parent / "new-pages.json").read_text()))
    for name in collect(bundle, root):
        if str(name) not in fresh or name.suffix != ".html":
            continue
        dst = root / name
        if dst.is_file() and filecmp.cmp(bundle / name, dst, shallow=False):
            dst.unlink()


def install(root, bundle, backup):
    files = collect(bundle, root)
    for entry in ("index.html", "download/index.html", "pricing/index.html", "guide/index.html"):
        check(Path(entry) in files and (bundle / entry).stat().st_size, "Missing " + entry)
    backup.mkdir()
    added = [str(name) for name in files if name.suffix == ".html" and not (root / name).exists()]
    (backup.parent / "new-pages.json").write_text(json.dumps(added))
    try:
        for name in files:
            dst = root / name
            if dst.exists():
                copy_atomic(dst, backup / name)
            copy_atomic(bundle / name, dst)
    except Exception:
        restore(root, backup, bundle)
        raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=("install", "restore"))
    parser.add_argument("root", type=Path)
    args = parser.parse_args()
    if args.action == "install":
        install(args.root, Path("dist"), Path("backup"))
    else:
        restore(args.root, Path("backup"), Path("dist"))
    print(args.action + " verified")
