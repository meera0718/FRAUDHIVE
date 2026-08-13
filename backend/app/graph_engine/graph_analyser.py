import networkx as nx
from sqlalchemy.orm import Session
from ..models import Account, Transaction, Device, IPAddress, Merchant, Beneficiary
from typing import List, Dict, Any, Tuple

class GraphAnalyser:
    def __init__(self, db: Session):
        self.db = db

    def build_graph(self) -> nx.Graph:
        """
        Builds a heterogeneous undirected graph representing relationships between
        Accounts, Devices, IP Addresses, Merchants, and Beneficiaries.
        """
        G = nx.Graph()

        # 1. Fetch and add Accounts as nodes
        accounts = self.db.query(Account).all()
        for acc in accounts:
            G.add_node(
                acc.id,
                type="ACCOUNT",
                label=acc.customer_name,
                status=acc.status,
                balance=acc.balance
            )

        # 2. Fetch and add Transactions (creating connections)
        txns = self.db.query(Transaction).all()
        for t in txns:
            # Source account is always present
            if not G.has_node(t.source_account_id):
                G.add_node(t.source_account_id, type="ACCOUNT", status="UNKNOWN")
            
            # Connect source to device
            if t.device_id:
                if not G.has_node(t.device_id):
                    # Fetch device details
                    dev = self.db.query(Device).filter(Device.id == t.device_id).first()
                    G.add_node(
                        t.device_id,
                        type="DEVICE",
                        label=f"{dev.os} ({dev.device_type})" if dev else "Device",
                        status=dev.status if dev else "ACTIVE"
                    )
                G.add_edge(t.source_account_id, t.device_id, type="SHARED_DEVICE", transaction_id=t.id)

            # Connect source to IP
            if t.ip_address_id:
                if not G.has_node(t.ip_address_id):
                    ip = self.db.query(IPAddress).filter(IPAddress.id == t.ip_address_id).first()
                    G.add_node(
                        t.ip_address_id,
                        type="IP_ADDRESS",
                        label=ip.ip_address if ip else "IP",
                        status=ip.status if ip else "ACTIVE"
                    )
                G.add_edge(t.source_account_id, t.ip_address_id, type="SHARED_IP", transaction_id=t.id)

            # Connect source to merchant
            if t.merchant_id:
                if not G.has_node(t.merchant_id):
                    merch = self.db.query(Merchant).filter(Merchant.id == t.merchant_id).first()
                    G.add_node(
                        t.merchant_id,
                        type="MERCHANT",
                        label=merch.name if merch else "Merchant",
                        status=merch.status if merch else "ACTIVE"
                    )
                G.add_edge(t.source_account_id, t.merchant_id, type="TRANSACTED_WITH", transaction_id=t.id, amount=t.amount)

            # Connect source to internal beneficiary account
            if t.beneficiary_account_id:
                if not G.has_node(t.beneficiary_account_id):
                    G.add_node(t.beneficiary_account_id, type="ACCOUNT", status="UNKNOWN")
                G.add_edge(t.source_account_id, t.beneficiary_account_id, type="TRANSFER", transaction_id=t.id, amount=t.amount)

            # Connect source to external beneficiary
            if t.beneficiary_id:
                if not G.has_node(t.beneficiary_id):
                    ben = self.db.query(Beneficiary).filter(Beneficiary.id == t.beneficiary_id).first()
                    G.add_node(
                        t.beneficiary_id,
                        type="BENEFICIARY",
                        label=ben.name if ben else "Beneficiary",
                        status="ACTIVE"
                    )
                G.add_edge(t.source_account_id, t.beneficiary_id, type="PAY_OUT", transaction_id=t.id, amount=t.amount)

        return G

    def build_directed_graph(self) -> nx.DiGraph:
        """Builds a directed cash-flow graph for finding cycles and money laundering loops."""
        DG = nx.DiGraph()
        txns = self.db.query(Transaction).all()
        for t in txns:
            # Directed edge from source to destination
            if t.beneficiary_account_id:
                DG.add_edge(t.source_account_id, t.beneficiary_account_id, amount=t.amount, timestamp=t.timestamp)
            elif t.beneficiary_id:
                DG.add_edge(t.source_account_id, t.beneficiary_id, amount=t.amount, timestamp=t.timestamp)
            elif t.merchant_id:
                DG.add_edge(t.source_account_id, t.merchant_id, amount=t.amount, timestamp=t.timestamp)
        return DG

    def detect_fraud_rings(self) -> List[Dict[str, Any]]:
        """
        Runs community detection on the relationship graph to isolate clusters of
        accounts with abnormally dense connections or high sharing of infrastructure.
        """
        G = self.build_graph()
        if G.number_of_nodes() == 0:
            return []

        # Find connected components with size >= 3 nodes (which indicates shared clusters)
        components = [c for c in nx.connected_components(G) if len(c) >= 4]
        
        detected_rings = []
        ring_idx = 1

        for c_nodes in components:
            sub = G.subgraph(c_nodes)
            
            # Analyze features of this sub-component
            accounts = [n for n in sub.nodes if sub.nodes[n].get("type") == "ACCOUNT"]
            devices = [n for n in sub.nodes if sub.nodes[n].get("type") == "DEVICE"]
            ips = [n for n in sub.nodes if sub.nodes[n].get("type") == "IP_ADDRESS"]
            merchants = [n for n in sub.nodes if sub.nodes[n].get("type") == "MERCHANT"]
            beneficiaries = [n for n in sub.nodes if sub.nodes[n].get("type") == "BENEFICIARY"]

            # Skip if there are no accounts in the cluster
            if len(accounts) < 2:
                continue

            # Calculate density: actual edges / potential edges
            density = nx.density(sub)
            
            # Compute circular flows in directed graph
            DG = self.build_directed_graph()
            sub_dg = DG.subgraph(c_nodes)
            cycles = list(nx.simple_cycles(sub_dg))
            has_circular = len(cycles) > 0

            # Calculate potential exposure: sum of transaction amounts in this cluster
            total_exposure = 0.0
            tx_count = 0
            for u, v, data in sub.edges(data=True):
                if "amount" in data:
                    total_exposure += data["amount"]
                    tx_count += 1

            # Determine confidence score based on indicators
            # Base confidence starts at 40%
            confidence = 40.0
            evidence = []

            # Check infrastructure reuse
            if len(accounts) > 1:
                # Average accounts per device in this cluster
                accs_per_dev = len(accounts) / max(1, len(devices))
                accs_per_ip = len(accounts) / max(1, len(ips))
                
                if len(devices) > 0 and accs_per_dev >= 1.5:
                    confidence += 15.0
                    evidence.append(f"{len(accounts)} accounts share {len(devices)} device(s)")
                
                if len(ips) > 0 and accs_per_ip >= 1.5:
                    confidence += 15.0
                    evidence.append(f"{len(accounts)} accounts share {len(ips)} IP address(es)")

            if has_circular:
                confidence += 20.0
                evidence.append(f"Circular cash movement detected between accounts: {', '.join(cycles[0][:3])}")

            # Check if there is a merchant concentration
            if len(merchants) == 1 and len(accounts) >= 3:
                confidence += 10.0
                evidence.append(f"{len(accounts)} accounts transact with the same merchant ({merchants[0]})")
                
            # Coordinated bursts indicator: check time span of transactions in the cluster
            # (If transactions are close in time, e.g. within 36 hours)
            confidence = min(99.0, confidence)

            # Generate ring metadata
            ring_id = f"FR-{ring_idx:03d}"
            detected_rings.append({
                "id": ring_id,
                "name": f"Coordinated Infrastructure Ring {ring_idx}",
                "risk_score": round(confidence / 100.0, 4),
                "potential_exposure": total_exposure,
                "evidence": evidence,
                "members": [
                    {"entity_type": sub.nodes[n].get("type"), "entity_id": n}
                    for n in sub.nodes
                ],
                "stats": {
                    "accounts_count": len(accounts),
                    "devices_count": len(devices),
                    "ips_count": len(ips),
                    "merchants_count": len(merchants),
                    "beneficiaries_count": len(beneficiaries),
                    "transactions_count": tx_count
                }
            })
            ring_idx += 1

        return sorted(detected_rings, key=lambda r: r["risk_score"], reverse=True)

    def get_expanded_subgraph(self, ring_member_ids: List[str]) -> Dict[str, Any]:
        """
        Traverses the graph to expand the network of the fraud ring by degree-2,
        returning all neighbor nodes and connections.
        """
        G = self.build_graph()
        
        # Start with core members
        core_set = set(ring_member_ids)
        expanded_set = set(ring_member_ids)

        # Get all 1st-degree neighbors
        first_degree = set()
        for node in core_set:
            if G.has_node(node):
                first_degree.update(G.neighbors(node))
        
        expanded_set.update(first_degree)

        # Get 2nd-degree neighbors (neighbors of neighbors)
        second_degree = set()
        for node in first_degree:
            if G.has_node(node):
                second_degree.update(G.neighbors(node))
                
        expanded_set.update(second_degree)

        # Slice the graph
        sub = G.subgraph(expanded_set)

        # Format nodes and edges for React Flow
        nodes = []
        for n in sub.nodes:
            attrs = sub.nodes[n]
            # Core node flag
            is_core = n in core_set
            nodes.append({
                "id": n,
                "type": attrs.get("type", "ACCOUNT"),
                "label": attrs.get("label", n),
                "status": attrs.get("status", "ACTIVE"),
                "is_core": is_core
            })

        edges = []
        edge_idx = 1
        for u, v, data in sub.edges(data=True):
            edges.append({
                "id": f"edge-{edge_idx}",
                "source": u,
                "target": v,
                "type": data.get("type", "TRANSACTION"),
                "amount": data.get("amount", None)
            })
            edge_idx += 1

        return {"nodes": nodes, "edges": edges}
