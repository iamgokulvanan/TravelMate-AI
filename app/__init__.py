from pathlib import Path
import sys

_BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

_BACKEND_APP = str(_BACKEND_DIR / "app")
if _BACKEND_APP not in __path__:
    __path__.append(_BACKEND_APP)
