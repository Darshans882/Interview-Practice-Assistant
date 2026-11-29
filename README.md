# PrepPulse AI — Interview Practice Assistant

An AI-powered mock interview web application built with **React + Vite + Tailwind CSS + Recharts** on the frontend and **Python FastAPI + SQLite + OpenAI-compatible LLM integration** on the backend.

## Features

1. **User Registration & Login**
   - Secure account creation and authentication with salted PBKDF2-HMAC-SHA256 password hashing and JWT bearer tokens.
   - Personalized dashboard with KPI summaries and score progression.

2. **Configurable Interview Setup**
   - **Roles**: Software Developer, Web Developer, Python Developer, Java Developer, Data Scientist, AI/ML Engineer, HR, or any **Custom Role**.
   - **Interview Types**: Technical, HR, Behavioral, or Mixed Interview.
   - **Difficulty**: Easy, Medium, Hard.
   - **Length**: 5, 10, 15, or 20 questions.

3. **LLM Service Module (`backend/app/services/llm_service.py`)**
   - `generate_questions(role, interview_type, difficulty, count)` — generates role-specific, difficulty-calibrated, non-repeating questions.
   - `evaluate_answer(question, answer, role)` — evaluates relevance, technical correctness, clarity, completeness, and communication quality out of 10 with strengths, improvements, and a suggested stronger answer.
   - `generate_followup(question, answer)` — generates contextual follow-up questions based on the candidate's response.
   - `generate_final_report(interview_history)` — synthesizes an overall report with strong/weak areas, improvement suggestions, and recommended study topics.
   - Uses structured JSON output validated by Pydantic schemas before returning to the frontend.

4. **Interactive Mock Interview & Progress Tracking**
   - One question at a time with progress tracking, question pills, skip option, follow-up probing, and persistent session resume.
   - Dedicated **Answer Feedback**, **Performance Report**, **Interview History**, and **Progress Analytics** pages with interactive charts.

---

## Project Structure

```text
backend/
  .env.example
  requirements.txt
  pytest.ini
  app/
    config.py
    database.py
    main.py
    schemas.py
    security.py
    routers/
      auth.py
      interviews.py
      analytics.py
    services/
      llm_service.py
  tests/
    test_api.py
    test_llm_service.py
frontend/
  index.html
  package.json
  vite.config.js
  src/
    App.jsx
    api/client.js
    components/
    context/AuthContext.jsx
    pages/
```

---

## Setup & Running Locally

### 1. Configure Backend Environment

```bash
cd backend
copy .env.example .env
```

Edit `backend/.env` and set your LLM provider credentials:

- **OpenAI**:
  - `LLM_API_KEY=sk-...`
  - `LLM_BASE_URL=https://api.openai.com/v1`
  - `LLM_MODEL=gpt-4o-mini`
- **Google Gemini (OpenAI-compatible endpoint)**:
  - `LLM_API_KEY=AIza...`
  - `LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/`
  - `LLM_MODEL=gemini-2.5-flash`
- **Groq / OpenRouter / Ollama**: update `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL` accordingly.

Also set a strong `JWT_SECRET_KEY` in `backend/.env`.

### 2. Start the Backend Server

From the project root:

```powershell
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload --port 8000
```

### 3. Start the Frontend Dev Server

```powershell
npm --prefix frontend run dev
```

Open `http://localhost:5173` in your browser. Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8000`.

### 4. Run Backend Tests

```powershell
backend\.venv\Scripts\python.exe -m pytest -c backend\pytest.ini backend\tests -v
```

## Deploy to Render

The root `render.yaml` defines a free FastAPI web service and a static Vite site. To deploy:

1. In Render, choose **New + → Blueprint** and connect this GitHub repository.
2. Select the branch containing `render.yaml` and apply the Blueprint.
3. Set `LLM_API_KEY` in the backend service's environment to enable AI-generated questions and evaluations.

The Blueprint generates `JWT_SECRET_KEY` and configures the frontend API URL and backend CORS origin. The frontend and backend are available at:

- Frontend: `https://preppulse-frontend.onrender.com`
- Backend health check: `https://preppulse-backend.onrender.com/api/health`

**Free-tier data warning:** the backend uses SQLite on Render's ephemeral filesystem. User accounts and interview history can be lost when the service restarts or redeploys. This setup is suitable for a demo, not durable production data.
