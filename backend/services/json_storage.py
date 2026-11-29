import json
import os
import shutil
import tempfile
import threading
from datetime import datetime, timezone
from pathlib import Path
from flask import current_app


def get_storage():
    """Retrieve the active JsonStorageService registered on the Flask app."""
    return current_app.extensions["storage"]


class JsonStorageService:
    """
    Thread-safe local JSON file database with automatic initialization,
    corrupted-file recovery, and atomic writes.
    """

    COLLECTIONS = ("users.json", "expenses.json", "budgets.json")

    def __init__(self, data_dir: Path):
        self.data_dir = Path(data_dir)
        self._locks = {}
        self._locks_guard = threading.Lock()
        self.initialize_storage()

    def _get_lock(self, filename: str) -> threading.Lock:
        with self._locks_guard:
            if filename not in self._locks:
                self._locks[filename] = threading.Lock()
            return self._locks[filename]

    def _file_path(self, filename: str) -> Path:
        return self.data_dir / filename

    def initialize_storage(self):
        """Ensure data directory and default JSON collection files exist."""
        self.data_dir.mkdir(parents=True, exist_ok=True)
        for filename in self.COLLECTIONS:
            path = self._file_path(filename)
            lock = self._get_lock(filename)
            with lock:
                if not path.exists():
                    self._atomic_write(path, [])
                else:
                    # Validate existing file without destroying valid records
                    self._safe_load_locked(path)

    def _atomic_write(self, path: Path, payload):
        """Write JSON via temporary file + os.replace to avoid partial writes."""
        path.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp_path = tempfile.mkstemp(
            dir=str(path.parent), prefix=f".{path.name}.", suffix=".tmp"
        )
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as tmp_file:
                json.dump(payload, tmp_file, indent=2, ensure_ascii=False)
                tmp_file.flush()
                os.fsync(tmp_file.fileno())
            os.replace(tmp_path, path)
        except Exception:
            if os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass
            raise

    def _safe_load_locked(self, path: Path):
        if not path.exists():
            self._atomic_write(path, [])
            return []

        raw = path.read_text(encoding="utf-8").strip()
        if not raw:
            self._atomic_write(path, [])
            return []

        try:
            data = json.loads(raw)
        except json.JSONDecodeError:
            # Back up corrupted content before resetting to empty valid JSON array
            stamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
            backup_path = path.with_suffix(f".corrupt.{stamp}.bak")
            shutil.copy2(path, backup_path)
            self._atomic_write(path, [])
            return []

        if not isinstance(data, list):
            stamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
            backup_path = path.with_suffix(f".corrupt.{stamp}.bak")
            shutil.copy2(path, backup_path)
            self._atomic_write(path, [])
            return []

        return data

    def read_all(self, filename: str) -> list:
        path = self._file_path(filename)
        lock = self._get_lock(filename)
        with lock:
            return list(self._safe_load_locked(path))

    def write_all(self, filename: str, records: list):
        if not isinstance(records, list):
            raise ValueError("Collection payload must be a list of records.")
        path = self._file_path(filename)
        lock = self._get_lock(filename)
        with lock:
            self._atomic_write(path, records)

    def find_by_id(self, filename: str, record_id: str):
        for record in self.read_all(filename):
            if record.get("id") == record_id:
                return record
        return None

    def find_one(self, filename: str, predicate):
        for record in self.read_all(filename):
            if predicate(record):
                return record
        return None

    def filter_records(self, filename: str, predicate) -> list:
        return [r for r in self.read_all(filename) if predicate(r)]

    def insert_record(self, filename: str, record: dict) -> dict:
        path = self._file_path(filename)
        lock = self._get_lock(filename)
        with lock:
            records = self._safe_load_locked(path)
            records.append(record)
            self._atomic_write(path, records)
            return record

    def update_record(self, filename: str, record_id: str, updater_fn):
        path = self._file_path(filename)
        lock = self._get_lock(filename)
        with lock:
            records = self._safe_load_locked(path)
            for idx, record in enumerate(records):
                if record.get("id") == record_id:
                    updated = updater_fn(dict(record))
                    records[idx] = updated
                    self._atomic_write(path, records)
                    return updated
            return None

    def delete_record(self, filename: str, record_id: str):
        path = self._file_path(filename)
        lock = self._get_lock(filename)
        with lock:
            records = self._safe_load_locked(path)
            new_records = [r for r in records if r.get("id") != record_id]
            if len(new_records) == len(records):
                return False
            self._atomic_write(path, new_records)
            return True
