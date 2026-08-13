import os
import random
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from faker import Faker

# Initialize Faker with Indian locale
fake = Faker('en_IN')
random.seed(42)
np.random.seed(42)

# Output directory
DATA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend", "data"))
os.makedirs(DATA_DIR, exist_ok=True)

print(f"[DATA_GEN] Generating synthetic dataset and saving to: {DATA_DIR}")

# 1. Generate Merchants (300)
merchant_categories = ["Electronics", "E-Commerce", "Retail", "Gambling", "Cryptocurrency", "Jewelry", "Travel", "P2P Transfer"]
merchants = []
for i in range(1, 301):
    merchants.append({
        "id": f"MCH-{i:03d}",
        "name": fake.company() + " " + random.choice(["Store", "Ltd", "Digital", "Hub"]),
        "category": random.choice(merchant_categories),
        "risk_score": round(random.uniform(0.0, 0.4), 2),
        "status": "ACTIVE",
        "created_at": datetime.now() - timedelta(days=random.randint(100, 500))
    })
df_merchants = pd.DataFrame(merchants)
df_merchants.to_csv(os.path.join(DATA_DIR, "merchants.csv"), index=False)

# 2. Generate Devices (500)
devices = []
for i in range(1, 501):
    os_choice = random.choice(["Android", "iOS", "Windows", "macOS"])
    dev_type = "Mobile" if os_choice in ["Android", "iOS"] else "Desktop"
    devices.append({
        "id": f"DEV-{i:03d}",
        "device_type": dev_type,
        "os": os_choice,
        "fingerprint": f"fp_{random.getrandbits(64):016x}",
        "status": "ACTIVE",
        "created_at": datetime.now() - timedelta(days=random.randint(100, 500))
    })
df_devices = pd.DataFrame(devices)
df_devices.to_csv(os.path.join(DATA_DIR, "devices.csv"), index=False)

# 3. Generate IP Addresses (500)
ips = []
isps = ["Jio", "Airtel", "Vodafone Idea", "BSNL", "ACT Fibernet"]
for i in range(1, 501):
    ips.append({
        "id": f"IP-{i:03d}",
        "ip_address": fake.ipv4(),
        "isp": random.choice(isps),
        "country": random.choice(["India"] * 9 + ["United States", "Singapore"]),
        "status": "ACTIVE",
        "created_at": datetime.now() - timedelta(days=random.randint(100, 500))
    })
df_ips = pd.DataFrame(ips)
df_ips.to_csv(os.path.join(DATA_DIR, "ips.csv"), index=False)

# 4. Generate Beneficiaries (300)
beneficiaries = []
for i in range(1, 301):
    beneficiaries.append({
        "id": f"BEN-{i:03d}",
        "name": fake.name(),
        "account_number": fake.bban()[:12],
        "bank_code": fake.swift()[:8]
    })
df_beneficiaries = pd.DataFrame(beneficiaries)
df_beneficiaries.to_csv(os.path.join(DATA_DIR, "beneficiaries.csv"), index=False)

# 5. Generate Accounts (2,000)
accounts = []
for i in range(1, 2001):
    name = fake.name()
    email = name.lower().replace(" ", "") + "@" + fake.free_email_domain()
    accounts.append({
        "id": f"ACC-{i:04d}",
        "customer_name": name,
        "email": email,
        "phone": "+91" + "".join([str(random.randint(0, 9)) for _ in range(10)]),
        "balance": float(random.randint(10000, 200000)),
        "status": "ACTIVE",
        "created_at": datetime.now() - timedelta(days=random.randint(100, 500))
    })
df_accounts = pd.DataFrame(accounts)

# We will append the accounts for the fraud rings to ensure they exist
# Injected accounts:
# Ring 1: 7 accounts
ring_1_accs = [f"ACC-R1-0{i}" for i in range(1, 8)]
for acc_id in ring_1_accs:
    name = fake.name()
    accounts.append({
        "id": acc_id,
        "customer_name": name,
        "email": name.lower().replace(" ", "") + "@gmail.com",
        "phone": "+91" + "".join([str(random.randint(0, 9)) for _ in range(10)]),
        "balance": 150000.0,
        "status": "ACTIVE",
        "created_at": datetime.now() - timedelta(days=2) # Created within 36-48h
    })

# Ring 2: 5 accounts
ring_2_accs = [f"ACC-R2-0{i}" for i in range(1, 6)]
for acc_id in ring_2_accs:
    name = fake.name()
    accounts.append({
        "id": acc_id,
        "customer_name": name,
        "email": name.lower().replace(" ", "") + "@outlook.com",
        "phone": "+91" + "".join([str(random.randint(0, 9)) for _ in range(10)]),
        "balance": 80000.0,
        "status": "ACTIVE",
        "created_at": datetime.now() - timedelta(days=5)
    })

# Ring 3: 3 accounts (circular)
ring_3_accs = [f"ACC-R3-0{i}" for i in range(1, 4)]
for acc_id in ring_3_accs:
    name = fake.name()
    accounts.append({
        "id": acc_id,
        "customer_name": name,
        "email": name.lower().replace(" ", "") + "@yahoo.com",
        "phone": "+91" + "".join([str(random.randint(0, 9)) for _ in range(10)]),
        "balance": 60000.0,
        "status": "ACTIVE",
        "created_at": datetime.now() - timedelta(days=10)
    })

# Ring 4: 6 accounts (merchant collusion)
ring_4_accs = [f"ACC-R4-0{i}" for i in range(1, 7)]
for acc_id in ring_4_accs:
    name = fake.name()
    accounts.append({
        "id": acc_id,
        "customer_name": name,
        "email": name.lower().replace(" ", "") + "@protonmail.com",
        "phone": "+91" + "".join([str(random.randint(0, 9)) for _ in range(10)]),
        "balance": 120000.0,
        "status": "ACTIVE",
        "created_at": datetime.now() - timedelta(days=8)
    })

# Ring 5: 1 account (takeover)
accounts.append({
    "id": "ACC-R5-ATO",
    "customer_name": "Sanjay Verma",
    "email": "sanjay.verma@gmail.com",
    "phone": "+919876543210",
    "balance": 350000.0,
    "status": "ACTIVE",
    "created_at": datetime.now() - timedelta(days=200)
})

df_accounts = pd.DataFrame(accounts)
df_accounts.to_csv(os.path.join(DATA_DIR, "accounts.csv"), index=False)

# 6. Generate Transactions (10,000 normal + fraud injections)
transactions = []
base_time = datetime.now() - timedelta(days=30)

# A. Generate 10,000 normal transactions
print("[DATA_GEN] Simulating 10,000 normal background transactions...")
for i in range(1, 10001):
    source = f"ACC-{random.randint(1, 2000):04d}"
    amount = float(np.random.exponential(scale=3000) + 100) # Right-skewed distribution
    
    # 20% internal transfers, 80% merchant payouts
    is_p2p = random.random() < 0.2
    dest_acc = None
    merchant = None
    beneficiary = None
    
    if is_p2p:
        dest_acc = f"ACC-{random.randint(1, 2000):04d}"
        while dest_acc == source:
            dest_acc = f"ACC-{random.randint(1, 2000):04d}"
    else:
        # Payout to merchant or external beneficiary
        if random.random() < 0.8:
            merchant = f"MCH-{random.randint(1, 300):03d}"
        else:
            beneficiary = f"BEN-{random.randint(1, 300):03d}"
            
    dev_id = f"DEV-{random.randint(1, 500):03d}"
    ip_id = f"IP-{random.randint(1, 500):03d}"
    
    transactions.append({
        "id": f"TXN-{i:08d}",
        "source_account_id": source,
        "beneficiary_account_id": dest_acc,
        "amount": round(amount, 2),
        "merchant_id": merchant,
        "beneficiary_id": beneficiary,
        "timestamp": base_time + timedelta(seconds=random.randint(0, 30 * 24 * 3600)),
        "location": fake.city() + ", India",
        "device_id": dev_id,
        "ip_address_id": ip_id,
        "status": "COMPLETED",
        "risk_score": 0.0,
        "anomaly_details": "{}"
    })

# B. Inject Fraud Ring 1: Shared Device Syndicate (The Demo Scenario!)
# 7 accounts, 4 devices, 2 IPs, 1 merchant, 14 transactions
# Total exposure must be exactly ₹8,74,000 (₹62,428.57 average per transaction)
print("[DATA_GEN] Injecting Fraud Ring 1 (Shared Device) - ₹8,74,000 exposure...")
r1_devices = ["DEV-R1-01", "DEV-R1-02", "DEV-R1-03", "DEV-R1-04"]
# Create devices in dataframe context
for d_id in r1_devices:
    devices.append({
        "id": d_id,
        "device_type": "Mobile",
        "os": "Android",
        "fingerprint": f"fp_r1_{random.getrandbits(32):08x}",
        "status": "ACTIVE",
        "created_at": datetime.now() - timedelta(days=2)
    })
pd.DataFrame(devices).to_csv(os.path.join(DATA_DIR, "devices.csv"), index=False)

r1_ips = ["IP-R1-01", "IP-R1-02"]
for ip_id in r1_ips:
    ips.append({
        "id": ip_id,
        "ip_address": f"192.168.12.{random.randint(2, 254)}",
        "isp": "Airtel",
        "country": "India",
        "status": "ACTIVE",
        "created_at": datetime.now() - timedelta(days=2)
    })
pd.DataFrame(ips).to_csv(os.path.join(DATA_DIR, "ips.csv"), index=False)

r1_merchant = "MCH-R1-COLL"
merchants.append({
    "id": r1_merchant,
    "name": "Hive Cashouts Ltd",
    "category": "P2P Transfer",
    "risk_score": 0.75,
    "status": "ACTIVE",
    "created_at": datetime.now() - timedelta(days=10)
})
pd.DataFrame(merchants).to_csv(os.path.join(DATA_DIR, "merchants.csv"), index=False)

# Target: 14 transactions summing to ₹8,74,000
# Let's generate 14 amounts that sum to exactly 874000
# ₹62,428.57 average
amounts_r1 = [62428.57] * 14
# Adjust slightly to look organic
amounts_r1[0] += 5000.0
amounts_r1[1] -= 5000.0
amounts_r1[2] += 12000.0
amounts_r1[3] -= 12000.0
amounts_r1[4] += 8000.0
amounts_r1[5] -= 8000.0
amounts_r1[6] += 15000.0
amounts_r1[7] -= 15000.0
amounts_r1[8] += 2000.0
amounts_r1[9] -= 2000.0
# Round them
amounts_r1 = [round(a, 2) for a in amounts_r1]

txn_counter = 10001
burst_time = datetime.now() - timedelta(hours=12)

# Make 14 transactions from the 7 accounts
for i in range(14):
    acc = ring_1_accs[i % 7]
    dev = r1_devices[i % 4]
    ip = r1_ips[i % 2]
    amount = amounts_r1[i]
    
    transactions.append({
        "id": f"TXN-{txn_counter:08d}",
        "source_account_id": acc,
        "beneficiary_account_id": None,
        "amount": amount,
        "merchant_id": r1_merchant,
        "beneficiary_id": None,
        "timestamp": burst_time + timedelta(minutes=15 * i),
        "location": "Mumbai, India",
        "device_id": dev,
        "ip_address_id": ip,
        "status": "FLAGGED", # Seed transaction indicator
        "risk_score": 0.95,
        "anomaly_details": "{}"
    })
    txn_counter += 1

# C. Inject Fraud Ring 2: Shared IP farm
# 5 accounts, 1 shared IP, 10 transactions
print("[DATA_GEN] Injecting Fraud Ring 2 (Shared IP Farm)...")
r2_ip = "IP-R2-FARM"
ips.append({
    "id": r2_ip,
    "ip_address": "103.45.211.19",
    "isp": "Jio",
    "country": "India",
    "status": "ACTIVE",
    "created_at": datetime.now() - timedelta(days=5)
})
pd.DataFrame(ips).to_csv(os.path.join(DATA_DIR, "ips.csv"), index=False)

for i in range(10):
    acc = ring_2_accs[i % 5]
    amount = round(random.uniform(40000, 95000), 2)
    transactions.append({
        "id": f"TXN-{txn_counter:08d}",
        "source_account_id": acc,
        "beneficiary_account_id": None,
        "amount": amount,
        "merchant_id": f"MCH-{random.randint(1, 300):03d}",
        "beneficiary_id": None,
        "timestamp": burst_time - timedelta(days=2) + timedelta(hours=i * 2),
        "location": "Delhi, India",
        "device_id": f"DEV-{random.randint(1, 500):03d}",
        "ip_address_id": r2_ip,
        "status": "FLAGGED",
        "risk_score": 0.88,
        "anomaly_details": "{}"
    })
    txn_counter += 1

# D. Inject Fraud Ring 3: Circular money laundering
# ACC-R3-01 -> ACC-R3-02 -> ACC-R3-03 -> ACC-R3-01
print("[DATA_GEN] Injecting Fraud Ring 3 (Circular Flows)...")
transactions.append({
    "id": f"TXN-{txn_counter:08d}",
    "source_account_id": "ACC-R3-01",
    "beneficiary_account_id": "ACC-R3-02",
    "amount": 50000.0,
    "merchant_id": None,
    "beneficiary_id": None,
    "timestamp": burst_time - timedelta(days=3),
    "location": "Bangalore, India",
    "device_id": "DEV-101",
    "ip_address_id": "IP-101",
    "status": "FLAGGED",
    "risk_score": 0.82,
    "anomaly_details": "{}"
})
txn_counter += 1
transactions.append({
    "id": f"TXN-{txn_counter:08d}",
    "source_account_id": "ACC-R3-02",
    "beneficiary_account_id": "ACC-R3-03",
    "amount": 49500.0,
    "merchant_id": None,
    "beneficiary_id": None,
    "timestamp": burst_time - timedelta(days=3) + timedelta(minutes=30),
    "location": "Bangalore, India",
    "device_id": "DEV-102",
    "ip_address_id": "IP-102",
    "status": "FLAGGED",
    "risk_score": 0.82,
    "anomaly_details": "{}"
})
txn_counter += 1
transactions.append({
    "id": f"TXN-{txn_counter:08d}",
    "source_account_id": "ACC-R3-03",
    "beneficiary_account_id": "ACC-R3-01",
    "amount": 49000.0,
    "merchant_id": None,
    "beneficiary_id": None,
    "timestamp": burst_time - timedelta(days=3) + timedelta(minutes=60),
    "location": "Bangalore, India",
    "device_id": "DEV-103",
    "ip_address_id": "IP-103",
    "status": "FLAGGED",
    "risk_score": 0.82,
    "anomaly_details": "{}"
})
txn_counter += 1

# E. Inject Fraud Ring 4: Merchant collusion
# 6 accounts transacting with MCH-R4-COLL
print("[DATA_GEN] Injecting Fraud Ring 4 (Merchant Collusion)...")
r4_merchant = "MCH-R4-COLL"
merchants.append({
    "id": r4_merchant,
    "name": "Royal Wins Gaming",
    "category": "Gambling",
    "risk_score": 0.89,
    "status": "ACTIVE",
    "created_at": datetime.now() - timedelta(days=45)
})
pd.DataFrame(merchants).to_csv(os.path.join(DATA_DIR, "merchants.csv"), index=False)

for i in range(6):
    acc = ring_4_accs[i]
    amount = round(random.uniform(90000, 140000), 2)
    transactions.append({
        "id": f"TXN-{txn_counter:08d}",
        "source_account_id": acc,
        "beneficiary_account_id": None,
        "amount": amount,
        "merchant_id": r4_merchant,
        "beneficiary_id": None,
        "timestamp": burst_time - timedelta(days=4) + timedelta(minutes=20 * i),
        "location": "Goa, India",
        "device_id": f"DEV-{random.randint(1, 500):03d}",
        "ip_address_id": f"IP-{random.randint(1, 500):03d}",
        "status": "FLAGGED",
        "risk_score": 0.91,
        "anomaly_details": "{}"
    })
    txn_counter += 1

# F. Inject Fraud Ring 5: Account takeover
# SANJAY VERMA - ACC-R5-ATO
print("[DATA_GEN] Injecting Fraud Ring 5 (Account Takeover)...")
# Sanjay has normal transaction history
for i in range(5):
    transactions.append({
        "id": f"TXN-{txn_counter:08d}",
        "source_account_id": "ACC-R5-ATO",
        "beneficiary_account_id": None,
        "amount": round(random.uniform(500, 3000), 2),
        "merchant_id": f"MCH-{random.randint(1, 300):03d}",
        "beneficiary_id": None,
        "timestamp": base_time + timedelta(days=i * 4),
        "location": "Chennai, India",
        "device_id": "DEV-R5-SANJAY", # Sanjay's normal phone
        "ip_address_id": "IP-R5-SANJAY",
        "status": "COMPLETED",
        "risk_score": 0.05,
        "anomaly_details": "{}"
    })
    txn_counter += 1
# And one device and IP for Sanjay's normal login
devices.append({
    "id": "DEV-R5-SANJAY",
    "device_type": "Mobile",
    "os": "iOS",
    "fingerprint": "fp_sanjay_ios_98",
    "status": "ACTIVE",
    "created_at": datetime.now() - timedelta(days=200)
})
ips.append({
    "id": "IP-R5-SANJAY",
    "ip_address": "122.172.4.92",
    "isp": "Airtel",
    "country": "India",
    "status": "ACTIVE",
    "created_at": datetime.now() - timedelta(days=200)
})
pd.DataFrame(devices).to_csv(os.path.join(DATA_DIR, "devices.csv"), index=False)
pd.DataFrame(ips).to_csv(os.path.join(DATA_DIR, "ips.csv"), index=False)

# Sudden anomalous takeover transaction
transactions.append({
    "id": f"TXN-{txn_counter:08d}",
    "source_account_id": "ACC-R5-ATO",
    "beneficiary_account_id": None,
    "amount": 340000.0, # Almost the entire balance
    "merchant_id": None,
    "beneficiary_id": "BEN-002", # New foreign beneficiary
    "timestamp": burst_time - timedelta(hours=2),
    "location": "Kolkata, India", # New location
    "device_id": "DEV-R5-TAKEOVER", # New device!
    "ip_address_id": "IP-R5-TAKEOVER", # New IP!
    "status": "FLAGGED",
    "risk_score": 0.94,
    "anomaly_details": "{}"
})
# Create takeover device/IP
devices.append({
    "id": "DEV-R5-TAKEOVER",
    "device_type": "Desktop",
    "os": "Windows",
    "fingerprint": "fp_attacker_win_01",
    "status": "ACTIVE",
    "created_at": datetime.now() - timedelta(hours=2)
})
ips.append({
    "id": "IP-R5-TAKEOVER",
    "ip_address": "182.75.124.61",
    "isp": "Tata Communications",
    "country": "India",
    "status": "ACTIVE",
    "created_at": datetime.now() - timedelta(hours=2)
})
pd.DataFrame(devices).to_csv(os.path.join(DATA_DIR, "devices.csv"), index=False)
pd.DataFrame(ips).to_csv(os.path.join(DATA_DIR, "ips.csv"), index=False)
txn_counter += 1

# Convert and save all transactions
df_transactions = pd.DataFrame(transactions)
# Sort by timestamp
df_transactions = df_transactions.sort_values(by="timestamp")
df_transactions.to_csv(os.path.join(DATA_DIR, "transactions.csv"), index=False)

print(f"[DATA_GEN] Finished dataset generation. Total transactions: {len(df_transactions)}")
