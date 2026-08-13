import numpy as np
import pandas as pd
from datetime import datetime, timedelta
from sklearn.ensemble import IsolationForest
from sqlalchemy.orm import Session
from sqlalchemy import func
from ..models import Transaction, Account, Device, IPAddress

class FraudEngine:
    def __init__(self, db: Session):
        self.db = db
        self.iso_forest = None
        self._fit_isolation_forest()

    def _fit_isolation_forest(self):
        """Fits an Isolation Forest model on historical transaction data if available."""
        txns = self.db.query(Transaction).limit(2000).all()
        if len(txns) < 50:
            # Not enough historical data to fit Isolation Forest yet. We will fit it lazily or use defaults.
            return
            
        data = []
        for t in txns:
            # Extract simple features: amount, hour of day, and dummy stats
            dt = t.timestamp
            hour = dt.hour
            data.append([t.amount, hour, t.risk_score])
            
        df = pd.DataFrame(data, columns=["amount", "hour", "prev_score"])
        self.iso_forest = IsolationForest(n_estimators=100, contamination=0.05, random_state=42)
        self.iso_forest.fit(df[["amount", "hour"]])

    def calculate_transaction_risk(self, txn: Transaction, graph_risk: float = 0.0) -> float:
        """
        Calculates a composite risk score between 0.0 and 1.0 for a given transaction.
        Formula:
          risk_score = (transaction_anomaly * 0.20 + 
                        device_reuse * 0.20 + 
                        ip_reuse * 0.15 + 
                        velocity_anomaly * 0.15 + 
                        graph_risk * 0.20 + 
                        behavioral_deviation * 0.10)
        """
        # 1. Transaction Anomaly (Isolation Forest or simple heuristic fallback)
        hour = txn.timestamp.hour
        if self.iso_forest:
            # Score returns lower values for anomalies. We invert and scale it.
            raw_score = self.iso_forest.score_samples([[txn.amount, hour]])[0]
            # score_samples returns negative values (typically between -1 and 0, closer to -1 means anomaly)
            anomaly_score = float(np.clip((0.5 - raw_score) * 2, 0.0, 1.0))
        else:
            # Heuristic fallback: larger amount at night (12 AM - 5 AM) is more anomalous
            is_night = 0 <= hour <= 5
            if is_night and txn.amount > 50000:
                anomaly_score = 0.8
            elif txn.amount > 500000:
                anomaly_score = 0.9
            else:
                anomaly_score = 0.1

        # 2. Device Reuse
        device_reuse_score = 0.0
        if txn.device_id:
            # Count distinct accounts associated with this device
            acc_count = (
                self.db.query(func.count(func.distinct(Transaction.source_account_id)))
                .filter(Transaction.device_id == txn.device_id)
                .scalar() or 1
            )
            # Scale device reuse: 1 account = 0.0, 2 = 0.3, 3 = 0.6, 4+ = 1.0
            if acc_count == 2:
                device_reuse_score = 0.3
            elif acc_count == 3:
                device_reuse_score = 0.6
            elif acc_count >= 4:
                device_reuse_score = 1.0

        # 3. IP Reuse
        ip_reuse_score = 0.0
        if txn.ip_address_id:
            # Count distinct accounts associated with this IP
            acc_count = (
                self.db.query(func.count(func.distinct(Transaction.source_account_id)))
                .filter(Transaction.ip_address_id == txn.ip_address_id)
                .scalar() or 1
            )
            # Scale IP reuse: 1 account = 0.0, 2 = 0.3, 3 = 0.6, 4+ = 1.0
            if acc_count == 2:
                ip_reuse_score = 0.3
            elif acc_count == 3:
                ip_reuse_score = 0.6
            elif acc_count >= 4:
                ip_reuse_score = 1.0

        # 4. Velocity Anomaly
        # Count transactions in the past 1 hour for this source account
        one_hour_ago = txn.timestamp - timedelta(hours=1)
        velocity_count = (
            self.db.query(func.count(Transaction.id))
            .filter(Transaction.source_account_id == txn.source_account_id)
            .filter(Transaction.timestamp >= one_hour_ago)
            .scalar() or 0
        )
        # Scale velocity: <=2 txn/hr = 0.0, 3-5 txn/hr = 0.5, 6+ = 1.0
        if velocity_count <= 2:
            velocity_score = 0.0
        elif 3 <= velocity_count <= 5:
            velocity_score = 0.5
        else:
            velocity_score = 1.0

        # 5. Behavioral Deviation (Amount vs Account historical average)
        behavioral_score = 0.0
        avg_amount = (
            self.db.query(func.avg(Transaction.amount))
            .filter(Transaction.source_account_id == txn.source_account_id)
            .scalar()
        )
        if avg_amount:
            avg_amount = float(avg_amount)
            if avg_amount > 0:
                ratio = txn.amount / avg_amount
                # Scale: ratio <= 1.5 = 0.0, 1.5 to 4.0 scales, >4.0 = 1.0
                if ratio > 4.0:
                    behavioral_score = 1.0
                elif ratio > 1.5:
                    behavioral_score = (ratio - 1.5) / 2.5
        else:
            # First transaction, no average available
            behavioral_score = 0.2

        # 6. Composite Score Calculation
        composite_score = (
            anomaly_score * 0.20 +
            device_reuse_score * 0.20 +
            ip_reuse_score * 0.15 +
            velocity_score * 0.15 +
            graph_risk * 0.20 +
            behavioral_score * 0.10
        )

        txn.risk_score = round(composite_score, 4)
        txn.anomaly_details = {
            "anomaly_score": round(anomaly_score, 4),
            "device_reuse_count": int(self.db.query(func.count(func.distinct(Transaction.source_account_id))).filter(Transaction.device_id == txn.device_id).scalar() or 1) if txn.device_id else 1,
            "ip_reuse_count": int(self.db.query(func.count(func.distinct(Transaction.source_account_id))).filter(Transaction.ip_address_id == txn.ip_address_id).scalar() or 1) if txn.ip_address_id else 1,
            "velocity_count_1h": int(velocity_count),
            "behavioral_ratio": round(txn.amount / avg_amount, 2) if avg_amount else 1.0,
            "graph_risk": round(graph_risk, 4)
        }
        
        return txn.risk_score
