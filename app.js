(() => {
  "use strict";

  const STORAGE_KEY = "taskflow_tasks";
  const THEME_STORAGE_KEY = "taskflow_theme";
  const VALID_PRIORITIES = new Set(["Low", "Medium", "High"]);
  const CATEGORIES = ["Work", "Study", "Personal", "Project"];
  const VALID_CATEGORIES = new Set(CATEGORIES);
  const PRIORITY_WEIGHT = { High: 3, Medium: 2, Low: 1 };

  const VIEW_TITLES = {
    inbox: "Tasks",
    today: "Today",
    upcoming: "Upcoming",
    completed: "Completed",
    "category:Work": "Work",
    "category:Study": "Study",
    "category:Personal": "Personal",
    "category:Project": "Project",
  };

  const state = {
    tasks: [],
    view: "inbox",
    filter: "all",
    searchQuery: "",
    sortBy: "newest",
    pendingDeleteId: null,
    lastAddedId: null,
    lastFocusedElement: null,
  };

  const dom = {};

  function getEl(id) {
    return document.getElementById(id) || null;
  }

  function cacheDom() {
    // Sidebar & Mobile Nav
    dom.sidebar = getEl("app-sidebar");
    dom.sidebarBackdrop = getEl("sidebar-backdrop");
    dom.mobileMenuBtn = getEl("mobile-menu-btn");
    dom.navItems = Array.from(document.querySelectorAll(".nav-item"));
    dom.navCounts = {
      inbox: getEl("nav-count-inbox"),
      today: getEl("nav-count-today"),
      upcoming: getEl("nav-count-upcoming"),
      completed: getEl("nav-count-completed"),
      Work: getEl("nav-count-Work"),
      Study: getEl("nav-count-Study"),
      Personal: getEl("nav-count-Personal"),
      Project: getEl("nav-count-Project"),
    };

    // Theme Toggles
    dom.themeToggles = Array.from(document.querySelectorAll(".theme-toggle-btn"));
    dom.themeToggleLabel = getEl("theme-toggle-label");

    // Header & Summary
    dom.pageTitle = getEl("page-title");
    dom.taskSummary = getEl("task-summary");

    // Controls
    dom.searchInput = getEl("search-input");
    dom.searchClear = getEl("search-clear");
    dom.sortSelect = getEl("sort-select");
    dom.filterButtons = Array.from(document.querySelectorAll(".filter-btn"));

    // Expandable Composer
    dom.composerTrigger = getEl("composer-trigger");
    dom.taskForm = getEl("task-form");
    dom.composerCancel = getEl("composer-cancel");
    dom.taskTitle = getEl("task-title");
    dom.taskDescription = getEl("task-description");
    dom.taskCategory = getEl("task-category");
    dom.taskPriority = getEl("task-priority");
    dom.taskDueDate = getEl("task-due-date");
    dom.titleError = getEl("title-error");

    // Task List & Empty State
    dom.taskList = getEl("task-list");
    dom.emptyState = getEl("empty-state");
    dom.emptyStateTitle = getEl("empty-state-title");
    dom.emptyStateMessage = getEl("empty-state-message");
    dom.emptyStateCta = getEl("empty-state-cta");

    // Edit Modal
    dom.editModal = getEl("edit-modal");
    dom.editForm = getEl("edit-form");
    dom.editTaskId = getEl("edit-task-id");
    dom.editTitle = getEl("edit-title");
    dom.editTitleError = getEl("edit-title-error");
    dom.editDescription = getEl("edit-description");
    dom.editCategory = getEl("edit-category");
    dom.editPriority = getEl("edit-priority");
    dom.editDueDate = getEl("edit-due-date");
    dom.editCloseBtn = getEl("edit-close-btn");
    dom.editCancelBtn = getEl("edit-cancel-btn");

    // Delete Modal
    dom.deleteModal = getEl("delete-modal");
    dom.deleteTaskName = getEl("delete-task-name");
    dom.deleteCancelBtn = getEl("delete-cancel-btn");
    dom.deleteConfirmBtn = getEl("delete-confirm-btn");

    // Toasts
    dom.toastContainer = getEl("toast-container");
  }

  function generateId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `tf_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function toLocalDateKey(date) {
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");
  }

  function getTodayKey() {
    return toLocalDateKey(new Date());
  }

  function getTomorrowKey() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return toLocalDateKey(d);
  }

  function isValidDateString(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }
    const [year, month, day] = value.split("-").map(Number);
    const parsed = new Date(year, month - 1, day);
    return (
      parsed.getFullYear() === year &&
      parsed.getMonth() === month - 1 &&
      parsed.getDate() === day
    );
  }

  function formatDueDate(dateStr) {
    if (!isValidDateString(dateStr)) return "";
    const todayKey = getTodayKey();
    const tomorrowKey = getTomorrowKey();
    if (dateStr === todayKey) return "Today";
    if (dateStr === tomorrowKey) return "Tomorrow";

    const [year, month, day] = dateStr.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    const currentYear = new Date().getFullYear();

    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "2-digit",
      ...(year !== currentYear ? { year: "numeric" } : {}),
    });
  }

  function isOverdue(dueDate, completed) {
    if (completed || !isValidDateString(dueDate)) return false;
    return dueDate < getTodayKey();
  }

  function normalizeTask(raw) {
    if (!raw || typeof raw !== "object") return null;
    const title = typeof raw.title === "string" ? raw.title.trim() : "";
    if (!title) return null;

    const description =
      typeof raw.description === "string" ? raw.description.trim() : "";
    const priority = VALID_PRIORITIES.has(raw.priority) ? raw.priority : "Medium";
    const category = VALID_CATEGORIES.has(raw.category) ? raw.category : "Work";
    const dueDate = isValidDateString(raw.dueDate) ? raw.dueDate : "";
    const createdAt =
      typeof raw.createdAt === "string" && !Number.isNaN(Date.parse(raw.createdAt))
        ? raw.createdAt
        : new Date().toISOString();

    return {
      id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : generateId(),
      title,
      description,
      completed: Boolean(raw.completed),
      priority,
      category,
      dueDate,
      createdAt,
    };
  }

  /**
   * Read and safely parse tasks from browser localStorage.
   */
  function loadTasks() {
    try {
      const rawJson = window.localStorage.getItem(STORAGE_KEY);
      if (!rawJson) {
        state.tasks = [];
        return state.tasks;
      }
      const parsed = JSON.parse(rawJson);
      if (!Array.isArray(parsed)) {
        state.tasks = [];
        return state.tasks;
      }
      state.tasks = parsed.map(normalizeTask).filter(Boolean);
      return state.tasks;
    } catch (error) {
      console.warn("TaskFlow: Unable to read saved tasks from localStorage.", error);
      state.tasks = [];
      return state.tasks;
    }
  }

  /**
   * Persist tasks array to browser localStorage.
   */
  function saveTasks() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
      return true;
    } catch (error) {
      console.warn("TaskFlow: Unable to save tasks to localStorage.", error);
      showToast("Unable to save changes to browser storage");
      return false;
    }
  }

  /**
   * Display a subtle non-blocking toast notification.
   */
  function showToast(message) {
    if (!dom.toastContainer || !message) return;

    const toast = document.createElement("div");
    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.textContent = message;

    dom.toastContainer.appendChild(toast);

    while (dom.toastContainer.children.length > 3) {
      dom.toastContainer.firstElementChild.remove();
    }

    window.setTimeout(() => {
      toast.classList.add("is-hiding");
      toast.addEventListener("animationend", () => toast.remove(), { once: true });
      window.setTimeout(() => {
        if (toast.isConnected) toast.remove();
      }, 220);
    }, 2400);
  }

  function setFieldError(inputEl, errorEl, message) {
    if (errorEl) errorEl.textContent = message || "";
    if (inputEl) {
      inputEl.classList.toggle("is-invalid", Boolean(message));
      inputEl.setAttribute("aria-invalid", message ? "true" : "false");
    }
  }

  function openComposer() {
    if (!dom.composerTrigger || !dom.taskForm) return;
    dom.composerTrigger.hidden = true;
    dom.composerTrigger.setAttribute("aria-expanded", "true");
    dom.taskForm.hidden = false;

    // Pre-select category when viewing a specific category
    if (state.view.startsWith("category:") && dom.taskCategory) {
      const cat = state.view.slice("category:".length);
      if (VALID_CATEGORIES.has(cat)) {
        dom.taskCategory.value = cat;
      }
    }

    // Pre-select today's date when viewing Today
    if (state.view === "today" && dom.taskDueDate && !dom.taskDueDate.value) {
      dom.taskDueDate.value = getTodayKey();
    }

    if (dom.taskTitle) dom.taskTitle.focus();
  }

  function closeComposer() {
    if (!dom.composerTrigger || !dom.taskForm) return;
    dom.taskForm.reset();
    if (dom.taskPriority) dom.taskPriority.value = "Medium";
    if (dom.taskCategory) dom.taskCategory.value = "Work";
    setFieldError(dom.taskTitle, dom.titleError, "");
    dom.taskForm.hidden = true;
    dom.composerTrigger.hidden = false;
    dom.composerTrigger.setAttribute("aria-expanded", "false");
  }

  /**
   * Add a new task, persist to localStorage, and update UI.
   */
  function addTask(taskInput) {
    const title = typeof taskInput.title === "string" ? taskInput.title.trim() : "";
    if (!title) {
      setFieldError(dom.taskTitle, dom.titleError, "Please enter a task title.");
      if (dom.taskTitle) dom.taskTitle.focus();
      return null;
    }

    const description =
      typeof taskInput.description === "string" ? taskInput.description.trim() : "";
    const priority = VALID_PRIORITIES.has(taskInput.priority) ? taskInput.priority : "Medium";
    const category = VALID_CATEGORIES.has(taskInput.category) ? taskInput.category : "Work";
    const dueDate = isValidDateString(taskInput.dueDate) ? taskInput.dueDate : "";

    const newTask = {
      id: generateId(),
      title,
      description,
      completed: false,
      priority,
      category,
      dueDate,
      createdAt: new Date().toISOString(),
    };

    state.tasks.unshift(newTask);
    state.lastAddedId = newTask.id;

    saveTasks();
    renderTasks();
    updateStats();
    showToast("Task added");

    return newTask;
  }

  /**
   * Update an existing task by ID.
   */
  function updateTask(id, updates) {
    const index = state.tasks.findIndex((task) => task.id === id);
    if (index === -1) return false;

    const title = typeof updates.title === "string" ? updates.title.trim() : "";
    if (!title) {
      setFieldError(dom.editTitle, dom.editTitleError, "Task title cannot be empty.");
      if (dom.editTitle) dom.editTitle.focus();
      return false;
    }

    const current = state.tasks[index];
    state.tasks[index] = {
      ...current,
      title,
      description:
        typeof updates.description === "string" ? updates.description.trim() : "",
      priority: VALID_PRIORITIES.has(updates.priority) ? updates.priority : current.priority,
      category: VALID_CATEGORIES.has(updates.category) ? updates.category : current.category,
      dueDate: isValidDateString(updates.dueDate) ? updates.dueDate : "",
    };

    saveTasks();
    renderTasks();
    updateStats();
    showToast("Task updated");
    return true;
  }

  /**
   * Toggle completion state for a task.
   */
  function toggleTask(id) {
    const task = state.tasks.find((item) => item.id === id);
    if (!task) return;

    task.completed = !task.completed;
    saveTasks();
    renderTasks();
    updateStats();

    showToast(task.completed ? "Task completed" : "Marked as active");
  }

  /**
   * Delete a task by ID.
   */
  function deleteTask(id) {
    const exists = state.tasks.some((task) => task.id === id);
    if (!exists) return;

    const removeFromState = () => {
      state.tasks = state.tasks.filter((task) => task.id !== id);
      saveTasks();
      renderTasks();
      updateStats();
      showToast("Task deleted");
    };

    const rowEl = dom.taskList
      ? dom.taskList.querySelector(`[data-task-id="${CSS.escape(id)}"]`)
      : null;

    if (rowEl && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      rowEl.classList.add("is-removing");
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        removeFromState();
      };
      rowEl.addEventListener("animationend", finish, { once: true });
      window.setTimeout(finish, 200);
    } else {
      removeFromState();
    }
  }

  /**
   * Filter tasks by the active sidebar view.
   */
  function filterByView(tasks, viewMode) {
    const todayKey = getTodayKey();

    if (viewMode === "today") {
      return tasks.filter((task) => task.dueDate === todayKey);
    }
    if (viewMode === "upcoming") {
      return tasks.filter((task) => !task.completed && task.dueDate && task.dueDate > todayKey);
    }
    if (viewMode === "completed") {
      return tasks.filter((task) => task.completed);
    }
    if (viewMode.startsWith("category:")) {
      const cat = viewMode.slice("category:".length);
      return tasks.filter((task) => task.category === cat);
    }
    return tasks;
  }

  /**
   * Filter tasks by toolbar status/priority filter.
   */
  function filterTasks(tasks, filterMode) {
    switch (filterMode) {
      case "active":
        return tasks.filter((task) => !task.completed);
      case "completed":
        return tasks.filter((task) => task.completed);
      case "high":
        return tasks.filter((task) => task.priority === "High");
      case "all":
      default:
        return tasks;
    }
  }

  /**
   * Search tasks by title, description, or category.
   */
  function searchTasks(tasks, query) {
    const normalized = typeof query === "string" ? query.trim().toLowerCase() : "";
    if (!normalized) return tasks;

    return tasks.filter((task) => {
      return (
        task.title.toLowerCase().includes(normalized) ||
        task.description.toLowerCase().includes(normalized) ||
        task.category.toLowerCase().includes(normalized)
      );
    });
  }

  /**
   * Return a sorted copy of tasks without mutating state.tasks.
   */
  function sortTasks(tasks, sortBy) {
    const copy = [...tasks];

    switch (sortBy) {
      case "oldest":
        return copy.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

      case "dueDate":
        return copy.sort((a, b) => {
          if (a.dueDate && b.dueDate) {
            if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
          } else if (a.dueDate) {
            return -1;
          } else if (b.dueDate) {
            return 1;
          }
          return Date.parse(b.createdAt) - Date.parse(a.createdAt);
        });

      case "priority":
        return copy.sort((a, b) => {
          const diff =
            (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
          if (diff !== 0) return diff;
          return Date.parse(b.createdAt) - Date.parse(a.createdAt);
        });

      case "alphabetical":
        return copy.sort((a, b) =>
          a.title.localeCompare(b.title, undefined, { sensitivity: "base" })
        );

      case "newest":
      default:
        return copy.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    }
  }

  /**
   * Update understated summary text and sidebar counts.
   */
  function updateStats() {
    const total = state.tasks.length;
    const completed = state.tasks.filter((task) => task.completed).length;
    const remaining = total - completed;
    const todayKey = getTodayKey();

    if (dom.taskSummary) {
      const taskWord = total === 1 ? "task" : "tasks";
      dom.taskSummary.textContent = `${total} ${taskWord} · ${completed} completed · ${remaining} remaining`;
    }

    if (dom.navCounts.inbox) dom.navCounts.inbox.textContent = String(total);
    if (dom.navCounts.today) {
      const todayCount = state.tasks.filter((t) => !t.completed && t.dueDate === todayKey).length;
      dom.navCounts.today.textContent = String(todayCount);
    }
    if (dom.navCounts.upcoming) {
      const upcomingCount = state.tasks.filter(
        (t) => !t.completed && t.dueDate && t.dueDate > todayKey
      ).length;
      dom.navCounts.upcoming.textContent = String(upcomingCount);
    }
    if (dom.navCounts.completed) {
      dom.navCounts.completed.textContent = String(completed);
    }

    CATEGORIES.forEach((cat) => {
      const el = dom.navCounts[cat];
      if (el) {
        el.textContent = String(
          state.tasks.filter((t) => !t.completed && t.category === cat).length
        );
      }
    });
  }

  function createIconSvg(paths) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.75");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    paths.forEach(({ tag, attrs }) => {
      const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
      Object.entries(attrs).forEach(([key, value]) => {
        el.setAttribute(key, value);
      });
      svg.appendChild(el);
    });

    return svg;
  }

  function createTaskRow(task, animateIn) {
    const li = document.createElement("li");
    li.className = "task-row";
    li.dataset.taskId = task.id;
    if (task.completed) li.classList.add("is-completed");
    if (animateIn) li.classList.add("is-entering");

    const left = document.createElement("div");
    left.className = "task-row-left";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-checkbox";
    checkbox.checked = task.completed;
    checkbox.setAttribute(
      "aria-label",
      task.completed
        ? `Mark "${task.title}" as active`
        : `Mark "${task.title}" as completed`
    );
    checkbox.addEventListener("change", () => toggleTask(task.id));

    const main = document.createElement("div");
    main.className = "task-main";

    const titleEl = document.createElement("p");
    titleEl.className = "task-title";
    titleEl.textContent = task.title;
    main.appendChild(titleEl);

    if (task.description) {
      const descEl = document.createElement("p");
      descEl.className = "task-description";
      descEl.textContent = task.description;
      main.appendChild(descEl);
    }

    const subline = document.createElement("div");
    subline.className = "task-subline";

    const categorySpan = document.createElement("span");
    categorySpan.textContent = task.category;

    const sep = document.createElement("span");
    sep.className = "meta-sep";
    sep.setAttribute("aria-hidden", "true");
    sep.textContent = "·";

    const prioritySpan = document.createElement("span");
    prioritySpan.className = `priority-text is-${task.priority.toLowerCase()}`;
    prioritySpan.textContent = task.priority;

    subline.append(categorySpan, sep, prioritySpan);
    main.appendChild(subline);
    left.append(checkbox, main);

    const right = document.createElement("div");
    right.className = "task-row-right";

    if (task.dueDate) {
      const dueLabel = formatDueDate(task.dueDate);
      const dueEl = document.createElement("span");
      dueEl.className = "task-due";
      if (!task.completed) {
        if (isOverdue(task.dueDate, task.completed)) {
          dueEl.classList.add("is-overdue");
        } else if (dueLabel === "Today") {
          dueEl.classList.add("is-today");
        }
      }
      dueEl.textContent = dueLabel;
      right.appendChild(dueEl);
    }

    const actions = document.createElement("div");
    actions.className = "task-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "row-action-btn";
    editBtn.setAttribute("aria-label", `Edit "${task.title}"`);
    editBtn.title = "Edit task";
    editBtn.appendChild(
      createIconSvg([
        { tag: "path", attrs: { d: "M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" } },
        { tag: "path", attrs: { d: "M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" } },
      ])
    );
    editBtn.addEventListener("click", () => openEditModal(task.id));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "row-action-btn is-delete";
    deleteBtn.setAttribute("aria-label", `Delete "${task.title}"`);
    deleteBtn.title = "Delete task";
    deleteBtn.appendChild(
      createIconSvg([
        { tag: "polyline", attrs: { points: "3 6 5 6 21 6" } },
        { tag: "path", attrs: { d: "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" } },
      ])
    );
    deleteBtn.addEventListener("click", () => openDeleteModal(task.id));

    actions.append(editBtn, deleteBtn);
    right.appendChild(actions);

    li.append(left, right);
    return li;
  }

  /**
   * Render visible tasks and empty state.
   */
  function renderTasks() {
    if (!dom.taskList) return;

    const scoped = filterByView(state.tasks, state.view);
    const filtered = filterTasks(scoped, state.filter);
    const searched = searchTasks(filtered, state.searchQuery);
    const visible = sortTasks(searched, state.sortBy);

    dom.taskList.replaceChildren();

    if (visible.length === 0) {
      dom.taskList.hidden = true;
      updateEmptyState();
      return;
    }

    dom.taskList.hidden = false;
    if (dom.emptyState) dom.emptyState.hidden = true;

    const fragment = document.createDocumentFragment();
    visible.forEach((task) => {
      const shouldAnimate = task.id === state.lastAddedId;
      fragment.appendChild(createTaskRow(task, shouldAnimate));
    });
    state.lastAddedId = null;

    dom.taskList.appendChild(fragment);
  }

  function updateEmptyState() {
    if (!dom.emptyState) return;
    dom.emptyState.hidden = false;

    const hasFiltersOrSearch =
      state.searchQuery.trim().length > 0 || state.filter !== "all";
    const isDefaultView = state.view === "inbox";

    if (state.tasks.length === 0 && isDefaultView && !hasFiltersOrSearch) {
      if (dom.emptyStateTitle) dom.emptyStateTitle.textContent = "No tasks yet";
      if (dom.emptyStateMessage) {
        dom.emptyStateMessage.textContent = "Add your first task to get started.";
      }
      if (dom.emptyStateCta) {
        dom.emptyStateCta.textContent = "+ Add task";
        dom.emptyStateCta.dataset.action = "open-composer";
      }
    } else if (hasFiltersOrSearch) {
      if (dom.emptyStateTitle) dom.emptyStateTitle.textContent = "No matching tasks";
      if (dom.emptyStateMessage) {
        dom.emptyStateMessage.textContent = "Try adjusting your search or filter.";
      }
      if (dom.emptyStateCta) {
        dom.emptyStateCta.textContent = "Clear filters";
        dom.emptyStateCta.dataset.action = "reset-filters";
      }
    } else {
      const viewName = VIEW_TITLES[state.view] || "this view";
      if (dom.emptyStateTitle) dom.emptyStateTitle.textContent = `No tasks in ${viewName}`;
      if (dom.emptyStateMessage) {
        dom.emptyStateMessage.textContent =
          state.view === "completed"
            ? "Completed tasks will appear here."
            : "Add a task or switch views from the sidebar.";
      }
      if (dom.emptyStateCta) {
        if (state.view === "completed") {
          dom.emptyStateCta.textContent = "View all tasks";
          dom.emptyStateCta.dataset.action = "go-inbox";
        } else {
          dom.emptyStateCta.textContent = "+ Add task";
          dom.emptyStateCta.dataset.action = "open-composer";
        }
      }
    }
  }

  function setActiveView(nextView) {
    state.view = nextView;
    if (nextView === "completed") {
      setActiveFilter("all", false);
    }

    dom.navItems.forEach((item) => {
      const isMatch = item.dataset.view === nextView;
      item.classList.toggle("is-active", isMatch);
      if (isMatch) {
        item.setAttribute("aria-current", "page");
      } else {
        item.removeAttribute("aria-current");
      }
    });

    if (dom.pageTitle) {
      dom.pageTitle.textContent = VIEW_TITLES[nextView] || "Tasks";
    }

    closeMobileSidebar();
    renderTasks();
  }

  function setActiveFilter(nextFilter, shouldRender = true) {
    state.filter = nextFilter;

    // If user chooses Active or High Priority while in Completed view, switch to Inbox
    if (state.view === "completed" && nextFilter !== "all" && nextFilter !== "completed") {
      state.view = "inbox";
      dom.navItems.forEach((item) => {
        const isMatch = item.dataset.view === "inbox";
        item.classList.toggle("is-active", isMatch);
        if (isMatch) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
      });
      if (dom.pageTitle) dom.pageTitle.textContent = VIEW_TITLES.inbox;
    }

    dom.filterButtons.forEach((btn) => {
      const isMatch = btn.dataset.filter === nextFilter;
      btn.classList.toggle("is-active", isMatch);
      btn.setAttribute("aria-pressed", String(isMatch));
    });

    if (shouldRender) renderTasks();
  }

  function openMobileSidebar() {
    if (!dom.sidebar || !dom.sidebarBackdrop || !dom.mobileMenuBtn) return;
    dom.sidebar.classList.add("is-open");
    dom.sidebarBackdrop.hidden = false;
    dom.mobileMenuBtn.setAttribute("aria-expanded", "true");
  }

  function closeMobileSidebar() {
    if (!dom.sidebar || !dom.sidebarBackdrop || !dom.mobileMenuBtn) return;
    dom.sidebar.classList.remove("is-open");
    dom.sidebarBackdrop.hidden = true;
    dom.mobileMenuBtn.setAttribute("aria-expanded", "false");
  }

  function openEditModal(taskId) {
    const task = state.tasks.find((item) => item.id === taskId);
    if (!task || !dom.editModal) return;

    state.lastFocusedElement = document.activeElement;
    if (dom.editTaskId) dom.editTaskId.value = task.id;
    if (dom.editTitle) dom.editTitle.value = task.title;
    if (dom.editDescription) dom.editDescription.value = task.description;
    if (dom.editCategory) dom.editCategory.value = task.category;
    if (dom.editPriority) dom.editPriority.value = task.priority;
    if (dom.editDueDate) dom.editDueDate.value = task.dueDate;

    setFieldError(dom.editTitle, dom.editTitleError, "");
    dom.editModal.hidden = false;
    if (dom.editTitle) dom.editTitle.focus();
  }

  function closeEditModal() {
    if (!dom.editModal || dom.editModal.hidden) return;
    dom.editModal.hidden = true;
    setFieldError(dom.editTitle, dom.editTitleError, "");
    if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === "function") {
      state.lastFocusedElement.focus();
      state.lastFocusedElement = null;
    }
  }

  function openDeleteModal(taskId) {
    const task = state.tasks.find((item) => item.id === taskId);
    if (!task || !dom.deleteModal) return;

    state.lastFocusedElement = document.activeElement;
    state.pendingDeleteId = task.id;

    if (dom.deleteTaskName) {
      dom.deleteTaskName.textContent = `"${task.title}"`;
    }

    dom.deleteModal.hidden = false;
    if (dom.deleteCancelBtn) dom.deleteCancelBtn.focus();
  }

  function closeDeleteModal() {
    if (!dom.deleteModal || dom.deleteModal.hidden) return;
    dom.deleteModal.hidden = true;
    state.pendingDeleteId = null;
    if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === "function") {
      state.lastFocusedElement.focus();
      state.lastFocusedElement = null;
    }
  }

  function initTheme() {
    let savedTheme = "light";
    try {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === "dark" || stored === "light") {
        savedTheme = stored;
      }
    } catch {
      savedTheme = "light";
    }
    applyTheme(savedTheme);
  }

  function applyTheme(theme) {
    const isDark = theme === "dark";
    if (isDark) {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }

    dom.themeToggles.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(isDark));
      btn.setAttribute(
        "aria-label",
        isDark ? "Switch to light mode" : "Switch to dark mode"
      );
    });

    if (dom.themeToggleLabel) {
      dom.themeToggleLabel.textContent = isDark ? "Light mode" : "Dark mode";
    }
  }

  function toggleTheme() {
    const isCurrentlyDark = document.documentElement.getAttribute("data-theme") === "dark";
    const nextTheme = isCurrentlyDark ? "light" : "dark";
    applyTheme(nextTheme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage errors for theme preference
    }
  }

  function bindEvents() {
    dom.themeToggles.forEach((btn) => btn.addEventListener("click", toggleTheme));

    // Sidebar navigation
    dom.navItems.forEach((item) => {
      item.addEventListener("click", () => {
        const nextView = item.dataset.view || "inbox";
        setActiveView(nextView);
      });
    });

    if (dom.mobileMenuBtn) {
      dom.mobileMenuBtn.addEventListener("click", () => {
        const isOpen = dom.sidebar && dom.sidebar.classList.contains("is-open");
        if (isOpen) closeMobileSidebar();
        else openMobileSidebar();
      });
    }

    if (dom.sidebarBackdrop) {
      dom.sidebarBackdrop.addEventListener("click", closeMobileSidebar);
    }

    // Inline Composer
    if (dom.composerTrigger) {
      dom.composerTrigger.addEventListener("click", openComposer);
    }

    if (dom.composerCancel) {
      dom.composerCancel.addEventListener("click", () => {
        closeComposer();
        if (dom.composerTrigger) dom.composerTrigger.focus();
      });
    }

    if (dom.taskForm) {
      dom.taskForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const created = addTask({
          title: dom.taskTitle ? dom.taskTitle.value : "",
          description: dom.taskDescription ? dom.taskDescription.value : "",
          category: dom.taskCategory ? dom.taskCategory.value : "Work",
          priority: dom.taskPriority ? dom.taskPriority.value : "Medium",
          dueDate: dom.taskDueDate ? dom.taskDueDate.value : "",
        });

        if (created) {
          const preservedCategory = dom.taskCategory ? dom.taskCategory.value : "Work";
          dom.taskForm.reset();
          if (dom.taskPriority) dom.taskPriority.value = "Medium";
          if (dom.taskCategory) {
            dom.taskCategory.value = state.view.startsWith("category:")
              ? preservedCategory
              : "Work";
          }
          setFieldError(dom.taskTitle, dom.titleError, "");
          if (dom.taskTitle) dom.taskTitle.focus();
        }
      });
    }

    if (dom.taskTitle) {
      dom.taskTitle.addEventListener("input", () => {
        if (dom.taskTitle.value.trim()) {
          setFieldError(dom.taskTitle, dom.titleError, "");
        }
      });
    }

    // Search
    if (dom.searchInput) {
      dom.searchInput.addEventListener("input", () => {
        state.searchQuery = dom.searchInput.value;
        if (dom.searchClear) {
          dom.searchClear.hidden = state.searchQuery.length === 0;
        }
        renderTasks();
      });
    }

    if (dom.searchClear) {
      dom.searchClear.addEventListener("click", () => {
        if (dom.searchInput) {
          dom.searchInput.value = "";
          dom.searchInput.focus();
        }
        state.searchQuery = "";
        dom.searchClear.hidden = true;
        renderTasks();
      });
    }

    // Filters
    dom.filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        setActiveFilter(btn.dataset.filter || "all");
      });
    });

    // Sort
    if (dom.sortSelect) {
      dom.sortSelect.addEventListener("change", () => {
        state.sortBy = dom.sortSelect.value || "newest";
        renderTasks();
      });
    }

    // Empty State CTA
    if (dom.emptyStateCta) {
      dom.emptyStateCta.addEventListener("click", () => {
        const action = dom.emptyStateCta.dataset.action;
        if (action === "reset-filters") {
          state.searchQuery = "";
          if (dom.searchInput) dom.searchInput.value = "";
          if (dom.searchClear) dom.searchClear.hidden = true;
          setActiveFilter("all");
        } else if (action === "go-inbox") {
          setActiveView("inbox");
        } else {
          openComposer();
        }
      });
    }

    // Edit Modal
    if (dom.editForm) {
      dom.editForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const taskId = dom.editTaskId ? dom.editTaskId.value : "";
        const updated = updateTask(taskId, {
          title: dom.editTitle ? dom.editTitle.value : "",
          description: dom.editDescription ? dom.editDescription.value : "",
          category: dom.editCategory ? dom.editCategory.value : "Work",
          priority: dom.editPriority ? dom.editPriority.value : "Medium",
          dueDate: dom.editDueDate ? dom.editDueDate.value : "",
        });
        if (updated) {
          closeEditModal();
        }
      });
    }

    if (dom.editTitle) {
      dom.editTitle.addEventListener("input", () => {
        if (dom.editTitle.value.trim()) {
          setFieldError(dom.editTitle, dom.editTitleError, "");
        }
      });
    }

    if (dom.editCloseBtn) dom.editCloseBtn.addEventListener("click", closeEditModal);
    if (dom.editCancelBtn) dom.editCancelBtn.addEventListener("click", closeEditModal);
    if (dom.editModal) {
      dom.editModal.addEventListener("click", (event) => {
        if (event.target === dom.editModal) closeEditModal();
      });
    }

    // Delete Modal
    if (dom.deleteCancelBtn) dom.deleteCancelBtn.addEventListener("click", closeDeleteModal);
    if (dom.deleteConfirmBtn) {
      dom.deleteConfirmBtn.addEventListener("click", () => {
        const targetId = state.pendingDeleteId;
        closeDeleteModal();
        if (targetId) deleteTask(targetId);
      });
    }
    if (dom.deleteModal) {
      dom.deleteModal.addEventListener("click", (event) => {
        if (event.target === dom.deleteModal) closeDeleteModal();
      });
    }

    // Escape closes modals, mobile drawer, or open composer
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (dom.deleteModal && !dom.deleteModal.hidden) {
        closeDeleteModal();
      } else if (dom.editModal && !dom.editModal.hidden) {
        closeEditModal();
      } else if (dom.sidebar && dom.sidebar.classList.contains("is-open")) {
        closeMobileSidebar();
      } else if (dom.taskForm && !dom.taskForm.hidden) {
        closeComposer();
        if (dom.composerTrigger) dom.composerTrigger.focus();
      }
    });
  }

  function init() {
    cacheDom();
    initTheme();
    loadTasks();
    bindEvents();
    renderTasks();
    updateStats();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
