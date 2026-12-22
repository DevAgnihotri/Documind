"""Seed demonstration users for Nexora Technologies Pvt. Ltd."""

from sqlalchemy.orm import Session

from app.auth.security import hash_password
from app.db.models import User

DEMO_USERS = [
    ("fin_emp", "Aarav Mehta", "Finance123!", "employee", "Finance", "GLOBAL"),
    ("fin_mgr", "Priya Nair", "FinanceMgr123!", "manager", "Finance", "GLOBAL"),
    ("hr_emp", "Rohan Kulkarni", "Hr123!", "employee", "Human Resources", "IN-BLR"),
    ("eng_emp", "Sneha Iyer", "Eng123!", "employee", "Engineering", "IN-BLR"),
    ("eng_mgr", "Vikram Rao", "EngMgr123!", "manager", "Engineering", "GLOBAL"),
    ("sales_emp", "Ananya Sharma", "Sales123!", "employee", "Sales", "IN-MUM"),
    ("ops_emp", "Karthik Verma", "Ops123!", "employee", "Operations", "GLOBAL"),
    ("admin", "Nexora Admin", "Admin123!", "admin", "Operations", "GLOBAL"),
]


def seed_demo_users(db: Session) -> int:
    """Insert demo users if they do not already exist. Returns count created."""
    created = 0
    for username, full_name, pwd, role, dept, region in DEMO_USERS:
        if db.query(User).filter(User.username == username).first() is None:
            db.add(
                User(
                    username=username,
                    full_name=full_name,
                    password_hash=hash_password(pwd),
                    role=role,
                    department=dept,
                    region=region,
                )
            )
            created += 1
    db.commit()
    return created
