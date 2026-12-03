# TaskFlow — Task Management Application

**TaskFlow** is a focused, responsive task management web application built for the **College Milestone 3** project. Inspired by modern productivity tools, it pairs a calm monochrome sidebar-and-list interface with full client-side persistence via browser `localStorage`.

---

## Features

- **Workspace Sidebar**: Navigate between **Inbox**, **Today**, **Upcoming**, **Completed**, and category views (**Work**, **Study**, **Personal**, **Project**) with live task counts.
- **Understated Summary**: Clean plain-text summary (`N tasks · C completed · R remaining`) below the page heading.
- **Inline Expandable Task Composer**: Compact `+ Add a task...` trigger that expands inline to enter title, optional description, due date, priority (`Low`, `Medium`, `High`), and category, with inline empty-title validation.
- **Clean Task List**: Structured list rows separated by subtle `1px` borders with hover-revealed Edit and Delete actions.
- **Complete & Undo**: Accessible checkboxes that apply strikethrough and muted styling to completed tasks without removing them.
- **Edit & Delete Modals**: Minimal dialog modals for updating task details or confirming deletion (`Delete task?`).
- **Search, Filter & Sort**: Instant search across title, description, and category; `All`, `Active`, `Completed`, and `High Priority` filters; and non-destructive sorting (`Newest first`, `Oldest first`, `Due date`, `Priority`, `Alphabetical`).
- **`localStorage` Persistence**: Automatically saves and restores tasks under `taskflow_tasks` across page refreshes and browser restarts.
- **Light & Dark Theme**: Clean neutral light (`#FAFAFA`) and dark (`#111111`) themes persisted under `taskflow_theme`.
- **Responsive & Accessible**: Collapsible mobile navigation drawer, zero horizontal scrolling, keyboard navigation (`Escape` closes modals/drawer/composer), and visible focus outlines.

---

## Technologies Used

- **HTML5** — Semantic layout, sidebar navigation, and accessible dialog markup (`index.html`)
- **CSS3** — Monochrome design tokens, responsive sidebar/drawer layout, subtle transitions (`styles.css`)
- **Vanilla JavaScript (ES6+)** — Modular CRUD, view scoping, search/filter/sort, and `localStorage` sync (`app.js`)
- **Web Storage API (`localStorage`)** — Browser persistence across sessions
- **SVG** — Minimal monochrome favicon (`favicon.svg`) and small navigation/action icons

---

## Project Structure

```text
Task List/
├── index.html      # Sidebar + workspace layout, inline composer, modals
├── styles.css      # Monochrome light/dark theme, list rows, responsive drawer
├── app.js          # Task CRUD, sidebar views, search/filter/sort, localStorage sync
├── favicon.svg     # Monochrome TaskFlow icon
└── README.md       # Project documentation & Vercel deployment guide
```

---

## How to Run Locally

All asset paths are relative (`./styles.css`, `./app.js`, `./favicon.svg`), so you can run TaskFlow with any static server:

### Option 1: Using Python
```bash
python -m http.server 4173
```
Then open `http://localhost:4173` in your browser.

### Option 2: Using Node.js (`serve`)
```bash
npx serve .
```

### Option 3: VS Code Live Server
Open the project folder in VS Code and click **Go Live** using the Live Server extension.

---

## How `localStorage` Persistence Works

1. **Startup (`loadTasks`)**: Reads JSON from `localStorage` under `taskflow_tasks`, safely parses and normalizes valid task objects inside a `try/catch` block, and renders the list and summary.
2. **Updates (`saveTasks`)**: Every task mutation (**Add**, **Edit**, **Toggle Complete**, **Delete**) immediately writes the updated `state.tasks` array to `localStorage`.
3. **Theme Preference**: Dark/light theme state is stored under `taskflow_theme`.

---

## How to Deploy to Vercel

TaskFlow is a static frontend application with `index.html` at the project root, requiring **no build step**, **no environment variables**, and **no backend**.

### Option 1: Deploy via Vercel Dashboard (Git)
1. Push this project folder to a GitHub, GitLab, or Bitbucket repository.
2. Log in to [vercel.com](https://vercel.com) and click **Add New... → Project**.
3. Import your repository.
4. Keep **Framework Preset** as `Other`, **Root Directory** as `./`, and leave **Build Command** and **Output Directory** empty.
5. Click **Deploy**.

### Option 2: Deploy via Vercel CLI
1. Install the Vercel CLI:
   ```bash
   npm i -g vercel
   ```
2. Run inside the project directory:
   ```bash
   vercel
   ```
3. Accept the default `./` directory and no build override, then run `vercel --prod` to publish to production.

---

## Milestone 3 Test Checklist

- [x] **Test 1 — Add Task**: Inline composer expands, validates empty titles, adds tasks immediately, updates summary/sidebar counts, and shows a toast.
- [x] **Test 2 — Page Refresh Persistence**: Tasks remain intact after reloading the page.
- [x] **Test 3 — Browser Close & Reopen Persistence**: Tasks persist in `localStorage` across browser close and reopen.
- [x] **Test 4 — Mark Completed**: Checking a task applies strikethrough and muted text and updates the summary counts.
- [x] **Test 5 — Edit Task**: Editing updates task details and persists across refreshes; Cancel discards changes.
- [x] **Test 6 — Delete Task**: Confirmation modal protects against accidental deletion; confirmed deletion persists across refreshes.
- [x] **Test 7 — Search**: Instant search matches across title, description, and category.
- [x] **Test 8 — Filters & Sidebar Views**: `All`, `Active`, `Completed`, `High Priority`, plus `Inbox`, `Today`, `Upcoming`, `Completed`, and category views work cleanly.
- [x] **Test 9 — Sorting**: `Newest first`, `Oldest first`, `Due date`, `Priority`, and `Alphabetical` sort modes work without altering stored task order.
- [x] **Test 10 — Responsive Layout**: Verified on desktop (`1280×800`), tablet (`840×800`), and mobile (`375×812`) with mobile drawer and zero horizontal overflow.
- [x] **Test 11 — Console & Network Errors**: Verified zero console errors, uncaught exceptions, or failed requests.
