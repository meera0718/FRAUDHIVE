import io
from datetime import datetime
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from sqlalchemy.orm import Session
from ..models import Investigation, InvestigationEvidence, Countermeasure, FraudRing

def generate_investigation_pdf(db: Session, inv_id: str) -> io.BytesIO:
    """
    Generates a professional PDF report for an investigation using ReportLab.
    """
    # Fetch data
    inv = db.query(Investigation).filter(Investigation.id == inv_id).first()
    if not inv:
        raise ValueError(f"Investigation {inv_id} not found")

    evidence = db.query(InvestigationEvidence).filter(InvestigationEvidence.investigation_id == inv_id).all()
    countermeasures = db.query(Countermeasure).filter(Countermeasure.investigation_id == inv_id).all()
    ring = db.query(FraudRing).filter(FraudRing.id == inv.fraud_ring_id).first() if inv.fraud_ring_id else None

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=36,
        leftMargin=36,
        topMargin=36,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()
    
    # Custom styles
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=24,
        textColor=colors.HexColor("#7c3aed"),  # FraudHive Purple
        spaceAfter=15,
        alignment=TA_LEFT
    )

    h1_style = ParagraphStyle(
        'SectionHeader',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=14,
        textColor=colors.HexColor("#1e1b4b"),  # Dark Indigo
        spaceBefore=12,
        spaceAfter=6,
        borderPadding=2
    )

    body_style = ParagraphStyle(
        'BodyTextCustom',
        parent=styles['BodyText'],
        fontName='Helvetica',
        fontSize=10,
        textColor=colors.HexColor("#374151"),
        leading=14,
        spaceAfter=8
    )

    meta_label = ParagraphStyle(
        'MetaLabel',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=10,
        textColor=colors.HexColor("#4b5563")
    )

    meta_val = ParagraphStyle(
        'MetaValue',
        parent=styles['Normal'],
        fontName='Courier',
        fontSize=10,
        textColor=colors.HexColor("#111827")
    )

    story = []

    # 1. Header
    story.append(Paragraph("FRAUDHIVE SECURITY INTELLIGENCE REPORT", title_style))
    story.append(Paragraph(f"Generated on {datetime.now().strftime('%Y-%m-%d %H:%M:%S')} | Confidential", body_style))
    story.append(Spacer(1, 10))

    # 2. Metadata Table
    status_color = "#10b981" if inv.status == "COMPLETED" else "#f59e0b"
    decision_color = "#10b981" if inv.human_decision == "APPROVED" else "#ef4444" if inv.human_decision == "REJECTED" else "#3b82f6"

    metadata_data = [
        [
            Paragraph("Investigation ID:", meta_label), Paragraph(inv.id, meta_val),
            Paragraph("Risk Confidence:", meta_label), Paragraph(f"{inv.risk_score * 100:.1f}%", meta_val)
        ],
        [
            Paragraph("Status:", meta_label), Paragraph(f"<font color='{status_color}'><b>{inv.status}</b></font>", meta_val),
            Paragraph("Potential Exposure:", meta_label), Paragraph(f"₹{inv.potential_exposure:,.2f}", meta_val)
        ],
        [
            Paragraph("Human Decision:", meta_label), Paragraph(f"<font color='{decision_color}'><b>{inv.human_decision}</b></font>", meta_val),
            Paragraph("Linked Fraud Ring:", meta_label), Paragraph(inv.fraud_ring_id or "N/A", meta_val)
        ]
    ]

    t_meta = Table(metadata_data, colWidths=[120, 150, 120, 150])
    t_meta.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#f9fafb")),
        ('ALIGN', (0,0), (-1,-1), 'LEFT'),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('TOPPADDING', (0,0), (-1,-1), 6),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor("#e5e7eb")),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor("#d1d5db")),
    ]))
    story.append(t_meta)
    story.append(Spacer(1, 15))

    # 3. Executive Summary
    story.append(Paragraph("EXECUTIVE SUMMARY", h1_style))
    summary_text = (
        f"This security intelligence report documents the automated multi-agent forensic investigation "
        f"of cluster {inv.fraud_ring_id or 'N/A'}. A coordinated fraud network was isolated via analytical models "
        f"and graph topology. The cluster contains abnormal layers of shared hardware device fingerprints "
        f"and common network endpoints, suggesting coordinated financial operations targeting high-risk payment channels. "
        f"Actionable countermeasures were proposed and reviewed under human supervision."
    )
    story.append(Paragraph(summary_text, body_style))
    story.append(Spacer(1, 10))

    # 4. Chronological Evidence
    story.append(Paragraph("AI AGENT FORENSIC EVIDENCE", h1_style))
    if not evidence:
        story.append(Paragraph("No evidence gathered yet.", body_style))
    else:
        evidence_data = [[
            Paragraph("<b>Agent</b>", meta_label), 
            Paragraph("<b>Finding & Context</b>", meta_label)
        ]]
        for ev in evidence:
            cleaned_text = ev.evidence_text.replace("\n", "<br/>")
            evidence_data.append([
                Paragraph(ev.agent_name, meta_label),
                Paragraph(f"<b>{ev.finding}</b><br/>{cleaned_text}", body_style)
            ])
            
        t_evidence = Table(evidence_data, colWidths=[130, 410])
        t_evidence.setStyle(TableStyle([
            ('ALIGN', (0,0), (-1,-1), 'LEFT'),
            ('VALIGN', (0,0), (-1,-1), 'TOP'),
            ('BOTTOMPADDING', (0,0), (-1,-1), 8),
            ('TOPPADDING', (0,0), (-1,-1), 8),
            ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor("#e5e7eb")),
            ('BOX', (0,0), (-1,-1), 1, colors.HexColor("#d1d5db")),
            ('BACKGROUND', (0,0), (1,0), colors.HexColor("#f3f4f6")),
        ]))
        story.append(t_evidence)

    story.append(Spacer(1, 15))

    # 5. Proposed Countermeasures
    story.append(Paragraph("MITIGATION & COUNTERMEASURES PROTOCOL", h1_style))
    if not countermeasures:
        story.append(Paragraph("No countermeasures recommended.", body_style))
    else:
        cm_data = [[
            Paragraph("<b>Action</b>", meta_label),
            Paragraph("<b>Target Entity</b>", meta_label),
            Paragraph("<b>Justification</b>", meta_label),
            Paragraph("<b>Status</b>", meta_label)
        ]]
        for cm in countermeasures:
            status_text = f"<b>{cm.status}</b>"
            if cm.status == "APPROVED" or cm.status == "EXECUTED":
                status_html = f"<font color='green'>{status_text}</font>"
            elif cm.status == "REJECTED":
                status_html = f"<font color='red'>{status_text}</font>"
            else:
                status_html = f"<font color='blue'>{status_text}</font>"
                
            cm_data.append([
                Paragraph(cm.action, body_style),
                Paragraph(cm.entity_id, meta_val),
                Paragraph(cm.reason, body_style),
                Paragraph(status_html, body_style)
            ])
            
        t_cm = Table(cm_data, colWidths=[100, 100, 260, 80])
        t_cm.setStyle(TableStyle([
            ('ALIGN', (0,0), (-1,-1), 'LEFT'),
            ('VALIGN', (0,0), (-1,-1), 'TOP'),
            ('BOTTOMPADDING', (0,0), (-1,-1), 6),
            ('TOPPADDING', (0,0), (-1,-1), 6),
            ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor("#e5e7eb")),
            ('BOX', (0,0), (-1,-1), 1, colors.HexColor("#d1d5db")),
            ('BACKGROUND', (0,0), (3,0), colors.HexColor("#f3f4f6")),
        ]))
        story.append(t_cm)

    # Build PDF
    doc.build(story)
    buffer.seek(0)
    return buffer
