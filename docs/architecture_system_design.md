# Architecture & System Design Document

## 1. System Overview

The **Job Application Automation Agent** is an event-driven, autonomous pipeline orchestrated in **n8n**. It automates the end-to-end lifecycle of technical job hunting:
- Multichannel ingestion (active scraping via Apify + passive parsing of email digests via Gmail)
- Unified schema normalization and input volume control
- Tiered LLM evaluation using Google Gemini models
- Dynamic resume and cover letter synthesis
- Cloud artifact archiving to Google Drive
- Application state tracking in Google Sheets
- Real-time Human-in-the-Loop (HITL) alerts via WhatsApp Cloud API

```
+--------------------------------------------------------------------------------------------------+
|                                    INGESTION LAYER                                               |
|                                                                                                  |
|   +-----------------------+     +------------------------+                                      |
|   | Schedule Trigger (6h) |     |  Schedule Trigger (6h) |                                      |
|   +-----------+-----------+     +------------+-----------+                                      |
|               |                              |                                                   |
|               v                              v                                                   |
|      +-----------------+            +------------------+                                         |
|      |   Apify Actor   |            |    Gmail Node    |                                         |
|      | (LinkedIn Jobs) |            |  (Unread Alerts) |                                         |
|      +--------+--------+            +--------+---------+                                         |
|               |                              |                                                   |
|               v                              v                                                   |
|      +-----------------+            +------------------+                                         |
|      | Get Dataset     |            | Extract Email    |                                         |
|      | Items           |            | Job (Digest Rx)  |                                         |
|      +--------+--------+            +--------+---------+                                         |
|               |                              |                                                   |
+---------------+------------------------------+---------------------------------------------------+
                |                              |
                +--------------+---------------+
                               |
                               v
+--------------------------------------------------------------------------------------------------+
|                                  NORMALIZATION & TRIAGE LAYER                                    |
|                                                                                                  |
|                              +-------------------------------+                                   |
|                              |       Normalize Inputs        |                                   |
|                              |  (Unified Schema + Rate Cap)  |                                   |
|                              +---------------+---------------+                                   |
|                                              |                                                   |
|                                              v                                                   |
|                                  +-----------------------+                                       |
|                                  |    Score Job Agent    | <--- Google Gemini 2.5 Flash Lite     |
|                                  |   (Recruiter Persona) |                                       |
|                                  +-----------+-----------+                                       |
|                                              |                                                   |
|                                              v                                                   |
|                                  +-----------------------+                                       |
|                                  |      Parse Score      |                                       |
|                                  |  (Strict JSON / Cast) |                                       |
|                                  +-----------+-----------+                                       |
|                                              |                                                   |
+----------------------------------------------+---------------------------------------------------+
                                               |
                                               v
+--------------------------------------------------------------------------------------------------+
|                                     DECISION & ROUTING LAYER                                     |
|                                                                                                  |
|                                      +---------------+                                           |
|                                      | IF Score >=70 |                                           |
|                                      +---+-------+---+                                           |
|                                          |       |                                               |
|                         [Score < 70]     |       | [Score >= 70]                                 |
|                                          |       |                                               |
+------------------------------------------|-------|-----------------------------------------------+
                                           |       |
                 +-------------------------+       +------------------------+
                 |                                                          |
                 v                                                          v
+----------------------------------+     +---------------------------------------------------------+
|        REJECTED BRANCH           |     |              MATCH & TAILORING PIPELINE                 |
|                                  |     |                                                         |
|     +----------------------+     |     |     +---------------------+                             |
|     |   Log Skipped Jobs   |     |     |     |    Master Resume    |                             |
|     |   (Google Sheets)    |     |     |     |   (Injected Facts)  |                             |
|     +----------------------+     |     |     +----------+----------+                             |
|                                  |     |                |                                        |
+----------------------------------+     |                v                                        |
                                         |     +---------------------+                             |
                                         |     | Gemini Resume Tailor| <--- Google Gemini 2.5 Flash|
                                         |     | (Anti-Hallucination)|                             |
                                         |     +----------+----------+                             |
                                         |                |                                        |
                                         |                v                                        |
                                         |     +---------------------+                             |
                                         |     | Parse Tailored Out  |                             |
                                         |     +----------+----------+                             |
                                         |                |                                        |
                                         |                v                                        |
                                         |     +---------------------+                             |
                                         |     | Generate Resume File|                             |
                                         |     | (HTML Packet)       |                             |
                                         |     +----------+----------+                             |
                                         |                |                                        |
                                         |                v                                        |
                                         |     +---------------------+                             |
                                         |     |    Google Drive     |                             |
                                         |     |  (Store HTML Binary)|                             |
                                         |     +----------+----------+                             |
                                         |                |                                        |
                                         |                v                                        |
                                         |     +---------------------+                             |
                                         |     |    Matched Jobs     |                             |
                                         |     |   (Google Sheets)   |                             |
                                         |     +----------+----------+                             |
                                         |                |                                        |
                                         |                v                                        |
                                         |     +---------------------+                             |
                                         |     |   WhatsApp Cloud    |                             |
                                         |     | (HITL Notification) |                             |
                                         |     +---------------------+                             |
                                         +---------------------------------------------------------+
```

---

## 2. Core Architectural Pillars

### 2.1 Multichannel Ingestion
- **Pull/Active:** Apify Actor executes targeted LinkedIn scraping batches using Boolean keyword combinations across key technical hubs. A subsequent node calls the Apify dataset API to hydrate result items into the flow.
- **Push/Passive:** Scheduled queries to Gmail target unread alert emails. Digest parsing logic normalizes tracking redirect URLs (`/comm/jobs/view/`) into clean direct links (`/jobs/view/<id>`) and partitions composite emails into isolated items.

### 2.2 Ingestion Normalization & Rate Limiting
- `Normalize Inputs` maps heterogeneous field names from scrapers and email parsers (`position`, `title`, `companyName`, `descriptionText`) to a canonical contract:
  ```json
  {
    "jobTitle": "string",
    "company": "string",
    "url": "string",
    "jdText": "string",
    "source": "Apify | LinkedIn Email Digest | Direct Alert"
  }
  ```
- An explicit sliding window limiter (`MAX_ITEMS = 30`) prevents API rate-limiting and shields Gemini token consumption against massive digest spikes.

### 2.3 Tiered LLM Intelligence & Cost Optimization
1. **Tier 1 (Fast Evaluation):** `Score Job Agent` utilizes `gemini-2.5-flash-lite` with a zero-shot technical evaluator persona to calculate fit score, extract key alignments, and identify gaps.
2. **Tier 2 (High-Fidelity Generation):** `Gemini Resume Tailor` activates only for roles clearing the gate ($\text{fit\_score} \ge 70$). It utilizes `gemini-2.5-flash` with strict grounding parameters to generate targeted summaries and personalized cover letters.

### 2.4 Factual Integrity Guardrails
To prevent hallucination of credentials, the tailor agent prompt enforces strict containment:
- Operates exclusively on skills, employment history, and metrics provided in the `Master Resume` payload.
- Forbidden from inventing certifications, projects, or tooling not corroborated by source facts.

### 2.5 Human-in-the-Loop (HITL) Delivery
- The candidate application packet is compiled directly into an HTML binary file and uploaded to Google Drive.
- Metadata, fit score, and artifact links are logged in Google Sheets.
- An alert is delivered to the user's mobile device via the WhatsApp Cloud API with:
  - Role, company, and numeric match rating
  - Executive pitch
  - Web view link to the generated document
  - 1-click apply URL

---

## 3. Data Flow & Contract Schema

### 3.1 Score Job Agent Contract
```json
{
  "fit_score": 85,
  "verdict": "MATCH",
  "matched_skills": [
    "AWS Lambda",
    "Serverless API Gateway",
    "TypeScript / Node.js",
    "CI/CD Pipeline Automation"
  ],
  "gaps": [
    "Kubernetes / EKS"
  ],
  "summary": "Strong backend alignment with core AWS services and serverless systems; lacks enterprise Kubernetes production experience."
}
```

### 3.2 Resume Tailor Agent Contract
```json
{
  "tailored_summary": "Senior Backend & AWS Developer with 6 years of experience architecting serverless APIs, automating CI/CD pipelines, and integrating cloud infrastructure across 1,000+ accounts.",
  "targeted_highlights": [
    "Architected serverless API integrations using AWS Lambda, API Gateway, and S3.",
    "Engineered CI/CD automation pipelines reducing release friction and manual intervention.",
    "Built self-service cloud infrastructure portals supporting 200+ active enterprise users."
  ],
  "cover_letter": "Dear Hiring Team,\n\nI am writing to express my strong interest in the role..."
}
```

---

## 4. Operational Considerations & Maintenance

1. **WhatsApp Cloud API Session Windows:**
   - Free-form notifications require an active 24-hour service window (initiated by inbound user message) or an approved Meta WhatsApp Message Template for non-interactive outbound updates.
2. **Gmail Digest Read-State Management:**
   - Unread queries require proactive marking as read or label shifting post-extraction to prevent redundant re-evaluations across poll cycles.
3. **Apify Actor Cost Management:**
   - Actor configuration restricts maximum allowable run spend (`maxTotalChargeUsd: 1`) to eliminate unexpected billing spikes during search pagination.