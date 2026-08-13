from typing import TypedDict, List, Dict, Any, Optional
from langgraph.graph import StateGraph, END
from .agents import (
    run_detection_agent,
    run_identity_agent,
    run_graph_agent,
    run_intelligence_agent,
    run_countermeasure_agent
)

class InvestigationState(TypedDict):
    investigation_id: str
    status: str
    suspicious_transactions: List[Dict[str, Any]]
    entities: List[Dict[str, Any]]
    relationships: List[Dict[str, Any]]
    evidence: List[Dict[str, Any]]
    risk_score: float
    fraud_ring_id: Optional[str]
    agent_events: List[Dict[str, Any]]
    recommendations: List[Dict[str, Any]]
    human_decision: Optional[str]

# Define wrapper nodes to extract db from LangGraph config
def detection_node(state: dict, config: dict) -> dict:
    db = config["configurable"]["db"]
    return run_detection_agent(state, db)

def identity_node(state: dict, config: dict) -> dict:
    db = config["configurable"]["db"]
    return run_identity_agent(state, db)

def graph_node(state: dict, config: dict) -> dict:
    db = config["configurable"]["db"]
    return run_graph_agent(state, db)

def intelligence_node(state: dict, config: dict) -> dict:
    db = config["configurable"]["db"]
    return run_intelligence_agent(state, db)

def countermeasure_node(state: dict, config: dict) -> dict:
    db = config["configurable"]["db"]
    return run_countermeasure_agent(state, db)

def build_workflow() -> StateGraph:
    """Builds and compiles the 5-agent LangGraph workflow."""
    workflow = StateGraph(InvestigationState)

    # 1. Add agent nodes
    workflow.add_node("DetectionAgent", detection_node)
    workflow.add_node("IdentityAgent", identity_node)
    workflow.add_node("GraphAgent", graph_node)
    workflow.add_node("IntelligenceAgent", intelligence_node)
    workflow.add_node("CountermeasureAgent", countermeasure_node)

    # 2. Set flow connections (Linear Pipeline)
    workflow.set_entry_point("DetectionAgent")
    workflow.add_edge("DetectionAgent", "IdentityAgent")
    workflow.add_edge("IdentityAgent", "GraphAgent")
    workflow.add_edge("GraphAgent", "IntelligenceAgent")
    workflow.add_edge("IntelligenceAgent", "CountermeasureAgent")
    workflow.add_edge("CountermeasureAgent", END)

    return workflow.compile()

# Global compiled graph instance
investigation_graph = build_workflow()
