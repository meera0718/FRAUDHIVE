from pydantic import BaseModel, ConfigDict
from datetime import datetime
from typing import List, Optional, Dict, Any

# Token / Authentication Schemas
class LoginRequest(BaseModel):
    email: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user_email: str
    user_name: str

# Base Entity Schemas
class AccountResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: str
    customer_name: str
    email: str
    phone: str
    balance: float
    status: str
    created_at: datetime

class DeviceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: str
    device_type: str
    os: str
    fingerprint: str
    status: str
    created_at: datetime

class IPAddressResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: str
    ip_address: str
    isp: str
    country: str
    status: str
    created_at: datetime

class MerchantResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: str
    name: str
    category: str
    risk_score: float
    status: str
    created_at: datetime

class BeneficiaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: str
    name: str
    account_number: str
    bank_code: str
    created_at: datetime

# Transaction Schema
class TransactionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: str
    source_account_id: str
    beneficiary_account_id: Optional[str] = None
    amount: float
    merchant_id: Optional[str] = None
    beneficiary_id: Optional[str] = None
    timestamp: datetime
    location: Optional[str] = None
    device_id: Optional[str] = None
    ip_address_id: Optional[str] = None
    status: str
    risk_score: float
    anomaly_details: Optional[Dict[str, Any]] = None
    
    source_account: Optional[AccountResponse] = None
    beneficiary_account: Optional[AccountResponse] = None
    device: Optional[DeviceResponse] = None
    ip_address: Optional[IPAddressResponse] = None
    merchant: Optional[MerchantResponse] = None
    beneficiary: Optional[BeneficiaryResponse] = None

# Fraud Ring Schema
class FraudRingMemberResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    fraud_ring_id: str
    entity_type: str
    entity_id: str

class FraudRingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: str
    name: str
    risk_score: float
    potential_exposure: float
    status: str
    evidence_summary: Optional[str] = None
    created_at: datetime

class FraudRingDetailResponse(FraudRingResponse):
    members: List[FraudRingMemberResponse] = []

# Investigation & Agent Schemas
class AgentEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    investigation_id: str
    agent_name: str
    status: str
    message: str
    timestamp: datetime

class InvestigationEvidenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    investigation_id: str
    agent_name: str
    finding: str
    confidence: float
    evidence_text: str
    entities: Optional[List[str]] = None
    created_at: datetime

class CountermeasureResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: str
    investigation_id: str
    action: str
    entity_id: str
    reason: str
    confidence: float
    estimated_impact: float
    status: str
    created_at: datetime

class CountermeasureApprovalRequest(BaseModel):
    approved_action_ids: List[str]
    rejected_action_ids: List[str]

class InvestigationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: str
    fraud_ring_id: Optional[str] = None
    risk_score: float
    potential_exposure: float
    status: str
    human_decision: str
    override_details: Optional[Dict[str, Any]] = None
    created_at: datetime

class InvestigationDetailResponse(InvestigationResponse):
    evidence: List[InvestigationEvidenceResponse] = []
    agent_events: List[AgentEventResponse] = []
    countermeasures: List[CountermeasureResponse] = []
    fraud_ring: Optional[FraudRingResponse] = None

class ReportResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: str
    investigation_id: str
    summary: str
    created_at: datetime

# Dashboard Schemas
class ThreatFeedEvent(BaseModel):
    timestamp: datetime
    severity: str  # Low, Medium, High, Critical
    entity: str
    description: str
    status: str  # Active, Investigating, Resolved

class DashboardMetricsResponse(BaseModel):
    total_transactions: int
    transactions_analyzed: int
    suspicious_transactions: int
    active_investigations: int
    fraud_rings_detected: int
    potential_financial_exposure: float
    fraud_prevented: float
    high_risk_accounts: int
    critical_alerts: int
    risk_distribution: Dict[str, int]  # Low, Medium, High, Critical
    threat_feed: List[ThreatFeedEvent]
    agent_status: Dict[str, str]  # AgentName: status
