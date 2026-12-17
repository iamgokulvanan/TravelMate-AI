import os
import sys
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("SECRET_KEY", "test-secret-key-for-unit-tests-only")

from app.database import Base, get_db  # noqa: E402
from main import app  # noqa: E402


class AuthApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls._tmpdir = tempfile.TemporaryDirectory()
        db_path = Path(cls._tmpdir.name) / "test_auth.db"
        cls.engine = create_engine(
            f"sqlite:///{db_path}",
            connect_args={"check_same_thread": False},
        )
        cls.TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=cls.engine)
        Base.metadata.create_all(bind=cls.engine)

        def override_get_db():
            db = cls.TestingSessionLocal()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls) -> None:
        app.dependency_overrides.clear()
        cls.engine.dispose()
        cls._tmpdir.cleanup()

    def test_swagger_docs_and_openapi_routes(self) -> None:
        docs_res = self.client.get("/docs")
        self.assertEqual(docs_res.status_code, 200)

        schema_res = self.client.get("/openapi.json")
        self.assertEqual(schema_res.status_code, 200)
        paths = schema_res.json()["paths"]
        self.assertIn("/auth/login", paths)
        self.assertIn("/auth/register", paths)
        self.assertIn("/auth/me", paths)
        self.assertIn("/auth/logout", paths)

    def test_cors_allows_frontend_origin_with_credentials(self) -> None:
        res = self.client.options(
            "/auth/login",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "POST",
            },
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.headers.get("access-control-allow-origin"), "http://localhost:5173")
        self.assertEqual(res.headers.get("access-control-allow-credentials"), "true")

    def test_register_login_me_logout_and_error_codes(self) -> None:
        # 1. Missing credentials -> 422
        missing_res = self.client.post("/auth/login", json={})
        self.assertEqual(missing_res.status_code, 422)

        # 2. Invalid email format -> 422
        invalid_email_res = self.client.post(
            "/auth/login",
            json={"email": "not-an-email", "password": "password123"},
        )
        self.assertEqual(invalid_email_res.status_code, 422)

        # 3. Register valid user -> 201 + HttpOnly cookie
        reg_res = self.client.post(
            "/auth/register",
            json={
                "name": "Gokul",
                "email": "gokul@example.com",
                "password": "password123",
            },
        )
        self.assertEqual(reg_res.status_code, 201)
        reg_data = reg_res.json()
        self.assertEqual(reg_data["name"], "Gokul")
        self.assertEqual(reg_data["email"], "gokul@example.com")
        self.assertIn("id", reg_data)
        self.assertIn("HttpOnly", reg_res.headers.get("set-cookie", ""))

        # 4. Duplicate registration -> 409
        dup_res = self.client.post(
            "/auth/register",
            json={
                "name": "Gokul",
                "email": "gokul@example.com",
                "password": "password123",
            },
        )
        self.assertEqual(dup_res.status_code, 409)

        # 5. Logout clears cookie, /auth/me returns 401
        logout_res = self.client.post("/auth/logout")
        self.assertEqual(logout_res.status_code, 200)
        me_after_logout = self.client.get("/auth/me")
        self.assertEqual(me_after_logout.status_code, 401)

        # 6. Wrong password -> 401 (never 404 or fake 200)
        bad_pw_res = self.client.post(
            "/auth/login",
            json={"email": "gokul@example.com", "password": "wrongpassword"},
        )
        self.assertEqual(bad_pw_res.status_code, 401)

        # 7. Unknown user -> 401
        unknown_res = self.client.post(
            "/auth/login",
            json={"email": "unknown@example.com", "password": "password123"},
        )
        self.assertEqual(unknown_res.status_code, 401)

        # 8. Valid login -> 200 + HttpOnly cookie + /auth/me works
        login_res = self.client.post(
            "/auth/login",
            json={"email": "gokul@example.com", "password": "password123", "remember": True},
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertEqual(login_res.json()["email"], "gokul@example.com")
        self.assertIn("HttpOnly", login_res.headers.get("set-cookie", ""))

        me_res = self.client.get("/auth/me")
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.json()["email"], "gokul@example.com")


if __name__ == "__main__":
    unittest.main()
