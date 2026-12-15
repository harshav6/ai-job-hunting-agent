# AI Job Hunting Agent

An AI-powered job discovery and notification system designed to help students and early-career professionals find relevant working-student positions, internships, and thesis opportunities in Germany.

The agent automatically collects job opportunities, filters and evaluates them against technical and language preferences, prevents duplicate entries, and sends relevant job notifications through Telegram.

## Features

### Automated Job Discovery
- Collects job opportunities from [WorkingStudentJobs.de](https://www.workingstudentjobs.de/).
- Supports paginated job collection.
- Supports incremental fetching using the API's `since` parameter.
- Handles synchronization progress using pagination cursors.
- Periodically discovers newly available opportunities.

### Intelligent Job Filtering
- Filters opportunities by job type:
  - Working Student
  - Internship
  - Thesis
  - Master's Thesis
- Identifies technical opportunities using configurable keyword matching.
- Filters opportunities based on location and work mode.
- Supports onsite, hybrid, and remote positions.
- Evaluates German and English language requirements.
- Categorizes matching opportunities based on language compatibility.

### Job Scoring
- Evaluates opportunities using structured job information.
- Considers job title, skills, field, study fields, study levels, and job type.
- Uses weighted scoring to estimate relevance.
- Categorizes jobs into different relevance levels.

### Database Management
- Stores collected jobs in a database.
- Prevents duplicate job insertion.
- Tracks synchronization state and progress.
- Maintains a notification queue.
- Uses SQLite in the Python implementation and Cloudflare D1 in the deployed Worker implementation.

### Telegram Notifications
- Sends notifications for jobs matching configured filters.
- Avoids repeatedly notifying about previously queued jobs.
- Tracks notification delivery status.
- Supports retry handling for failed notifications.

### Automated Cloud Deployment
- Runs the Cloudflare Worker using scheduled Cron Triggers.
- Executes automatically every 15 minutes.
- Uses Cloudflare D1 for persistent storage.
- Resumes interrupted synchronization using saved progress.

---

## Architecture

The project contains a Python-based job hunting agent and a Cloudflare Worker implementation for automated cloud execution.

### Cloudflare Worker Architecture

```text
              Cloudflare Cron Trigger
                    Every 15 Minutes
                           |
                           v
                 Cloudflare Worker
                           |
                           v
                  Job Collection API
                           |
                           v
                 WorkingStudentJobs
                           |
                           v
                   Job Processing
                           |
              +------------+------------+
              |            |            |
              v            v            v
           Filtering    Scoring      Deduplication
              |            |            |
              +------------+------------+
                           |
                           v
                     Cloudflare D1
                           |
                           v
                  Notification Queue
                           |
                           v
                    Telegram Bot
                           |
                           v
                  Relevant Job Alerts
```

### Technology Stack

| Component | Technology |
|---|---|
| Programming Language | Python, JavaScript |
| Job Collection | REST API, Fetch API |
| Backend Processing | Python, Cloudflare Workers |
| Database | SQLite, Cloudflare D1 |
| Database Queries | SQL |
| Cloud Platform | Cloudflare |
| Notifications | Telegram Bot API |
| Deployment | Wrangler CLI |
| Version Control | Git, GitHub |

---

## Project Structure

```text
ai-job-hunting-agent/
│
├──
