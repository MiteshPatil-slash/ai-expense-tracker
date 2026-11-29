# SpendWise AI – Full-Stack Expense Tracker

**SpendWise AI** ("Your Smart Expense Companion") is a full-stack personal expense management and budget tracking web application built with **React + Vite**, **Python + Flask**, **JWT authentication**, and **persistent local JSON file storage**.

## Tech Stack

- **Frontend:** React 18, Vite 5, React Router v6, Axios, Chart.js, Lucide React
- **Backend:** Python 3, Flask, Flask-CORS, Flask-JWT-Extended, Werkzeug password hashing, python-dotenv
- **Database:** Local JSON file storage (`backend/data/users.json`, `expenses.json`, `budgets.json`) — no MySQL, MongoDB, or external database required.

## Project Structure

```text
M:\ai-expense tracker\
├── README.md
├── backend/
│   ├── app.py                   # Flask application factory & error handlers
│   ├── config.py                # Environment-driven configuration
│   ├── requirements.txt         # Python backend dependencies
│   ├── .env.example             # Sample backend environment variables
│   ├── data/                    # Auto-initialized persistent JSON storage
│   │   ├── users.json
│   │   ├── expenses.json
│   │   └── budgets.json
│   ├── routes/                  # Modular Flask Blueprints
│   │   ├── auth_routes.py
│   │   ├── settings_routes.py
│   │   ├── budget_routes.py
│   │   ├── expense_routes.py
│   │   ├── dashboard_routes.py
│   │   ├── analytics_routes.py
│   │   └── insights_routes.py
│   ├── services/                # Business logic & JSON persistence service
│   │   ├── json_storage.py
│   │   ├── auth_service.py
│   │   ├── budget_service.py
│   │   ├── expense_service.py
│   │   ├── dashboard_service.py
│   │   ├── analytics_service.py
│   │   └── insight_service.py
│   ├── utils/
│   │   ├── validators.py
│   │   ├── decorators.py
│   │   └── errors.py
│   └── tests/
│       └── test_api.py          # Pytest integration suite
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js           # Dev server + /api proxy to Flask (port 5000)
    └── src/
        ├── App.jsx
        ├── context/             # AuthContext & ExpenseDataContext
        ├── services/            # Centralized Axios instance & endpoint services
        ├── pages/               # AuthPage, DashboardPage, TransactionsPage, AnalyticsPage, Insights, SettingsPage
        ├── components/          # Preserved glassmorphism UI & Chart.js components
        ├── hooks/
        ├── styles/
        ├── constants/
        └── utils/
```

## Setup & Running Locally (Windows PowerShell)

### 1. Backend Setup (Python + Flask)

> Requires **Python 3.10+** installed.

```powershell
cd "M:\ai-expense tracker\backend"

# Create virtual environment
python -m venv venv

# Activate virtual environment
.\venv\Scripts\Activate.ps1

# Install dependencies
python -m pip install -r requirements.txt

# Copy environment file if needed and start Flask backend (http://127.0.0.1:5000)
Copy-Item .env.example .env -ErrorAction Ignore
python app.py
```

### 2. Frontend Setup (React + Vite)

> Requires **Node.js 18+** installed.

```powershell
cd "M:\ai-expense tracker\frontend"

# Install npm dependencies
npm install

# Start Vite dev server (http://localhost:5173)
npm run dev
```

*(Note: If PowerShell execution policy blocks `npm.ps1`, use `npm.cmd install` and `npm.cmd run dev`.)*

### 3. Running Backend Tests

```powershell
cd "M:\ai-expense tracker\backend"
.\venv\Scripts\python.exe -m pytest -v
```

## JSON Database Storage

`JsonStorageService` (`backend/services/json_storage.py`) manages `backend/data/users.json`, `backend/data/expenses.json`, and `backend/data/budgets.json`:

- Automatically creates `backend/data/` and initializes missing files to `[]` at startup.
- Uses per-file thread locks and atomic temporary-file replacement (`os.replace`) to prevent partial writes or corruption.
- Backs up corrupted JSON files (`.corrupt.<timestamp>.bak`) and recovers safely instead of crashing.
- Assigns UUID identifiers and enforces strict user-ID ownership checks on all reads/writes/deletes.

## Authentication Flow

- Passwords are hashed using `werkzeug.security.generate_password_hash` and verified with `check_password_hash`. Password hashes are never returned in API responses.
- Successful registration/login issues a JWT Bearer token via `Flask-JWT-Extended`.
- The Axios client (`frontend/src/services/api.js`) stores the token in `localStorage` (`spendwise_auth_token`), attaches `Authorization: Bearer <token>` to requests, validates the session via `GET /api/auth/me` on reload, and automatically logs out if the backend returns `401 Unauthorized`.

## API Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/health` | No | Health & storage check |
| `POST` | `/api/auth/register` | No | Register user (`fullName`, `email`, `password`) |
| `POST` | `/api/auth/login` | No | Login user and obtain JWT token |
| `GET` | `/api/auth/me` | Yes | Get authenticated user details |
| `GET` | `/api/settings/profile` | Yes | Get authenticated user profile |
| `PUT` | `/api/settings/profile` | Yes | Update profile (`fullName`, `email`, `phone`, `occupation`, `institution`, `avatarUrl`) |
| `DELETE` | `/api/settings/reset` | Yes | Clear all expenses and budgets for the authenticated user |
| `GET` | `/api/budgets` | Yes | Get monthly budget (`?month=&year=`) and budget history |
| `POST` | `/api/budgets` | Yes | Create budget for month/year (prevents duplicates with `409`) |
| `PUT` | `/api/budgets` | Yes | Create or update budget for month/year |
| `GET` | `/api/expenses` | Yes | List/search/filter/sort/paginate expenses + summary |
| `POST` | `/api/expenses` | Yes | Create expense (uses ML prediction if category omitted; captures confirmed feedback) |
| `GET` | `/api/expenses/:id` | Yes | Get single owned expense |
| `PUT` | `/api/expenses/:id` | Yes | Update owned expense (records category corrections to feedback CSV) |
| `DELETE` | `/api/expenses/:id` | Yes | Delete owned expense |
| `GET` | `/api/dashboard` | Yes | Monthly KPIs, category totals, 6-month trend, recent expenses & insights |
| `GET` | `/api/analytics` | Yes | Category breakdown, month-over-month comparison, trends & statistics |
| `GET` | `/api/insights` | Yes | Rule-based financial insights, budget alerts & notifications |
| `POST` | `/api/ai/predict-category` | Yes | Predict expense category and confidence score from `description` using trained ML model |

## Machine Learning Expense Categorization

SpendWise AI includes a Scikit-learn text classification pipeline (`backend/ml/`) that predicts which of the 8 categories (`Food`, `Transport`, `Shopping`, `Education`, `Bills`, `Entertainment`, `Groceries`, `Others`) best matches an expense description.

### Why TF-IDF + Logistic Regression?
- **TF-IDF (`TfidfVectorizer`)**: Converts short transaction descriptions into weighted word n-gram `(1, 2)` and character n-gram `(3, 5)` features, emphasizing distinctive merchant/activity terms (like `dmart`, `uber`, `netflix`, `electricity`) while down-weighting common filler words. Combining word and character n-grams also helps generalize across slight spelling variations and concise notes.
- **Logistic Regression (`LogisticRegression`)**: Fast, interpretable linear multi-class classifier suited for sparse high-dimensional text vectors. It outputs calibrated class probabilities (`predict_proba`) so both the top category and its confidence score are returned cleanly without heavy compute overhead.

### ML Folder Structure & Dataset
- `backend/ml/dataset/expense_training.csv` — Labeled training data (`description,category`) balanced across all 8 SpendWise AI categories (generated reproducibly by `backend/ml/generate_dataset.py`).
- `backend/ml/dataset/user_feedback.csv` — User-confirmed labels and manual corrections (`description,category,predicted_category,was_corrected,timestamp`), kept strictly separate from `expenses.json`. Unconfirmed auto-predictions are never added as training truth.
- `backend/ml/train_model.py` — Loads & validates CSV data, removes empty/invalid rows, performs a stratified 80/20 train-test split (`random_state=42`), evaluates **Accuracy, Precision, Recall, F1-score, and Confusion Matrix** on the held-out test set, and saves the fitted pipeline to `backend/ml/models/expense_classifier.joblib`.
- `backend/ml/predictor.py` — Thread-safe lazy Joblib model loader (`ExpenseCategoryPredictor`) reused across Flask requests without retraining on server startup.
- `backend/ml/retrain_model.py` — Offline retraining script combining `expense_training.csv` and validated `user_feedback.csv`.

### Training & Retraining Commands (Windows PowerShell)

```powershell
cd "M:\ai-expense tracker\backend"

# Install dependencies (including scikit-learn, pandas, numpy, joblib)
.\venv\Scripts\python.exe -m pip install -r requirements.txt

# 1. Generate/refresh base dataset (optional if expense_training.csv already exists)
.\venv\Scripts\python.exe ml/generate_dataset.py

# 2. Train & evaluate the classifier on held-out test split
.\venv\Scripts\python.exe ml/train_model.py

# 3. Retrain manually after collecting user feedback in user_feedback.csv
.\venv\Scripts\python.exe ml/retrain_model.py
```

### API & Frontend Flow
1. As the user types a description in the **Add Expense** modal (`frontend/src/components/ExpenseFormModal.jsx`), a debounced (`450ms`) or `onBlur` call is sent to `POST /api/ai/predict-category` (`{ "description": "..." }`).
2. Flask returns `{ "success": true, "predicted_category": "...", "confidence": 0.87, "probabilities": { ... } }`.
3. The Category dropdown automatically selects the predicted category and displays a subtle `AI suggested · XX%` pill—unless the user has already manually chosen another category.
4. When the user saves or edits a transaction, the confirmed category (and whether an AI prediction was overridden) is logged to `backend/ml/dataset/user_feedback.csv` for future manual retraining.

### Model Limitations
- Accuracy depends on similarity to phrasing seen during training and accumulated user feedback; very short, ambiguous descriptions (e.g., `"misc"`, `"1234"`) produce lower confidence scores.
- Because SpendWise AI runs a static text classifier offline, new personal merchant names or slang are learned only after confirmed feedback is recorded and `ml/retrain_model.py` is run manually.

## Troubleshooting

- **`Cannot connect to SpendWise backend server`**: Ensure `python app.py` is running on `http://127.0.0.1:5000`.
- **Port 5000 or 5173 already in use**: Update `PORT` in `backend/.env` or `vite.config.js` proxy target accordingly.
- **Session expired (`401`)**: Sign back in on the login screen; the Axios interceptor clears expired tokens automatically.
