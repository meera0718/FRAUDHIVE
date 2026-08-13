import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from sqlalchemy.exc import OperationalError

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/fraudhive")
Base = declarative_base()

try:
    if DATABASE_URL.startswith("postgresql"):
        # We specify a short connect_timeout of 3 seconds so the fallback activates quickly
        engine = create_engine(
            DATABASE_URL, 
            connect_args={"connect_timeout": 3}
        )
        # Verify connection
        with engine.connect() as conn:
            pass
        print("[DATABASE] Successfully connected to PostgreSQL.")
    else:
        engine = create_engine(DATABASE_URL)
except (OperationalError, Exception) as e:
    print(f"[DATABASE] PostgreSQL connection failed: {e}")
    # Construct fallback SQLite path in the workspace root
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    db_path = os.path.join(base_dir, "fraudhive.db")
    DATABASE_URL = f"sqlite:///{db_path}"
    print(f"[DATABASE] Falling back to SQLite database at: {db_path}")
    engine = create_engine(
        DATABASE_URL,
        connect_args={"check_same_thread": False}
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
