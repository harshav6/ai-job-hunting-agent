# JobPilot – AI-Powered Job Hunting Platform

An AI-powered job discovery and application management platform designed to help students and early-career professionals discover relevant working-student positions, internships, and thesis opportunities in Germany.

JobPilot combines automated job collection, intelligent filtering, personalised recommendations, and application tracking to simplify the job search process.

The platform follows a **scrape once, personalise independently** architecture: job opportunities are collected centrally and matched against individual user profiles.

## Features

### 1. Automated Job Discovery

- Collects job opportunities from [WorkingStudentJobs.de](https://www.workingstudentjobs.de/).
- Supports paginated job collection.
- Supports incremental fetching using the API's `since` parameter.
- Handles synchronization progress using pagination cursors.
- Periodically discovers newly available opportunities.
- Prevents duplicate job insertion.

### 2. Intelligent Job Filtering

- Filters opportunities by job type:
  - Working Student
  - Internship
  - Thesis
  - Master's Thesis
- Identifies relevant opportunities using configurable keyword matching.
- Filters by location and work mode.
- Supports onsite, hybrid, and remote positions.
- Evaluates German and English language requirements.

### 3. Personalised Job Recommendations

- Matches job opportunities against individual user profiles.
- Considers technical skills, education, study field, location, and job preferences.
- Calculates weighted job match scores.
- Identifies matching skills.
- Ranks opportunities based on individual relevance.

### 4. User Authentication and Profiles

- Supports individual user registration and authentication.
- Maintains separate profiles for each user.
- Stores education and academic information.
- Supports technical skills and language proficiency.
- Allows users to configure job preferences, locations, and work modes.
- Keeps user-specific information separate from shared job listings.

### 5. Job Management

- Browse collected job opportunities.
- Save interesting jobs for later.
- Track job applications.
- Maintain application statuses.
- Access personalised recommendations.
- Edit profile information and preferences.

### 6. Telegram Notifications

- Sends notifications for relevant job opportunities.
- Avoids repeatedly notifying about previously queued jobs.
- Tracks notification delivery status.
- Supports retry handling for failed notifications.

### 7. Automated Cloud Execution

- Runs the job collection Worker using Cloudflare Cron Triggers.
- Executes automatically every 15 minutes.
- Uses Cloudflare D1 for persistent job storage.
- Resumes interrupted synchronization using saved progress.

---

## Architecture

JobPilot separates shared job collection from individual user experiences.

### High-Level Architecture

```text
                    JobPilot Platform
                           |
              +------------+------------+
              |                         |
              v                         v
       Job Collection Engine       User Platform
              |                         |
              v                         v
      WorkingStudentJobs API      React Frontend
              |                         |
              v                         v
       Job Processing             Cloudflare API
              |                         |
      +-------+-------+          +------+------+
      |       |       |          |             |
      v       v       v          v             v
   Filtering Scoring Dedup.  Authentication  Profiles
      |       |       |          |             |
      +-------+-------+          +------+------+
              |                         |
              v                         v
       Shared Jobs DB             User Data DB
              |                         |
              +------------+------------+
                           |
                           v
                  Recommendation Engine
                           |
                           v
                 Personal
