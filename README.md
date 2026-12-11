# AI Job Hunting Agent 🤖

An automated job hunting system that discovers, filters, and tracks relevant working-student (*Werkstudent*) opportunities in Germany.

The agent scrapes job listings from [Workstudentjobs.de](https://www.workstudentjobs.de/), identifies newly published opportunities through incremental synchronization, filters listings based on predefined criteria, and sends relevant notifications through Telegram.

## 🚀 Features

- **Automated Job Scraping:** Collects working-student opportunities from Workstudentjobs.de.
- **Incremental Synchronization:** Fetches recent job listings while maintaining previously discovered jobs.
- **Duplicate Detection:** Prevents existing job listings from being inserted multiple times.
- **Automated Job Filtering:** Filters opportunities based on technical relevance, location, and German language requirements.
- **Job Categorization:** Organizes opportunities into different relevance categories.
- **SQLite Database:** Maintains persistent storage of discovered job listings.
- **Automated Scheduling:** Uses APScheduler to execute synchronization every 15 minutes.
- **Telegram Notifications:** Sends notifications for newly discovered relevant opportunities.
- **Logging and Error Handling:** Tracks execution status, synchronization results, and failures.

## 🛠️ Technology Stack

| Component | Technology |
|---|---|
| Programming Language | Python |
| Job Source | Workstudentjobs.de |
| Database | SQLite |
| Task Scheduling | APScheduler |
| Notifications | Telegram Bot API |
| Version Control | Git & GitHub |

## 🔎 Job Source

The agent currently collects job opportunities from:

- [Workstudentjobs.de](https://www.workstudentjobs.de/) – Working-student opportunities in Germany.

## 🏗️ Architecture

```text
              AI Job Hunting Agent
                       |
                       v
               Workstudentjobs.de
                       |
                       v
                  Job Scraper
                       |
                       v
            Incremental Synchronization
                       |
                       v
               Duplicate Detection
                       |
                       v
                SQLite Database
                       |
                       v
                 Job Filtering
                       |
          +------------+------------+
          |            |            |
      Best Matches  Other Relevant  Location Review
          |            |            |
          +------------+------------+
                       |
                       v
              Telegram Notifications
                       |
                       v
                  User Updates
```

## ⚙️ How It Works

### 1. Job Discovery

The scraper retrieves job listings from Workstudentjobs.de.

### 2. Incremental Synchronization

Instead of repeatedly processing the entire database, the agent uses incremental synchronization to identify newly discovered listings.

A configurable overlap window helps account for listings that may appear late or arrive out of chronological order.

### 3. Duplicate Detection

Previously discovered jobs are identified using database records, preventing duplicate insertions.

### 4. Job Filtering

Newly discovered opportunities are evaluated using predefined criteria:

- Technical relevance
- Job location
- German language requirements
- Job suitability

Jobs are categorized into:

- **Best Matches:** Relevant technical opportunities with German optional or not required.
- **Other Relevant Jobs:** Technical opportunities where German is required or its requirement is unknown.
- **Location Review:** Opportunities requiring further location verification.

### 5. Telegram Notifications

Relevant new opportunities are queued and delivered through Telegram.

### 6. Automated Scheduling

APScheduler executes the agent immediately on startup and subsequently at 15-minute intervals.

## 📂 Project Structure

```text
ai-job-hunting-agent/
│
├── src/
│   ├── main.py
│   ├── scheduler.py
│   ├── scrapers/
│   ├── database/
│   ├── filters/
│   └── notifications/
│
├── requirements.txt
├── .env.example
├── .gitignore
└── README.md
```

*The structure above is illustrative. Refer to the repository for the actual implementation.*

## 💻 Installation and Setup

### Prerequisites

- Python 3.10+
- Git
- Telegram Bot Token (for notifications)

### 1. Clone the Repository

```bash
git clone https://github.com/harshav6/ai-job-hunting-agent.git

cd ai-job-hunting-agent
```

### 2. Create a Virtual Environment

**Windows:**

```powershell
python -m venv job-agent-env

job-agent-env\Scripts\activate
```

**Linux / macOS:**

```bash
python3 -m venv job-agent-env

source job-agent-env/bin/activate
```

### 3. Install Dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure Environment Variables

Create a `.env` file using `.env.example` as a reference.

Configure your Telegram bot credentials and other required settings.

Never commit your `.env` file or expose API tokens.

### 5. Run the Agent Once

```bash
python -m src.main
```

### 6. Start the Scheduler

```bash
python -m src.scheduler
```

The scheduler runs the agent immediately upon startup and subsequently every 15 minutes.

## 📊 Example Execution

```text
======================================
       AI JOB HUNTING AGENT
======================================

Database initialized successfully.

Incremental synchronization started.

Fetching and processing jobs page by page...

Fetched page 1: 300 jobs
New jobs inserted: 23
Existing jobs skipped: 277

Fetched page 2: 300 jobs
New jobs inserted: 0

Fetched page 3: 300 jobs
New jobs inserted: 0

Fetched page 4: 202 jobs
New jobs inserted: 0

Finished fetching 4 pages.
Total jobs: 1102

======================================
           FINAL SUMMARY
======================================

Sync type: INCREMENTAL
Total jobs fetched: 1102
New jobs inserted: 23
Existing jobs skipped: 1079

Synchronization completed successfully!
```

## 🔮 Future Improvements

- LLM-powered job description analysis and relevance scoring.
- Personalized job recommendations based on skills and preferences.
- LangChain / LangGraph integration for agentic workflows.
- Additional job sources.
- Cloud VM deployment for continuous background execution.
- Docker-based deployment.
- Job application tracking and management.
- Automated resume-to-job matching.

## 🎯 Project Goal

The goal is to build an automated job hunting assistant that reduces the manual effort involved in finding working-student opportunities in Germany.

Instead of repeatedly checking job portals, users can rely on automated job discovery, incremental synchronization, intelligent filtering, and timely Telegram notifications.

---

**Author:** Harsha Vardhan

**Repository:** [ai-job-hunting-agent](https://github.com/harshav6/ai-job-hunting-agent)
