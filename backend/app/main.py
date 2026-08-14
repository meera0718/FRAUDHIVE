import os
import json
import asyncio
import uuid
import random
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional
from fastapi import FastAPI, Depends, HTTPException, WebSocket, WebSocketDisconnect, BackgroundTasks, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func

from .database import get_db, engine, DATABASE_URL, SessionLocal
from .graph_engine.graph_analyser import GraphAnalyser
from .models import (
    Base, Account, Transaction, Device, IPAddress, Merchant, 
    Beneficiary, FraudRing, FraudRingMember, Investigation, 
    InvestigationEvidence, AgentEvent, Countermeasure
)
from .schemas import (
    LoginRequest, TokenResponse, DashboardMetricsResponse, TransactionResponse, 
    InvestigationResponse, InvestigationDetailResponse, CountermeasureApprovalRequest, 
    FraudRingResponse, FraudRingDetailResponse
)
from .agents import investigation_graph
from .services.pdf_generator import generate_investigation_pdf

app = FastAPI(title="FRAUDHIVE API", version="1.0.0")

# Enable CORS
origins = [
    "https://fraudhive.vercel.app",
    "http://localhost:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory storage for active web socket connections
class ConnectionManager:
    def __init__(self):
        self.investigation_connections: Dict[str, List[WebSocket]] = {}
        self.threat_feed_connections: List[WebSocket] = []

    async def connect_investigation(self, inv_id: str, websocket: WebSocket):
        await websocket.accept()
        if inv_id not in self.investigation_connections:
            self.investigation_connections[inv_id] = []
        self.investigation_connections[inv_id].append(websocket)

    def disconnect_investigation(self, inv_id: str, websocket: WebSocket):
        if inv_id in self.investigation_connections:
            self.investigation_connections[inv_id].remove(websocket)
            if not self.investigation_connections[inv_id]:
                del self.investigation_connections[inv_id]

    async def broadcast_investigation(self, inv_id: str, message: dict):
        if inv_id in self.investigation_connections:
            for connection in self.investigation_connections[inv_id]:
                try:
                    await connection.send_json(message)
                except Exception:
                    pass

    async def connect_threat_feed(self, websocket: WebSocket):
        await websocket.accept()
        self.threat_feed_connections.append(websocket)

    def disconnect_threat_feed(self, websocket: WebSocket):
        if websocket in self.threat_feed_connections:
            self.threat_feed_connections.remove(websocket)

    async def broadcast_threat_feed(self, message: dict):
        for connection in self.threat_feed_connections:
            try:
                await connection.send_json(message)
            except Exception:
                pass

manager = ConnectionManager()

# Global state for simulation
SIMULATION_ACTIVE = True

# --- BACKGROUND THREAT FEED SIMULATOR ---
async def threat_feed_simulator_loop():
    """Generates fake background transactions and occasional threats every few seconds."""
    global SIMULATION_ACTIVE
    print("[SIMULATOR] Starting live transaction feed simulation loop...")
    
    # Run in a safe loop
    while True:
        try:
            if not SIMULATION_ACTIVE:
                await asyncio.sleep(2)
                continue
                
            db: Session = SessionLocal()
            
            acc_count = db.query(Account).count()
            if acc_count == 0:
                db.close()
                await asyncio.sleep(3)
                continue

            acc = db.query(Account).offset(random.randint(0, acc_count - 1)).first()
            dev_count = db.query(Device).count()
            ip_count = db.query(IPAddress).count()
            merch_count = db.query(Merchant).count()
            dev = db.query(Device).offset(random.randint(0, max(0, dev_count - 1))).first() if dev_count else None
            ip = db.query(IPAddress).offset(random.randint(0, max(0, ip_count - 1))).first() if ip_count else None
            
            # 95% chance normal small purchase, 5% chance flagged anomalous velocity
            is_suspicious = os.urandom(1)[0] % 100 < 5
            
            merch = db.query(Merchant).offset(random.randint(0, max(0, merch_count - 1))).first() if merch_count else None
            
            amount = float(round(100 + (150000 if is_suspicious else 2000) * (os.urandom(1)[0]/255.0), 2))
            
            txn_id = f"TXN-{uuid.uuid4().hex[:8].upper()}"
            new_txn = Transaction(
                id=txn_id,
                source_account_id=acc.id,
                amount=amount,
                merchant_id=merch.id if merch else None,
                timestamp=datetime.utcnow(),
                location="Delhi, India" if is_suspicious else "Mumbai, India",
                device_id=dev.id if dev else None,
                ip_address_id=ip.id if ip else None,
                status="FLAGGED" if is_suspicious else "COMPLETED",
                risk_score=0.85 if is_suspicious else 0.05,
                anomaly_details={"is_simulation": True} if is_suspicious else {}
            )
            
            db.add(new_txn)
            db.commit()
            
            # Broadcast update
            payload = {
                "type": "new_transaction",
                "data": {
                    "id": new_txn.id,
                    "source_account_id": new_txn.source_account_id,
                    "customer_name": acc.customer_name,
                    "amount": new_txn.amount,
                    "status": new_txn.status,
                    "risk_score": new_txn.risk_score,
                    "timestamp": new_txn.timestamp.isoformat(),
                    "device_id": new_txn.device_id,
                    "ip_address": ip.ip_address if ip else "0.0.0.0"
                }
            }
            await manager.broadcast_threat_feed(payload)
            
            db.close()
        except Exception as e:
            print(f"[SIMULATOR] Error in simulation loop: {e}")
            
        await asyncio.sleep(4) # Run every 4 seconds

@app.on_event("startup")
async def startup_event():
    Base.metadata.create_all(bind=engine)
    print("[DATABASE] Tables verified/created.")
    asyncio.create_task(threat_feed_simulator_loop())

# --- REST APIS ---

@app.get("/api/health")
def health_check():
    return {"status": "healthy", "database": DATABASE_URL.split("://")[0]}

@app.post("/api/auth/login", response_model=TokenResponse)
def login(req: LoginRequest):
    if req.email == "analyst@fraudhive.com" and req.password == "password":
        return TokenResponse(
            access_token="mock-jwt-token-12345",
            token_type="Bearer",
            user_email="analyst@fraudhive.com",
            user_name="Lead Analyst"
        )
    raise HTTPException(status_code=401, detail="Invalid username or password")

@app.post("/api/simulation/pause")
def pause_simulation():
    global SIMULATION_ACTIVE
    SIMULATION_ACTIVE = False
    return {"status": "paused"}

@app.post("/api/simulation/resume")
def resume_simulation():
    global SIMULATION_ACTIVE
    SIMULATION_ACTIVE = True
    return {"status": "active"}

@app.get("/api/dashboard", response_model=DashboardMetricsResponse)
def get_dashboard_metrics(db: Session = Depends(get_db)):
    # Totals
    total_txns = db.query(Transaction).count()
    suspicious_txns = db.query(Transaction).filter(Transaction.risk_score >= 0.5).count()
    active_invs = db.query(Investigation).filter(Investigation.status != "COMPLETED").count()
    detected_rings = db.query(FraudRing).count()
    
    # Financial indicators
    exposure = db.query(func.sum(FraudRing.potential_exposure)).scalar() or 0.0
    prevented = db.query(func.sum(Countermeasure.estimated_impact)).filter(Countermeasure.status == "EXECUTED").scalar() or 0.0
    
    # High risk account metric
    high_risk_accs = db.query(Account).filter(Account.status.in_(["FROZEN", "UNDER_INVESTIGATION"])).count()
    
    # Critical alerts count
    crit_alerts = db.query(Transaction).filter(Transaction.risk_score >= 0.85).count()

    # Risk overview count
    low_cnt = db.query(Transaction).filter(Transaction.risk_score < 0.25).count()
    med_cnt = db.query(Transaction).filter((Transaction.risk_score >= 0.25) & (Transaction.risk_score < 0.5)).count()
    high_cnt = db.query(Transaction).filter((Transaction.risk_score >= 0.5) & (Transaction.risk_score < 0.85)).count()
    crit_cnt = db.query(Transaction).filter(Transaction.risk_score >= 0.85).count()

    # Get recent threat logs
    recent_suspicious = db.query(Transaction).filter(Transaction.risk_score >= 0.5).order_by(Transaction.timestamp.desc()).limit(15).all()
    threat_feed = []
    for t in recent_suspicious:
        acc = db.query(Account).filter(Account.id == t.source_account_id).first()
        name = acc.customer_name if acc else "Unknown"
        
        severity = "LOW"
        if t.risk_score >= 0.85:
            severity = "CRITICAL"
        elif t.risk_score >= 0.65:
            severity = "HIGH"
        elif t.risk_score >= 0.40:
            severity = "MEDIUM"

        threat_feed.append({
            "timestamp": t.timestamp,
            "severity": severity,
            "entity": t.source_account_id,
            "description": f"Anomalous transaction of ₹{t.amount:,.2f} at merchant {t.merchant_id or 'P2P'}. Risk: {t.risk_score*100:.1f}%. ({name})",
            "status": "Active" if t.status == "FLAGGED" else "Investigating"
        })

    # Active agent indicators
    agent_status = {
        "DetectionAgent": "IDLE",
        "IdentityAgent": "IDLE",
        "GraphAgent": "IDLE",
        "IntelligenceAgent": "IDLE",
        "CountermeasureAgent": "IDLE"
    }
    # Check if any investigation is currently running
    active_inv = db.query(Investigation).filter(Investigation.status == "RUNNING").first()
    if active_inv:
        # Get latest event
        latest_event = db.query(AgentEvent).filter(AgentEvent.investigation_id == active_inv.id).order_by(AgentEvent.id.desc()).first()
        if latest_event:
            agent_status[latest_event.agent_name] = latest_event.status

    return DashboardMetricsResponse(
        total_transactions=total_txns,
        transactions_analyzed=total_txns,
        suspicious_transactions=suspicious_txns,
        active_investigations=active_invs,
        fraud_rings_detected=detected_rings,
        potential_financial_exposure=float(exposure),
        fraud_prevented=float(prevented),
        high_risk_accounts=high_risk_accs,
        critical_alerts=crit_alerts,
        risk_distribution={
            "Low": low_cnt,
            "Medium": med_cnt,
            "High": high_cnt,
            "Critical": crit_cnt
        },
        threat_feed=threat_feed,
        agent_status=agent_status
    )

@app.get("/api/transactions", response_model=List[TransactionResponse])
def list_transactions(limit: int = 50, db: Session = Depends(get_db)):
    txns = db.query(Transaction).order_by(Transaction.timestamp.desc()).limit(limit).all()
    return txns

@app.get("/api/transactions/{id}", response_model=TransactionResponse)
def get_transaction(id: str, db: Session = Depends(get_db)):
    txn = db.query(Transaction).filter(Transaction.id == id).first()
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return txn

@app.get("/api/investigations", response_model=List[InvestigationResponse])
def list_investigations(db: Session = Depends(get_db)):
    return db.query(Investigation).order_by(Investigation.created_at.desc()).all()

@app.get("/api/investigations/{id}", response_model=InvestigationDetailResponse)
def get_investigation(id: str, db: Session = Depends(get_db)):
    inv = db.query(Investigation).filter(Investigation.id == id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")
        
    evidence = db.query(InvestigationEvidence).filter(InvestigationEvidence.investigation_id == id).all()
    events = db.query(AgentEvent).filter(AgentEvent.investigation_id == id).all()
    cms = db.query(Countermeasure).filter(Countermeasure.investigation_id == id).all()
    ring = db.query(FraudRing).filter(FraudRing.id == inv.fraud_ring_id).first() if inv.fraud_ring_id else None

    return InvestigationDetailResponse(
        id=inv.id,
        fraud_ring_id=inv.fraud_ring_id,
        risk_score=inv.risk_score,
        potential_exposure=inv.potential_exposure,
        status=inv.status,
        human_decision=inv.human_decision,
        override_details=inv.override_details,
        created_at=inv.created_at,
        evidence=evidence,
        agent_events=events,
        countermeasures=cms,
        fraud_ring=ring
    )

@app.post("/api/investigations")
def create_investigation(fraud_ring_id: str, db: Session = Depends(get_db)):
    ring = db.query(FraudRing).filter(FraudRing.id == fraud_ring_id).first()
    if not ring:
        raise HTTPException(status_code=404, detail="Fraud ring not found")
        
    inv_id = f"INV-{fraud_ring_id.split('-')[1]}"
    
    # Check if investigation already exists
    existing = db.query(Investigation).filter(Investigation.id == inv_id).first()
    if existing:
        return existing

    inv = Investigation(
        id=inv_id,
        fraud_ring_id=ring.id,
        risk_score=ring.risk_score,
        potential_exposure=ring.potential_exposure,
        status="PENDING",
        human_decision="PENDING",
        override_details={}
    )
    db.add(inv)
    db.commit()
    db.refresh(inv)
    return inv

AGENT_PIPELINE = [
    "DetectionAgent",
    "IdentityAgent",
    "GraphAgent",
    "IntelligenceAgent",
    "CountermeasureAgent",
]

# --- ASYNC AGENT WORKFLOW RUNNER ---
async def run_agent_workflow_task(inv_id: str, db_url: str):
    """Executes the LangGraph 5-agent pipeline and emits WebSocket events from actual node lifecycle."""
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    local_engine = create_engine(db_url)
    SessionClass = sessionmaker(bind=local_engine)
    db: Session = SessionClass()

    try:
        inv = db.query(Investigation).filter(Investigation.id == inv_id).first()
        if not inv:
            return

        inv.status = "RUNNING"
        db.commit()
        await manager.broadcast_investigation(inv_id, {"type": "investigation_start"})

        state = {
            "investigation_id": inv_id,
            "status": "START",
            "suspicious_transactions": [],
            "entities": [],
            "relationships": [],
            "evidence": [],
            "risk_score": inv.risk_score,
            "fraud_ring_id": inv.fraud_ring_id,
            "agent_events": [],
            "recommendations": [],
            "human_decision": "PENDING",
        }

        await manager.broadcast_investigation(inv_id, {"type": "agent_start", "agent": AGENT_PIPELINE[0]})

        final_state = state
        for event in investigation_graph.stream(state, config={"configurable": {"db": db}}):
            for node_name, node_state in event.items():
                final_state = node_state
                latest_event = (
                    db.query(AgentEvent)
                    .filter(AgentEvent.investigation_id == inv_id, AgentEvent.agent_name == node_name)
                    .order_by(AgentEvent.id.desc())
                    .first()
                )
                await manager.broadcast_investigation(
                    inv_id,
                    {
                        "type": "agent_complete",
                        "agent": node_name,
                        "message": latest_event.message if latest_event else f"{node_name} completed.",
                        "status": latest_event.status if latest_event else "COMPLETED",
                    },
                )

                next_idx = AGENT_PIPELINE.index(node_name) + 1 if node_name in AGENT_PIPELINE else len(AGENT_PIPELINE)
                if next_idx < len(AGENT_PIPELINE):
                    await manager.broadcast_investigation(
                        inv_id,
                        {"type": "agent_start", "agent": AGENT_PIPELINE[next_idx]},
                    )

        inv = db.query(Investigation).filter(Investigation.id == inv_id).first()
        inv.status = "COMPLETED"
        inv.risk_score = final_state.get("risk_score", inv.risk_score)
        db.commit()

        await manager.broadcast_investigation(
            inv_id,
            {
                "type": "investigation_complete",
                "data": {
                    "risk_score": inv.risk_score,
                    "status": inv.status,
                    "countermeasures_count": len(final_state.get("recommendations", [])),
                },
            },
        )

    except Exception as e:
        print(f"[AGENTS] Error running background investigation: {e}")
        await manager.broadcast_investigation(inv_id, {"type": "investigation_failed", "error": str(e)})
        inv = db.query(Investigation).filter(Investigation.id == inv_id).first()
        if inv:
            inv.status = "PENDING"
            db.commit()
    finally:
        db.close()

@app.post("/api/investigations/{id}/run")
def run_investigation(id: str, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    inv = db.query(Investigation).filter(Investigation.id == id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")
        
    if inv.status == "RUNNING":
        return {"status": "already running"}
        
    # Clear previous agent events, evidence and countermeasures so we run fresh
    db.query(AgentEvent).filter(AgentEvent.investigation_id == id).delete()
    db.query(InvestigationEvidence).filter(InvestigationEvidence.investigation_id == id).delete()
    db.query(Countermeasure).filter(Countermeasure.investigation_id == id).delete()
    
    inv.status = "RUNNING"
    inv.human_decision = "PENDING"
    db.commit()

    # Pass the database url so the thread can create its own local sessions safely
    background_tasks.add_task(run_agent_workflow_task, id, str(engine.url))
    return {"status": "started"}

@app.post("/api/countermeasures/{id}/approve")
def approve_countermeasures(id: str, req: CountermeasureApprovalRequest, db: Session = Depends(get_db)):
    inv = db.query(Investigation).filter(Investigation.id == id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")

    # Update countermeasures statuses
    approved_cms = db.query(Countermeasure).filter(Countermeasure.id.in_(req.approved_action_ids)).all()
    for cm in approved_cms:
        cm.status = "APPROVED"
        # Execute action (e.g. freeze account)
        if cm.action == "FREEZE_ACCOUNT":
            acc = db.query(Account).filter(Account.id == cm.entity_id).first()
            if acc:
                acc.status = "FROZEN"
        elif cm.action == "BLOCK_DEVICE":
            dev = db.query(Device).filter(Device.id == cm.entity_id).first()
            if dev:
                dev.status = "BLOCKED"
        cm.status = "EXECUTED"

    rejected_cms = db.query(Countermeasure).filter(Countermeasure.id.in_(req.rejected_action_ids)).all()
    for cm in rejected_cms:
        cm.status = "REJECTED"

    # Set final decision state
    is_modified = len(req.rejected_action_ids) > 0 and len(req.approved_action_ids) > 0
    if is_modified:
        inv.human_decision = "MODIFIED"
    elif len(req.approved_action_ids) > 0:
        inv.human_decision = "APPROVED"
    else:
        inv.human_decision = "REJECTED"
        
    inv.override_details = {
        "approved_count": len(req.approved_action_ids),
        "rejected_count": len(req.rejected_action_ids),
        "override_timestamp": datetime.utcnow().isoformat()
    }
    
    # Recalculate risk exposure post-mitigation (if approved, drop the risk score significantly)
    if inv.human_decision in ["APPROVED", "MODIFIED"]:
        # If frozen, remaining exposure drops
        inv.risk_score = 0.214  # Risk drops from 96.8% -> 21.4%!

    db.commit()
    return {"status": "countermeasures_processed", "decision": inv.human_decision, "risk_score": inv.risk_score}

@app.post("/api/countermeasures/{id}/reject")
def reject_all_countermeasures(id: str, db: Session = Depends(get_db)):
    inv = db.query(Investigation).filter(Investigation.id == id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")
        
    cms = db.query(Countermeasure).filter(Countermeasure.investigation_id == id).all()
    for cm in cms:
        cm.status = "REJECTED"
        
    inv.human_decision = "REJECTED"
    db.commit()
    return {"status": "all_rejected"}

@app.get("/api/reports/{id}/pdf")
def get_report_pdf(id: str, db: Session = Depends(get_db)):
    try:
        pdf_buffer = generate_investigation_pdf(db, id)
        return StreamingResponse(
            pdf_buffer, 
            media_type="application/pdf", 
            headers={"Content-Disposition": f"attachment;filename=FRAUDHIVE_REPORT_{id}.pdf"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/fraud-rings", response_model=List[FraudRingResponse])
def get_fraud_rings(db: Session = Depends(get_db)):
    return db.query(FraudRing).order_by(FraudRing.risk_score.desc()).all()

@app.get("/api/fraud-rings/{id}", response_model=FraudRingDetailResponse)
def get_fraud_ring(id: str, db: Session = Depends(get_db)):
    ring = db.query(FraudRing).filter(FraudRing.id == id).first()
    if not ring:
        raise HTTPException(status_code=404, detail="Fraud ring not found")
    return ring

@app.get("/api/fraud-rings/{id}/expand")
def get_expanded_ring(id: str, db: Session = Depends(get_db)):
    ring = db.query(FraudRing).filter(FraudRing.id == id).first()
    if not ring:
        raise HTTPException(status_code=404, detail="Fraud ring not found")
        
    # Gather core members
    member_ids = [m.entity_id for m in ring.members]
    
    analyser = GraphAnalyser(db)
    expanded = analyser.get_expanded_subgraph(member_ids)
    return expanded

@app.get("/api/fraud-rings/{id}/explain")
def explain_fraud_ring(id: str, db: Session = Depends(get_db)):
    ring = db.query(FraudRing).filter(FraudRing.id == id).first()
    if not ring:
        raise HTTPException(status_code=404, detail="Fraud ring not found")

    member_ids = [m.entity_id for m in ring.members]
    accounts = [m for m in ring.members if m.entity_type == "ACCOUNT"]
    devices = [m for m in ring.members if m.entity_type == "DEVICE"]
    ips = [m for m in ring.members if m.entity_type == "IP_ADDRESS"]
    merchants = [m for m in ring.members if m.entity_type == "MERCHANT"]

    account_ids = [m.entity_id for m in accounts]
    txn_query = db.query(Transaction).filter(Transaction.source_account_id.in_(account_ids)) if account_ids else []
    txns = txn_query.all() if account_ids else []

    burst_hours = 0
    if len(txns) >= 2:
        timestamps = sorted(t.timestamp for t in txns)
        burst_hours = max(1, int((timestamps[-1] - timestamps[0]).total_seconds() / 3600))

    why_flagged = []
    if len(accounts) >= 2 and len(devices) >= 1:
        why_flagged.append(f"{len(accounts)} accounts connected through {len(devices)} shared device(s)")
    if len(accounts) >= 2 and len(ips) >= 1:
        why_flagged.append(f"{len(ips)} IP address(es) linked to {len(accounts)} accounts")
    if len(txns) >= 5:
        why_flagged.append(f"{len(txns)} transactions occurred in a {burst_hours}-hour burst")
    if ring.evidence_summary:
        why_flagged.append(ring.evidence_summary)

    analyser = GraphAnalyser(db)
    detected = [r for r in analyser.detect_fraud_rings() if r["id"] == id or any(mid in r.get("members", []) for mid in member_ids)]
    pattern = "COORDINATED FRAUD RING"
    if detected:
        pattern = detected[0].get("name", pattern).upper()
        why_flagged.extend(detected[0].get("evidence", []))

    countermeasures = db.query(Countermeasure).join(Investigation).filter(Investigation.fraud_ring_id == id).all()
    inv = db.query(Investigation).filter(Investigation.fraud_ring_id == id).first()
    evidence_items = []
    if inv:
        for ev in db.query(InvestigationEvidence).filter(InvestigationEvidence.investigation_id == inv.id).all():
            evidence_items.append({
                "id": ev.id,
                "agent_name": ev.agent_name,
                "finding": ev.finding,
                "confidence": ev.confidence,
                "explanation": ev.evidence_text,
                "entities": ev.entities or [],
                "timestamp": ev.created_at.isoformat(),
            })

    # Structured analyst-friendly evidence categories
    structured_evidence = []
    if len(devices) >= 1 and len(accounts) >= 2:
        structured_evidence.append({
            "type": "SHARED_DEVICE",
            "severity": "HIGH",
            "explanation": f"{len(accounts)} accounts share {len(devices)} device fingerprint(s), indicating coordinated infrastructure reuse.",
            "entities": [m.entity_id for m in devices] + [m.entity_id for m in accounts],
        })
    if len(ips) >= 1 and len(accounts) >= 2:
        structured_evidence.append({
            "type": "SHARED_IP",
            "severity": "HIGH",
            "explanation": f"{len(ips)} IP address(es) linked to {len(accounts)} accounts within the same cluster.",
            "entities": [m.entity_id for m in ips] + [m.entity_id for m in accounts],
        })
    if len(txns) >= 5:
        structured_evidence.append({
            "type": "VELOCITY_ANOMALY",
            "severity": "CRITICAL",
            "explanation": f"{len(txns)} transactions occurred in a {burst_hours}-hour coordinated burst.",
            "entities": list(set([t.id for t in txns if t.risk_score >= 0.5] + account_ids)),
        })
    flagged_amounts = [t for t in txns if t.amount > 50000]
    if flagged_amounts:
        structured_evidence.append({
            "type": "AMOUNT_ANOMALY",
            "severity": "HIGH",
            "explanation": f"{len(flagged_amounts)} high-value transactions deviate significantly from typical account behavior.",
            "entities": list(set([t.source_account_id for t in flagged_amounts] + [t.id for t in flagged_amounts])),
        })
    if detected and detected[0].get("evidence"):
        for item in detected[0]["evidence"]:
            if "Circular" in item or "circular" in item:
                structured_evidence.append({
                    "type": "CIRCULAR_FLOW",
                    "severity": "CRITICAL",
                    "explanation": item,
                    "entities": member_ids,
                })

    return {
        "id": ring.id,
        "name": ring.name,
        "risk_score": ring.risk_score,
        "potential_exposure": ring.potential_exposure,
        "accounts_count": len(accounts),
        "shared_devices": len(devices),
        "shared_ips": len(ips),
        "merchants_count": len(merchants),
        "transactions_count": len(txns),
        "why_flagged": list(dict.fromkeys(why_flagged)),
        "detected_pattern": pattern,
        "confidence": round(ring.risk_score * 100, 1),
        "structured_evidence": structured_evidence,
        "agent_evidence": evidence_items,
        "recommended_actions": [
            {
                "id": cm.id,
                "action": cm.action,
                "entity_id": cm.entity_id,
                "confidence": cm.confidence,
                "status": cm.status,
                "reason": cm.reason,
            }
            for cm in countermeasures
        ],
    }

@app.get("/api/investigations/{id}/timeline")
def get_investigation_timeline(id: str, db: Session = Depends(get_db)):
    inv = db.query(Investigation).filter(Investigation.id == id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")

    events = []
    ring = db.query(FraudRing).filter(FraudRing.id == inv.fraud_ring_id).first() if inv.fraud_ring_id else None
    member_ids = [m.entity_id for m in ring.members] if ring else []
    account_ids = [m.entity_id for m in ring.members if m.entity_type == "ACCOUNT"] if ring else []

    for acc_id in account_ids:
        acc = db.query(Account).filter(Account.id == acc_id).first()
        if acc:
            events.append({
                "id": f"acc-create-{acc_id}",
                "timestamp": acc.created_at.isoformat(),
                "category": "account",
                "title": "Account Created",
                "description": f"Account {acc_id} ({acc.customer_name}) registered.",
                "entities": [acc_id],
                "severity": "low",
            })

    if ring:
        for m in ring.members:
            if m.entity_type == "DEVICE":
                dev = db.query(Device).filter(Device.id == m.entity_id).first()
                events.append({
                    "id": f"dev-assoc-{m.entity_id}",
                    "timestamp": (dev.created_at if dev else ring.created_at).isoformat(),
                    "category": "device",
                    "title": "Device Association",
                    "description": f"Device {m.entity_id} linked to fraud ring cluster.",
                    "entities": [m.entity_id],
                    "severity": "medium",
                })
            elif m.entity_type == "IP_ADDRESS":
                ip = db.query(IPAddress).filter(IPAddress.id == m.entity_id).first()
                events.append({
                    "id": f"ip-assoc-{m.entity_id}",
                    "timestamp": (ip.created_at if ip else ring.created_at).isoformat(),
                    "category": "ip",
                    "title": "IP Association",
                    "description": f"IP {m.entity_id} ({ip.ip_address if ip else 'unknown'}) linked to cluster.",
                    "entities": [m.entity_id],
                    "severity": "medium",
                })

    if account_ids:
        txns = (
            db.query(Transaction)
            .filter(Transaction.source_account_id.in_(account_ids))
            .order_by(Transaction.timestamp.asc())
            .all()
        )
        for t in txns:
            sev = "critical" if t.risk_score >= 0.85 else "high" if t.risk_score >= 0.5 else "medium" if t.status == "FLAGGED" else "low"
            ents = [t.id, t.source_account_id]
            if t.device_id:
                ents.append(t.device_id)
            if t.ip_address_id:
                ents.append(t.ip_address_id)
            if t.merchant_id:
                ents.append(t.merchant_id)
            if t.beneficiary_id:
                ents.append(t.beneficiary_id)
            events.append({
                "id": f"txn-{t.id}",
                "timestamp": t.timestamp.isoformat(),
                "category": "transaction",
                "title": "Suspicious Transaction" if t.status == "FLAGGED" else "Transaction",
                "description": f"₹{t.amount:,.2f} from {t.source_account_id} — Risk {t.risk_score*100:.1f}%",
                "entities": ents,
                "severity": sev,
                "amount": t.amount,
                "risk_score": t.risk_score,
            })

    events.append({
        "id": f"inv-start-{inv.id}",
        "timestamp": inv.created_at.isoformat(),
        "category": "investigation",
        "title": "Investigation Opened",
        "description": f"Investigation {inv.id} opened for ring {inv.fraud_ring_id}.",
        "entities": [inv.id] + member_ids,
        "severity": "high",
    })

    if ring:
        events.append({
            "id": f"ring-detect-{ring.id}",
            "timestamp": ring.created_at.isoformat(),
            "category": "detection",
            "title": "Fraud Ring Detected",
            "description": ring.evidence_summary or f"Ring {ring.name} flagged at {ring.risk_score*100:.1f}% confidence.",
            "entities": member_ids,
            "severity": "critical",
        })

    for ae in db.query(AgentEvent).filter(AgentEvent.investigation_id == id).order_by(AgentEvent.timestamp.asc()).all():
        events.append({
            "id": f"agent-{ae.id}",
            "timestamp": ae.timestamp.isoformat(),
            "category": "agent",
            "title": f"{ae.agent_name}: {ae.status}",
            "description": ae.message,
            "entities": member_ids,
            "severity": "medium" if ae.status == "ANALYZING" else "low",
            "agent_name": ae.agent_name,
        })

    for ev in db.query(InvestigationEvidence).filter(InvestigationEvidence.investigation_id == id).all():
        events.append({
            "id": f"evidence-{ev.id}",
            "timestamp": ev.created_at.isoformat(),
            "category": "evidence",
            "title": f"{ev.agent_name} Finding",
            "description": ev.finding,
            "entities": ev.entities or [],
            "severity": "high" if ev.confidence >= 90 else "medium",
        })

    for cm in db.query(Countermeasure).filter(Countermeasure.investigation_id == id).all():
        events.append({
            "id": f"cm-{cm.id}",
            "timestamp": cm.created_at.isoformat(),
            "category": "countermeasure",
            "title": f"Recommended: {cm.action.replace('_', ' ')}",
            "description": cm.reason,
            "entities": [cm.entity_id],
            "severity": "critical" if cm.confidence >= 95 else "high",
            "status": cm.status,
        })

    if inv.human_decision != "PENDING":
        events.append({
            "id": f"approval-{inv.id}",
            "timestamp": (inv.override_details or {}).get("override_timestamp", inv.created_at.isoformat()),
            "category": "approval",
            "title": f"Human Decision: {inv.human_decision}",
            "description": f"Analyst {inv.human_decision.lower()} countermeasure recommendations.",
            "entities": [inv.id],
            "severity": "low",
        })

    events.sort(key=lambda e: e["timestamp"])
    return {"investigation_id": id, "events": events, "total": len(events)}

# --- WEBSOCKETS ---

@app.websocket("/ws/investigations/{id}")
async def websocket_investigation(websocket: WebSocket, id: str):
    await manager.connect_investigation(id, websocket)
    try:
        while True:
            # We just keep the connection open. Background thread will push updates.
            data = await websocket.receive_text()
            # If front-end pinged, respond
            await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        manager.disconnect_investigation(id, websocket)

@app.websocket("/ws/threat-feed")
async def websocket_threat_feed(websocket: WebSocket):
    await manager.connect_threat_feed(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        manager.disconnect_threat_feed(websocket)
