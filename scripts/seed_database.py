import os
import json
import pandas as pd
from datetime import datetime
from sqlalchemy.orm import Session
# Adjust python path to import app modules correctly
import sys
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.app.database import Base, engine, SessionLocal
from backend.app.models import (
    Account, Device, IPAddress, Merchant, Beneficiary, Transaction, 
    FraudRing, FraudRingMember, Investigation, InvestigationEvidence
)

DATA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend", "data"))

def parse_date(date_str):
    try:
        return datetime.strptime(date_str, "%Y-%m-%d %H:%M:%S.%f")
    except ValueError:
        return datetime.strptime(date_str, "%Y-%m-%d %H:%M:%S")
    except Exception:
        return datetime.now()

def seed_db():
    db: Session = SessionLocal()
    
    print("[SEEDER] Dropping and recreating all database tables...")
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    # 1. Load Merchants
    print("[SEEDER] Seeding merchants...")
    df_merchants = pd.read_csv(os.path.join(DATA_DIR, "merchants.csv"))
    merch_list = []
    for _, r in df_merchants.iterrows():
        merch_list.append(Merchant(
            id=r["id"],
            name=r["name"],
            category=r["category"],
            risk_score=float(r["risk_score"]),
            status=r["status"],
            created_at=parse_date(r["created_at"])
        ))
    db.bulk_save_objects(merch_list)
    db.commit()

    # 2. Load Devices
    print("[SEEDER] Seeding devices...")
    df_devices = pd.read_csv(os.path.join(DATA_DIR, "devices.csv"))
    dev_list = []
    for _, r in df_devices.iterrows():
        dev_list.append(Device(
            id=r["id"],
            device_type=r["device_type"],
            os=r["os"],
            fingerprint=r["fingerprint"],
            status=r["status"],
            created_at=parse_date(r["created_at"])
        ))
    db.bulk_save_objects(dev_list)
    db.commit()

    # 3. Load IP Addresses
    print("[SEEDER] Seeding IP addresses...")
    df_ips = pd.read_csv(os.path.join(DATA_DIR, "ips.csv"))
    ip_list = []
    for _, r in df_ips.iterrows():
        ip_list.append(IPAddress(
            id=r["id"],
            ip_address=r["ip_address"],
            isp=r["isp"],
            country=r["country"],
            status=r["status"],
            created_at=parse_date(r["created_at"])
        ))
    db.bulk_save_objects(ip_list)
    db.commit()

    # 4. Load Beneficiaries
    print("[SEEDER] Seeding beneficiaries...")
    df_bens = pd.read_csv(os.path.join(DATA_DIR, "beneficiaries.csv"))
    ben_list = []
    for _, r in df_bens.iterrows():
        ben_list.append(Beneficiary(
            id=r["id"],
            name=r["name"],
            account_number=str(r["account_number"]),
            bank_code=r["bank_code"]
        ))
    db.bulk_save_objects(ben_list)
    db.commit()

    # 5. Load Accounts
    print("[SEEDER] Seeding accounts...")
    df_accs = pd.read_csv(os.path.join(DATA_DIR, "accounts.csv"))
    acc_list = []
    for _, r in df_accs.iterrows():
        acc_list.append(Account(
            id=r["id"],
            customer_name=r["customer_name"],
            email=r["email"],
            phone=str(r["phone"]),
            balance=float(r["balance"]),
            status=r["status"],
            created_at=parse_date(r["created_at"])
        ))
    db.bulk_save_objects(acc_list)
    db.commit()

    # 6. Load Transactions
    print("[SEEDER] Seeding transactions...")
    df_txns = pd.read_csv(os.path.join(DATA_DIR, "transactions.csv"))
    txn_list = []
    for _, r in df_txns.iterrows():
        # Handle nan fields for optional attributes
        merchant_id = r["merchant_id"] if pd.notna(r["merchant_id"]) else None
        beneficiary_id = r["beneficiary_id"] if pd.notna(r["beneficiary_id"]) else None
        beneficiary_account_id = r["beneficiary_account_id"] if pd.notna(r["beneficiary_account_id"]) else None
        device_id = r["device_id"] if pd.notna(r["device_id"]) else None
        ip_address_id = r["ip_address_id"] if pd.notna(r["ip_address_id"]) else None
        
        txn_list.append(Transaction(
            id=r["id"],
            source_account_id=r["source_account_id"],
            beneficiary_account_id=beneficiary_account_id,
            amount=float(r["amount"]),
            merchant_id=merchant_id,
            beneficiary_id=beneficiary_id,
            timestamp=parse_date(r["timestamp"]),
            location=r["location"] if pd.notna(r["location"]) else "Unknown",
            device_id=device_id,
            ip_address_id=ip_address_id,
            status=r["status"],
            risk_score=float(r["risk_score"]),
            anomaly_details=json.loads(r["anomaly_details"]) if pd.notna(r["anomaly_details"]) and r["anomaly_details"] != "{}" else {}
        ))
    db.bulk_save_objects(txn_list)
    db.commit()

    # 7. Seed Fraud Rings (Direct insertion of pre-defined scenarios)
    print("[SEEDER] Seeding injected Fraud Ring configurations...")
    
    rings_data = [
        {
            "id": "FR-027",
            "name": "Coordinated Device Ring (Demo Scenario)",
            "risk_score": 0.968,
            "potential_exposure": 874000.0,
            "evidence_summary": "7 accounts share 4 devices and 2 IP addresses. Coordinated transaction bursts targeting 1 cash-out merchant.",
            "members": [
                ("ACCOUNT", "ACC-R1-01"), ("ACCOUNT", "ACC-R1-02"), ("ACCOUNT", "ACC-R1-03"),
                ("ACCOUNT", "ACC-R1-04"), ("ACCOUNT", "ACC-R1-05"), ("ACCOUNT", "ACC-R1-06"), ("ACCOUNT", "ACC-R1-07"),
                ("DEVICE", "DEV-R1-01"), ("DEVICE", "DEV-R1-02"), ("DEVICE", "DEV-R1-03"), ("DEVICE", "DEV-R1-04"),
                ("IP_ADDRESS", "IP-R1-01"), ("IP_ADDRESS", "IP-R1-02"), ("MERCHANT", "MCH-R1-COLL")
            ]
        },
        {
            "id": "FR-019",
            "name": "Shared IP Farming Syndicate",
            "risk_score": 0.912,
            "potential_exposure": 521000.0,
            "evidence_summary": "5 accounts transacting in rapid bursts from a single shared high-risk IP address.",
            "members": [
                ("ACCOUNT", "ACC-R2-01"), ("ACCOUNT", "ACC-R2-02"), ("ACCOUNT", "ACC-R2-03"),
                ("ACCOUNT", "ACC-R2-04"), ("ACCOUNT", "ACC-R2-05"), ("IP_ADDRESS", "IP-R2-FARM")
            ]
        },
        {
            "id": "FR-031",
            "name": "Circular Cash Transfer Ring",
            "risk_score": 0.874,
            "potential_exposure": 148500.0,
            "evidence_summary": "Circular flow loop detected: ACC-R3-01 -> ACC-R3-02 -> ACC-R3-03 -> ACC-R3-01 within 1 hour.",
            "members": [
                ("ACCOUNT", "ACC-R3-01"), ("ACCOUNT", "ACC-R3-02"), ("ACCOUNT", "ACC-R3-03")
            ]
        },
        {
            "id": "FR-008",
            "name": "Coordinated Merchant Collusion Cluster",
            "risk_score": 0.910,
            "potential_exposure": 680000.0,
            "evidence_summary": "6 separate customer accounts making sequential high-value card-not-present transactions with Royal Wins Gaming.",
            "members": [
                ("ACCOUNT", "ACC-R4-01"), ("ACCOUNT", "ACC-R4-02"), ("ACCOUNT", "ACC-R4-03"),
                ("ACCOUNT", "ACC-R4-04"), ("ACCOUNT", "ACC-R4-05"), ("ACCOUNT", "ACC-R4-06"),
                ("MERCHANT", "MCH-R4-COLL")
            ]
        },
        {
            "id": "FR-005",
            "name": "Account Takeover Leak",
            "risk_score": 0.940,
            "potential_exposure": 340000.0,
            "evidence_summary": "Single long-standing customer account accessed from a new Windows desktop device and IP, initiating a full balance drain.",
            "members": [
                ("ACCOUNT", "ACC-R5-ATO"), ("DEVICE", "DEV-R5-TAKEOVER"), ("IP_ADDRESS", "IP-R5-TAKEOVER"), ("BENEFICIARY", "BEN-002")
            ]
        }
    ]

    for rd in rings_data:
        fr = FraudRing(
            id=rd["id"],
            name=rd["name"],
            risk_score=rd["risk_score"],
            potential_exposure=rd["potential_exposure"],
            status="ACTIVE",
            evidence_summary=rd["evidence_summary"]
        )
        db.add(fr)
        db.commit()

        members = []
        for m_type, m_id in rd["members"]:
            members.append(FraudRingMember(
                fraud_ring_id=fr.id,
                entity_type=m_type,
                entity_id=m_id
            ))
        db.bulk_save_objects(members)
        db.commit()

        # Create corresponding pending investigations
        inv_id = f"INV-{fr.id.split('-')[1]}"
        inv = Investigation(
            id=inv_id,
            fraud_ring_id=fr.id,
            risk_score=fr.risk_score,
            potential_exposure=fr.potential_exposure,
            status="PENDING",
            human_decision="PENDING",
            override_details={}
        )
        db.add(inv)
        db.commit()

    print("[SEEDER] Database seeding successfully complete.")
    db.close()

if __name__ == "__main__":
    seed_db()
