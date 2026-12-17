from pathlib import Path
import sys

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database import ensure_tables  # noqa: E402
from main import app  # noqa: F401, E402

try:
    ensure_tables()
except Exception:
    # Database tables will be initialized lazily on the first request if DB is temporarily unavailable at cold import
    pass
