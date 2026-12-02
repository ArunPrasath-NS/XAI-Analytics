import os
from typing import Optional
from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker
from backend.app.core.config import settings

def resolve_backend_path(file_path: Optional[str]) -> Optional[str]:
    """
    Dynamically resolves any file path against the current system's settings.BASE_DIR.
    Ensures seamless cross-machine execution even when moving between systems with
    different drive letters (e.g., C: only, D:, etc.) or different directory layouts.
    """
    if not file_path:
        return file_path
    if os.path.exists(file_path):
        return file_path
    
    normalized = str(file_path).replace("\\", "/")
    for sub in ["uploads", "trained_models", "generated_reports_dir", "sample_data"]:
        marker = f"/{sub}/"
        idx = normalized.find(marker)
        if idx != -1:
            rel = normalized[idx + 1:]
            candidate = os.path.join(settings.BASE_DIR, rel.replace("/", os.sep))
            if os.path.exists(candidate):
                return candidate
            return candidate
    return file_path

# Safe absolute SQLite fallback path
project_root = os.path.dirname(settings.BASE_DIR)
default_sqlite_path = os.path.join(project_root, "xai_platform.db").replace(os.sep, "/")
default_sqlite_url = f"sqlite:///{default_sqlite_path}"

# If DATABASE_URL is SQLite, need check_same_thread=False
target_db_url = settings.DATABASE_URL
if target_db_url.startswith("sqlite:///."):
    target_db_url = default_sqlite_url

connect_args = {}
if target_db_url.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

try:
    engine = create_engine(
        target_db_url,
        connect_args=connect_args,
        pool_pre_ping=True
    )
    # Test connection
    with engine.connect() as conn:
        pass
except Exception as e:
    # Fallback to local SQLite if PostgreSQL fails to connect
    print(f"[Database Notice] Primary DB connection failed ({e}). Falling back to SQLite.")
    engine = create_engine(
        default_sqlite_url,
        connect_args={"check_same_thread": False},
        pool_pre_ping=True
    )

def reanchor_database_paths():
    """
    Ensures complete multi-laptop portability across machines with only a C: drive.
    Scans datasets, trained_models, and generated_reports in the database and re-anchors
    any foreign file paths to this computer's active settings.BASE_DIR.
    """
    try:
        subdirs = ["uploads", "trained_models", "generated_reports_dir", "sample_data"]
        tables_cols = [
            ("datasets", "file_path"),
            ("datasets", "preprocessed_path"),
            ("trained_models", "model_path"),
            ("generated_reports", "file_path"),
        ]
        with engine.begin() as connection:
            for table, col in tables_cols:
                try:
                    rows = connection.execute(text(f"SELECT id, {col} FROM {table} WHERE {col} IS NOT NULL")).fetchall()
                except Exception:
                    continue

                for row_id, p in rows:
                    if not p:
                        continue
                    normalized = str(p).replace("\\", "/")
                    for sub in subdirs:
                        marker = f"/{sub}/"
                        idx = normalized.find(marker)
                        if idx != -1:
                            rel = normalized[idx + 1:]
                            expected_path = os.path.join(settings.BASE_DIR, rel.replace("/", os.sep))
                            if str(p) != expected_path:
                                connection.execute(
                                    text(f"UPDATE {table} SET {col} = :np WHERE id = :id"),
                                    {"np": expected_path, "id": row_id}
                                )
                            break
    except Exception as e:
        print(f"[Database Path Re-Anchor Notice] {e}")

# Run re-anchoring immediately upon database load
reanchor_database_paths()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
