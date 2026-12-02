# Automated Job Discovery, Fit Scoring & Tailoring Agent (n8n + Gemini)

An automated, event-driven pipeline built in **n8n** that continuously ingests job postings, evaluates fit using **Google Gemini**, customizes resume bullet points and cover letters, stores deliverables in **Google Drive**, tracks application statuses in **Google Sheets**, and sends review alerts to **WhatsApp** for a Human-in-the-Loop approval step.

---

## Architecture Flow

```text
  [Scheduled Ingestion]                   [Passive Email Ingestion]
  Schedule Trigger (Every 6h)              Schedule Trigger (Every 6h)
            │                                         │
            ▼                                         ▼
      Apify Actor                                Gmail Node
(curious_coder/linkedin-jobs)                (Job Digest Alerts)
            │                                         │
            ▼                                         ▼
     Get Dataset Items                         Extract Email Job
            │                                         │
            └───────────────┬─────────────────────────┘
                            ▼
                    Normalize Inputs
               (Schema Mapping + Rate Cap)
                            │
                            ▼
                    Score Job Agent
                (Gemini 2.5 Flash Lite)
                            │
                            ▼
                       Parse Score
                            │
                            ▼
                    IF (Score >= 70)
                     /            \
             [YES]  /              \  [NO]
                   ▼                ▼
            Master Resume    Log Skipped Jobs
                   │         (Google Sheets)
                   ▼
         Gemini Resume Tailor
           (Gemini 2.5 Flash)
                   │
                   ▼
         Parse Tailored Output
                   │
                   ▼
         Generate Resume File
            (HTML Binary)
                   │
                   ▼
            Google Drive
        (Upload Tailored File)
                   │
                   ▼
            Matched Jobs
        (Google Sheets Track)
                   │
                   ▼
        WhatsApp Business Cloud
     (Score + Tailored Link + URL)
```

---

## Key Engineering Decisions

* **Dual-Source Ingestion:** Ingests active web-scraped listings via Apify alongside passive email alerts from LinkedIn/Naukri digests.
* **Cost & Token Gating:** Uses low-cost Gemini Flash Lite for initial triage (`0–100` scoring). Only candidates meeting the threshold trigger the deeper resume tailoring step, keeping token costs minimal.
* **Deterministic Output Parsing:** Dedicated JavaScript nodes validate, clean markdown code blocks, and cast LLM outputs before downstream routing.
* **Factual Integrity Guardrails:** The resume tailor operates strictly on an injected Master Resume string without inventing unverified tools or metrics.
* **Human-in-the-Loop (HITL):** Final applications are logged with direct links and sent to WhatsApp for one-click human verification rather than blind auto-submission.

---

## Setup & Configuration

### Prerequisites
* Self-hosted or Cloud **n8n** instance (v1.x+)
* **Google Gemini API Key** (via Google AI Studio)
* **Google Cloud OAuth2** (Gmail, Google Drive, Google Sheets scopes)
* **Apify Account & API Token**
* **Meta for Developers Account** (WhatsApp Cloud API)

### Installation
1. Clone this repository:
   ```bash
   git clone [https://github.com/your-username/n8n-job-application-agent.git](https://github.com/your-username/n8n-job-application-agent.git)
   cd n8n-job-application-agent
   ```
2. In n8n, create a new workflow and select **Import from File**.
3. Select `workflows/job-application-agent.json`.
4. Re-link credentials for:
   * Google Gemini(PaLM) API
   * Google Drive OAuth2
   * Google Sheets OAuth2
   * Gmail OAuth2
   * WhatsApp Business Cloud API
   * Apify OAuth2 API
5. Populate your career details in the **Master Resume** Set node.
6. Toggle the workflow to **Active**.
