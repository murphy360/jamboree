import os
import tempfile
from pathlib import Path

# src.main opens the history database while it is imported. The default path
# is /app/data, which exists in the container and is not writable here.
_pytest_data = Path(tempfile.mkdtemp(prefix="jamboree-pytest-"))
os.environ.setdefault("TILE_HISTORY_DB_PATH", str(_pytest_data / "tile_history.db"))
