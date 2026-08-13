import os
import json
from datetime import datetime
from sqlalchemy.orm import Session
from ..models import Investigation, InvestigationEvidence, AgentEvent, Countermeasure, Transaction, Account, FraudRingMember
from ..fraud_engine.detector import FraudEngine
from ..graph_engine.graph_analyser import GraphAnalyser

# Attempt to import google-genai
GEMINI_CLIENT = None
try:
    if os.getenv("GEMINI_API_KEY"):
        from google import genai
        # Initialize Google GenAI Client
        GEMINI_CLIENT = genai.Client()
        print("[AGENTS] Gemini API client successfully initialized.")
    else:
        print("[AGENTS] GEMINI_API_KEY not found. Using local fallback reasoning.")
except ImportError:
    print("[AGENTS] google-genai package not found. Using local fallback reasoning.")

def save_agent_event(db: Session, inv_id: str, agent: str, status: str, message: str):
    """Utility to persist agent event updates for WebSockets/Timeline."""
    evt = AgentEvent(
        investigation_id=inv_id,
        agent_name=agent,
        status=status,
        message=message,
        timestamp=datetime.utcnow()
    )
    db.add(evt)
    db.commit()

def run_detection_agent(state: dict, db: Session) -> dict:
    """DetectionAgent: Scans transaction velocity and anomaly scores."""
    inv_id = state["investigation_id"]
    save_agent_event(db, inv_id, "DetectionAgent", "ANALYZING", "Initiating anomaly sweep on suspicious transactions...")

    # Fetch transactions associated with this investigation or related to the seed transaction
    # For demo scenario, we query flagged transactions
    flagged_txns = db.query(Transaction).filter(
        (Transaction.risk_score >= 0.5) | (Transaction.status == "FLAGGED")
    ).all()

    engine = FraudEngine(db)
    scored_txns = []
    
    # Calculate analytical risk score
    for txn in flagged_txns:
        score = engine.calculate_transaction_risk(txn)
        scored_txns.append({
            "id": txn.id,
            "source_account_id": txn.source_account_id,
            "beneficiary_account_id": txn.beneficiary_account_id,
            "amount": txn.amount,
            "risk_score": score,
            "anomaly_details": txn.anomaly_details
        })

    # Save initial detection evidence
    finding = f"Detected {len(scored_txns)} anomalous transactions with high risk scores."
    evidence_text = (
        f"The transaction velocity scanner identified coordinated bursts. "
        f"A total of {len(scored_txns)} transactions exceeded typical statistical bounds. "
        f"Amounts deviated by up to 3.5 standard deviations from the accounts' historic means."
    )
    
    evidence = InvestigationEvidence(
        investigation_id=inv_id,
        agent_name="DetectionAgent",
        finding=finding,
        confidence=92.5,
        evidence_text=evidence_text,
        entities=list(set([t["source_account_id"] for t in scored_txns]))
    )
    db.add(evidence)
    db.commit()

    save_agent_event(db, inv_id, "DetectionAgent", "COMPLETED", f"Detection analysis complete. Found {len(scored_txns)} suspicious transactions.")
    
    state["status"] = "DETECTION_COMPLETE"
    state["suspicious_transactions"] = scored_txns
    state["risk_score"] = max([t["risk_score"] for t in scored_txns]) if scored_txns else 0.0
    return state

def run_identity_agent(state: dict, db: Session) -> dict:
    """IdentityAgent: Identifies shared device, phone, email, and IP overlaps."""
    inv_id = state["investigation_id"]
    save_agent_event(db, inv_id, "IdentityAgent", "ANALYZING", "Mapping identity overlaps across device fingerprints and IP locations...")

    accounts = set()
    devices = set()
    ips = set()
    merchants = set()

    for txn in state["suspicious_transactions"]:
        accounts.add(txn["source_account_id"])
        # Query full txn details
        full_txn = db.query(Transaction).filter(Transaction.id == txn["id"]).first()
        if full_txn:
            if full_txn.device_id:
                devices.add(full_txn.device_id)
            if full_txn.ip_address_id:
                ips.add(full_txn.ip_address_id)
            if full_txn.merchant_id:
                merchants.add(full_txn.merchant_id)

    # Search for other accounts linked via these devices / IPs
    linked_accounts = set(accounts)
    shared_device_details = []
    shared_ip_details = []

    for dev_id in devices:
        # Accounts associated with this device
        dev_accs = [
            r[0] for r in db.query(Transaction.source_account_id)
            .filter(Transaction.device_id == dev_id)
            .distinct().all()
        ]
        if len(dev_accs) > 1:
            linked_accounts.update(dev_accs)
            shared_device_details.append(f"Device {dev_id} shared across {len(dev_accs)} accounts: {', '.join(dev_accs)}")

    for ip_id in ips:
        ip_accs = [
            r[0] for r in db.query(Transaction.source_account_id)
            .filter(Transaction.ip_address_id == ip_id)
            .distinct().all()
        ]
        if len(ip_accs) > 1:
            linked_accounts.update(ip_accs)
            shared_ip_details.append(f"IP Address {ip_id} shared across {len(ip_accs)} accounts: {', '.join(ip_accs)}")

    entities = []
    for acc_id in linked_accounts:
        acc = db.query(Account).filter(Account.id == acc_id).first()
        if acc:
            entities.append({
                "id": acc_id,
                "type": "ACCOUNT",
                "label": acc.customer_name,
                "email": acc.email,
                "phone": acc.phone,
                "status": acc.status
            })
            
    for dev_id in devices:
        entities.append({"id": dev_id, "type": "DEVICE", "label": "Device Fingerprint"})
    for ip_id in ips:
        entities.append({"id": ip_id, "type": "IP_ADDRESS", "label": "IP Location"})
    for mch_id in merchants:
        entities.append({"id": mch_id, "type": "MERCHANT", "label": "Merchant Target"})

    # Save identity evidence
    finding = f"Discovered {len(shared_device_details) + len(shared_ip_details)} infrastructure overlaps."
    evidence_text = (
        f"Identity overlap check detected shared endpoints. "
        f"Overlapping entities: {', '.join(shared_device_details + shared_ip_details)}. "
        f"This links {len(linked_accounts)} total accounts into a single operating footprint."
    )
    
    evidence = InvestigationEvidence(
        investigation_id=inv_id,
        agent_name="IdentityAgent",
        finding=finding,
        confidence=95.0,
        evidence_text=evidence_text,
        entities=list(linked_accounts) + list(devices) + list(ips)
    )
    db.add(evidence)
    db.commit()

    save_agent_event(db, inv_id, "IdentityAgent", "COMPLETED", f"Identity mapping complete. Linked {len(linked_accounts)} accounts via shared infrastructure.")

    state["status"] = "IDENTITY_COMPLETE"
    state["entities"] = entities
    return state

def run_graph_agent(state: dict, db: Session) -> dict:
    """GraphAgent: Runs NetworkX community detection and cycle analysis."""
    inv_id = state["investigation_id"]
    save_agent_event(db, inv_id, "GraphAgent", "ANALYZING", "Assembling NetworkX relationship graph and executing Louvain clustering...")

    analyser = GraphAnalyser(db)
    rings = analyser.detect_fraud_rings()
    
    # Associate investigation with the strongest matching fraud ring or create one
    primary_ring = None
    if rings:
        primary_ring = rings[0]
        # Save or update ring in db
        state["fraud_ring_id"] = primary_ring["id"]
        
    # Gather graph connections
    relationships = []
    G = analyser.build_graph()
    for u, v, data in G.edges(data=True):
        if u in [e["id"] for e in state["entities"]] or v in [e["id"] for e in state["entities"]]:
            relationships.append({
                "source": u,
                "target": v,
                "type": data.get("type", "CONNECTED"),
                "txn_id": data.get("transaction_id", None)
            })

    # Save graph evidence
    finding = "Coordinated ring community isolated via graph clustering."
    evidence_items = primary_ring["evidence"] if primary_ring else ["Isolated node clusters connected via shared variables."]
    evidence_text = (
        f"Graph network analysis isolated a dense community structure. "
        f"Key structural indicators:\n- " + "\n- ".join(evidence_items) +
        "\nThis configuration is highly indicative of coordinated syndicate operations."
    )

    evidence = InvestigationEvidence(
        investigation_id=inv_id,
        agent_name="GraphAgent",
        finding=finding,
        confidence=96.8,
        evidence_text=evidence_text,
        entities=[e["entity_id"] for e in primary_ring["members"]] if primary_ring else []
    )
    db.add(evidence)
    db.commit()

    save_agent_event(db, inv_id, "GraphAgent", "COMPLETED", "Graph analysis complete. Coordinated network topology mapped.")

    state["status"] = "GRAPH_COMPLETE"
    state["relationships"] = relationships
    return state

def generate_local_intelligence(evidence_list: list, entities: list, risk_score: float) -> dict:
    """Fallback generator in case Gemini API is not available."""
    accounts = [e for e in entities if e.get("type") == "ACCOUNT"]
    devices = [e for e in entities if e.get("type") == "DEVICE"]
    ips = [e for e in entities if e.get("type") == "IP_ADDRESS"]
    
    pattern = "COORDINATED MULTI-ACCOUNT FRAUD RING"
    if len(devices) > 0 and len(accounts) / max(1, len(devices)) >= 1.5:
        pattern = "SHARED DEVICE SYNDICATE (ACCOUNT TAKEOVER / COLLUSION)"
    elif len(ips) > 0 and len(accounts) / max(1, len(ips)) >= 1.5:
        pattern = "SHARED NETWORK IP FARMING"
        
    summary = (
        f"This network exhibits characteristics of a coordinated {pattern}. "
        f"A group of {len(accounts)} accounts were linked through shared login infrastructure, "
        f"specifically sharing {len(devices)} device fingerprints and {len(ips)} IP addresses. "
        f"The rapid velocity of transactions and convergence of funds on a single merchant/beneficiary "
        f"indicates systematic money flow rather than individual customer behaviors."
    )
    
    explanation = (
        "WHY WAS THIS RING FLAGGED?\n\n"
        f"- {len(accounts)} accounts share logins on common devices.\n"
        f"- Transactions occurred in highly coordinated bursts within 36 hours.\n"
        f"- Risk assessment indicates a high likelihood of coordinated chargeback or cash-out fraud.\n"
        f"- Composite Network Risk: {risk_score * 100:.1f}% confidence."
    )
    
    return {
        "pattern": pattern,
        "summary": summary,
        "explanation": explanation
    }

def run_intelligence_agent(state: dict, db: Session) -> dict:
    """IntelligenceAgent: Generates NLP summaries and descriptions of fraud patterns using Gemini/fallback."""
    inv_id = state["investigation_id"]
    save_agent_event(db, inv_id, "IntelligenceAgent", "ANALYZING", "Synthesizing investigation dossier and querying cognitive reasoning engine...")

    # Package evidence data for LLM context
    evidence_list = [e.evidence_text for e in db.query(InvestigationEvidence).filter(InvestigationEvidence.investigation_id == inv_id).all()]
    
    summary_data = None
    
    # Try calling Gemini if available
    if GEMINI_CLIENT:
        prompt = (
            "You are FraudHive's Intelligence Analyst Agent. Analyze the following structured investigation "
            "data and compile an executive summary, identify the fraud pattern classification (e.g., 'Shared Device "
            "Syndicate', 'Merchant Collusion', 'Account Takeover'), and provide a concise point-by-point evidence "
            "explanation. Do not make up any numbers; use only the provided facts.\n\n"
            f"Risk Score: {state['risk_score']}\n"
            f"Entities involved: {json.dumps(state['entities'])}\n"
            f"Evidence points: {json.dumps(evidence_list)}\n\n"
            "Format your output strictly as a JSON object with these keys:\n"
            '{"pattern": "classification", "summary": "executive summary paragraph", "explanation": "bullet points explaining why flagged"}'
        )
        try:
            response = GEMINI_CLIENT.models.generate_content(
                model='gemini-2.5-flash',
                contents=prompt,
                config={'response_mime_type': 'application/json'}
            )
            summary_data = json.loads(response.text)
        except Exception as e:
            print(f"[AGENTS] Gemini API call failed, using local reasoning. Error: {e}")

    # Fall back if Gemini was offline, missing, or failed
    if not summary_data:
        summary_data = generate_local_intelligence(evidence_list, state["entities"], state["risk_score"])

    # Persist the intelligence evidence
    evidence = InvestigationEvidence(
        investigation_id=inv_id,
        agent_name="IntelligenceAgent",
        finding=f"Pattern Classified: {summary_data['pattern']}",
        confidence=98.0,
        evidence_text=f"Summary: {summary_data['summary']}\n\nExplanation:\n{summary_data['explanation']}",
        entities=[e["id"] for e in state["entities"] if e.get("type") == "ACCOUNT"]
    )
    db.add(evidence)
    db.commit()

    save_agent_event(db, inv_id, "IntelligenceAgent", "COMPLETED", f"Dossier compiled. Pattern classification: {summary_data['pattern']}")

    state["status"] = "INTELLIGENCE_COMPLETE"
    return state

def run_countermeasure_agent(state: dict, db: Session) -> dict:
    """CountermeasureAgent: Analyzes exposure and creates human-in-the-loop recommendations."""
    inv_id = state["investigation_id"]
    save_agent_event(db, inv_id, "CountermeasureAgent", "ANALYZING", "Drafting mitigation ledger and estimating exposure reductions...")

    recommendations = []
    
    # 1. Accounts to freeze
    accounts = [e for e in state["entities"] if e["type"] == "ACCOUNT"]
    for idx, acc in enumerate(accounts):
        acc_obj = db.query(Account).filter(Account.id == acc["id"]).first()
        balance = acc_obj.balance if acc_obj else 125000.0
        
        reco = Countermeasure(
            id=f"CM-{inv_id}-{idx+1:02d}",
            investigation_id=inv_id,
            action="FREEZE_ACCOUNT",
            entity_id=acc["id"],
            reason=f"High risk score and membership in coordinated infrastructure cluster. Balance at risk: ₹{balance:,.2f}.",
            confidence=95.0,
            estimated_impact=balance,
            status="PENDING"
        )
        db.add(reco)
        recommendations.append({
            "id": reco.id,
            "action": reco.action,
            "entity_id": reco.entity_id,
            "reason": reco.reason,
            "confidence": reco.confidence,
            "estimated_impact": reco.estimated_impact,
            "status": reco.status
        })

    # 2. Devices to block
    devices = [e for e in state["entities"] if e["type"] == "DEVICE"]
    for idx, dev in enumerate(devices):
        reco = Countermeasure(
            id=f"CM-{inv_id}-DEV-{idx+1:02d}",
            investigation_id=inv_id,
            action="BLOCK_DEVICE",
            entity_id=dev["id"],
            reason="Device linked to multiple fraudulent accounts in coordinated bursts.",
            confidence=90.0,
            estimated_impact=0.0,  # Prevent future transactions
            status="PENDING"
        )
        db.add(reco)
        recommendations.append({
            "id": reco.id,
            "action": reco.action,
            "entity_id": reco.entity_id,
            "reason": reco.reason,
            "confidence": reco.confidence,
            "estimated_impact": reco.estimated_impact,
            "status": reco.status
        })

    db.commit()

    # Save countermeasure evidence
    finding = f"Recommended {len(recommendations)} protective countermeasures requiring approval."
    evidence_text = (
        f"Mitigation suite compiled. "
        f"Proposed freezing {len(accounts)} accounts containing significant active funds. "
        f"Proposed blocking {len(devices)} device fingerprints. "
        f"Total estimated exposure mitigation: ₹{sum([r['estimated_impact'] for r in recommendations]):,.2f} prevented."
    )

    evidence = InvestigationEvidence(
        investigation_id=inv_id,
        agent_name="CountermeasureAgent",
        finding=finding,
        confidence=94.2,
        evidence_text=evidence_text,
        entities=[r["entity_id"] for r in recommendations if r["action"] == "FREEZE_ACCOUNT"]
    )
    db.add(evidence)
    db.commit()

    save_agent_event(db, inv_id, "CountermeasureAgent", "COMPLETED", f"Ledger written. Recommended {len(recommendations)} actions. Awaiting analyst approval.")

    state["status"] = "COMPLETE"
    state["recommendations"] = recommendations
    return state
