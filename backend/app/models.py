from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey, Text, JSON, Table
from sqlalchemy.orm import relationship
from datetime import datetime
from .database import Base

class Account(Base):
    __tablename__ = "accounts"
    
    id = Column(String, primary_key=True)  # e.g., ACC-0001
    customer_name = Column(String, nullable=False)
    email = Column(String, nullable=False)
    phone = Column(String, nullable=False)
    balance = Column(Float, default=0.0)
    status = Column(String, default="ACTIVE")  # ACTIVE, FROZEN, UNDER_INVESTIGATION
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    sent_transactions = relationship("Transaction", foreign_keys="Transaction.source_account_id", back_populates="source_account")
    received_transactions = relationship("Transaction", foreign_keys="Transaction.beneficiary_account_id", back_populates="beneficiary_account")

class Device(Base):
    __tablename__ = "devices"
    
    id = Column(String, primary_key=True)  # e.g., DEV-001
    device_type = Column(String)  # Mobile, Desktop, Tablet
    os = Column(String)  # iOS, Android, Windows, macOS
    fingerprint = Column(String, unique=True, nullable=False)
    status = Column(String, default="ACTIVE")  # ACTIVE, BLOCKED
    created_at = Column(DateTime, default=datetime.utcnow)

class IPAddress(Base):
    __tablename__ = "ip_addresses"
    
    id = Column(String, primary_key=True)  # e.g., IP-001
    ip_address = Column(String, unique=True, nullable=False)
    isp = Column(String)
    country = Column(String)
    status = Column(String, default="ACTIVE")  # ACTIVE, BLOCKED
    created_at = Column(DateTime, default=datetime.utcnow)

class Merchant(Base):
    __tablename__ = "merchants"
    
    id = Column(String, primary_key=True)  # e.g., MCH-001
    name = Column(String, nullable=False)
    category = Column(String)  # Retail, Electronics, Gambling, etc.
    risk_score = Column(Float, default=0.0)
    status = Column(String, default="ACTIVE")  # ACTIVE, SUSPENDED
    created_at = Column(DateTime, default=datetime.utcnow)

class Beneficiary(Base):
    __tablename__ = "beneficiaries"
    
    id = Column(String, primary_key=True)  # e.g., BEN-001
    name = Column(String, nullable=False)
    account_number = Column(String, nullable=False)
    bank_code = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

class Transaction(Base):
    __tablename__ = "transactions"
    
    id = Column(String, primary_key=True)  # e.g., TXN-00000001
    source_account_id = Column(String, ForeignKey("accounts.id"), nullable=False)
    beneficiary_account_id = Column(String, ForeignKey("accounts.id"), nullable=True) # Can be another internal account
    amount = Column(Float, nullable=False)
    merchant_id = Column(String, ForeignKey("merchants.id"), nullable=True)
    beneficiary_id = Column(String, ForeignKey("beneficiaries.id"), nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow, nullable=False)
    location = Column(String)  # City/Country
    device_id = Column(String, ForeignKey("devices.id"), nullable=True)
    ip_address_id = Column(String, ForeignKey("ip_addresses.id"), nullable=True)
    status = Column(String, default="COMPLETED")  # COMPLETED, FAILED, FLAGGED, BLOCKED
    risk_score = Column(Float, default=0.0)
    anomaly_details = Column(JSON, nullable=True)

    # Relationships
    source_account = relationship("Account", foreign_keys=[source_account_id], back_populates="sent_transactions")
    beneficiary_account = relationship("Account", foreign_keys=[beneficiary_account_id], back_populates="received_transactions")
    device = relationship("Device")
    ip_address = relationship("IPAddress")
    merchant = relationship("Merchant")
    beneficiary = relationship("Beneficiary")

class FraudRing(Base):
    __tablename__ = "fraud_rings"
    
    id = Column(String, primary_key=True)  # e.g., FR-001
    name = Column(String, nullable=False)
    risk_score = Column(Float, default=0.0)
    potential_exposure = Column(Float, default=0.0)
    status = Column(String, default="ACTIVE")  # ACTIVE, UNDER_INVESTIGATION, NEUTRALIZED
    evidence_summary = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    members = relationship("FraudRingMember", back_populates="fraud_ring", cascade="all, delete-orphan")

class FraudRingMember(Base):
    __tablename__ = "fraud_ring_members"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    fraud_ring_id = Column(String, ForeignKey("fraud_rings.id"), nullable=False)
    entity_type = Column(String, nullable=False)  # ACCOUNT, DEVICE, IP_ADDRESS, MERCHANT
    entity_id = Column(String, nullable=False)  # e.g. ACC-0001, DEV-001

    fraud_ring = relationship("FraudRing", back_populates="members")

class Investigation(Base):
    __tablename__ = "investigations"
    
    id = Column(String, primary_key=True)  # e.g., INV-001
    fraud_ring_id = Column(String, ForeignKey("fraud_rings.id"), nullable=True)
    risk_score = Column(Float, default=0.0)
    potential_exposure = Column(Float, default=0.0)
    status = Column(String, default="PENDING")  # PENDING, RUNNING, COMPLETED, PAUSED
    human_decision = Column(String, default="PENDING")  # PENDING, APPROVED, REJECTED, MODIFIED
    override_details = Column(JSON, nullable=True)  # For tracking human checklist overrides
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    fraud_ring = relationship("FraudRing")
    evidence = relationship("InvestigationEvidence", back_populates="investigation", cascade="all, delete-orphan")
    agent_events = relationship("AgentEvent", back_populates="investigation", cascade="all, delete-orphan")
    countermeasures = relationship("Countermeasure", back_populates="investigation", cascade="all, delete-orphan")

class InvestigationEvidence(Base):
    __tablename__ = "investigation_evidence"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    investigation_id = Column(String, ForeignKey("investigations.id"), nullable=False)
    agent_name = Column(String, nullable=False)  # DetectionAgent, IdentityAgent, etc.
    finding = Column(String, nullable=False)
    confidence = Column(Float, default=100.0)
    evidence_text = Column(Text, nullable=False)
    entities = Column(JSON, nullable=True)  # List of Entity IDs linked to this evidence (for Graph linking)
    created_at = Column(DateTime, default=datetime.utcnow)

    investigation = relationship("Investigation", back_populates="evidence")

class AgentEvent(Base):
    __tablename__ = "agent_events"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    investigation_id = Column(String, ForeignKey("investigations.id"), nullable=False)
    agent_name = Column(String, nullable=False)
    status = Column(String, nullable=False)  # WAITING, ANALYZING, COMPLETED, FAILED
    message = Column(Text, nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow)

    investigation = relationship("Investigation", back_populates="agent_events")

class Countermeasure(Base):
    __tablename__ = "countermeasures"
    
    id = Column(String, primary_key=True)  # e.g., CM-001
    investigation_id = Column(String, ForeignKey("investigations.id"), nullable=False)
    action = Column(String, nullable=False)  # FREEZE_ACCOUNT, BLOCK_DEVICE, HOLD_SETTLEMENT, etc.
    entity_id = Column(String, nullable=False)  # e.g., ACC-0001
    reason = Column(Text, nullable=False)
    confidence = Column(Float, default=100.0)
    estimated_impact = Column(Float, default=0.0)  # Exposure prevented if approved
    status = Column(String, default="PENDING")  # PENDING, APPROVED, REJECTED, EXECUTED
    created_at = Column(DateTime, default=datetime.utcnow)

    investigation = relationship("Investigation", back_populates="countermeasures")

class Report(Base):
    __tablename__ = "reports"
    
    id = Column(String, primary_key=True)  # e.g., REP-001
    investigation_id = Column(String, ForeignKey("investigations.id"), nullable=False)
    summary = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
