from backend.database.connection import Base, engine
from backend.database import models


def create_tables():
    Base.metadata.create_all(bind=engine)
    print("Pedalpredtic database tables created successfully.")


if __name__ == "__main__":
    create_tables()