const STORAGE_KEY = "personalFinanceTracker.expenses";
const BUDGET_KEY = "personalFinanceTracker.budget";
const THEME_KEY = "personalFinanceTracker.theme";

const categories = ["Food", "Travel", "Shopping", "Bills", "Health", "Education", "Entertainment", "Other"];
const categoryColors = {
  Food: "#246bfe",
  Travel: "#0f9f6e",
  Shopping: "#f59e0b",
  Bills: "#dc3545",
  Health: "#14b8a6",
  Education: "#8b5cf6",
  Entertainment: "#ec4899",
  Other: "#64748b"
};

let expenses = loadJson(STORAGE_KEY, []);
let monthlyBudget = Number(localStorage.getItem(BUDGET_KEY) || 0);

const elements = {
  budgetValue: document.getElementById("budgetValue"),
  spentValue: document.getElementById("spentValue"),
  remainingValue: document.getElementById("remainingValue"),
  transactionCount: document.getElementById("transactionCount"),
  spentNote: document.getElementById("spentNote"),
  largestCategory: document.getElementById("largestCategory"),
  budgetProgress: document.getElementById("budgetProgress"),
  budgetForm: document.getElementById("budgetForm"),
  budgetInput: document.getElementById("budgetInput"),
  expenseForm: document.getElementById("expenseForm"),
  expenseId: document.getElementById("expenseId"),
  titleInput: document.getElementById("titleInput"),
  amountInput: document.getElementById("amountInput"),
  categoryInput: document.getElementById("categoryInput"),
  dateInput: document.getElementById("dateInput"),
  submitBtn: document.getElementById("submitBtn"),
  cancelEditBtn: document.getElementById("cancelEditBtn"),
  formTitle: document.getElementById("formTitle"),
  searchInput: document.getElementById("searchInput"),
  filterCategory: document.getElementById("filterCategory"),
  tableBody: document.getElementById("expenseTableBody"),
  emptyState: document.getElementById("emptyState"),
  chart: document.getElementById("categoryChart"),
  chartLegend: document.getElementById("chartLegend"),
  exportCsvBtn: document.getElementById("exportCsvBtn"),
  themeToggleBtn: document.getElementById("themeToggleBtn")
};

function loadJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
  localStorage.setItem(BUDGET_KEY, String(monthlyBudget));
}

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(amount);
}

function formatDate(value) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date(`${value}T00:00:00`));
}

function setToday() {
  elements.dateInput.value = new Date().toISOString().slice(0, 10);
}

function filteredExpenses() {
  const query = elements.searchInput.value.trim().toLowerCase();
  const category = elements.filterCategory.value;

  return expenses.filter((expense) => {
    const matchesCategory = category === "All" || expense.category === category;
    const haystack = `${expense.title} ${expense.category}`.toLowerCase();
    return matchesCategory && haystack.includes(query);
  });
}

function getCategoryTotals(source = expenses) {
  return categories.reduce((totals, category) => {
    const sum = source
      .filter((expense) => expense.category === category)
      .reduce((amount, expense) => amount + expense.amount, 0);
    if (sum > 0) totals[category] = sum;
    return totals;
  }, {});
}

function renderSummary() {
  const totalSpent = expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const remaining = monthlyBudget - totalSpent;
  const categoryTotals = getCategoryTotals();
  const topCategory = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1])[0];
  const progress = monthlyBudget > 0 ? Math.min((totalSpent / monthlyBudget) * 100, 100) : 0;

  elements.budgetValue.textContent = formatCurrency(monthlyBudget);
  elements.budgetInput.value = monthlyBudget || "";
  elements.spentValue.textContent = formatCurrency(totalSpent);
  elements.remainingValue.textContent = formatCurrency(remaining);
  elements.remainingValue.style.color = remaining < 0 ? "var(--red)" : "var(--green)";
  elements.transactionCount.textContent = String(expenses.length);
  elements.budgetProgress.style.width = `${progress}%`;
  elements.spentNote.textContent = totalSpent
    ? `${Math.round(progress)}% of budget used`
    : "No expenses added yet";
  elements.largestCategory.textContent = topCategory
    ? `${topCategory[0]} leads at ${formatCurrency(topCategory[1])}`
    : "Start tracking today";
}

function renderTable() {
  const visibleExpenses = filteredExpenses().sort((a, b) => b.date.localeCompare(a.date));
  elements.tableBody.innerHTML = "";
  elements.emptyState.classList.toggle("hidden", visibleExpenses.length > 0);

  const fragment = document.createDocumentFragment();
  visibleExpenses.forEach((expense) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>
        <div class="expense-title">
          ${escapeHtml(expense.title)}
          <span>#${expense.id.slice(-6)}</span>
        </div>
      </td>
      <td><span class="badge">${expense.category}</span></td>
      <td>${formatDate(expense.date)}</td>
      <td>${formatCurrency(expense.amount)}</td>
      <td>
        <div class="table-actions">
          <button class="action-button edit-button" type="button" data-action="edit" data-id="${expense.id}">Edit</button>
          <button class="action-button delete-button" type="button" data-action="delete" data-id="${expense.id}">Delete</button>
        </div>
      </td>
    `;
    fragment.appendChild(row);
  });

  elements.tableBody.appendChild(fragment);
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function renderChart() {
  const canvas = elements.chart;
  const ctx = canvas.getContext("2d");
  const rect = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.max(320, Math.floor(rect.width * scale));
  canvas.height = Math.floor(260 * scale);
  ctx.scale(scale, scale);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const totals = Object.entries(getCategoryTotals());
  elements.chartLegend.innerHTML = "";

  if (!totals.length) {
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--muted");
    ctx.font = "700 15px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Add expenses to see your spending chart", rect.width / 2, 130);
    return;
  }

  const total = totals.reduce((sum, [, amount]) => sum + amount, 0);
  const centerX = rect.width / 2;
  const centerY = 124;
  const radius = Math.min(96, rect.width / 3.8);
  let startAngle = -Math.PI / 2;

  totals.forEach(([category, amount]) => {
    const slice = (amount / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, radius, startAngle, startAngle + slice);
    ctx.closePath();
    ctx.fillStyle = categoryColors[category];
    ctx.fill();
    startAngle += slice;

    const item = document.createElement("span");
    item.className = "legend-item";
    item.innerHTML = `<span class="legend-dot" style="background:${categoryColors[category]}"></span>${category} · ${formatCurrency(amount)}`;
    elements.chartLegend.appendChild(item);
  });

  ctx.beginPath();
  ctx.arc(centerX, centerY, radius * 0.58, 0, Math.PI * 2);
  ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--surface");
  ctx.fill();
  ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--text");
  ctx.font = "800 22px Inter, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(formatCurrency(total), centerX, centerY + 6);
}

function render() {
  renderSummary();
  renderTable();
  renderChart();
}

function resetForm() {
  elements.expenseForm.reset();
  elements.expenseId.value = "";
  elements.formTitle.textContent = "Add Expense";
  elements.submitBtn.textContent = "Add Expense";
  elements.cancelEditBtn.classList.add("hidden");
  setToday();
}

function handleExpenseSubmit(event) {
  event.preventDefault();
  const id = elements.expenseId.value || createId();
  const expense = {
    id,
    title: elements.titleInput.value.trim(),
    amount: Number(elements.amountInput.value),
    category: elements.categoryInput.value,
    date: elements.dateInput.value
  };

  if (!expense.title || !expense.amount || !expense.date) return;

  const existingIndex = expenses.findIndex((item) => item.id === id);
  if (existingIndex >= 0) {
    expenses[existingIndex] = expense;
  } else {
    expenses.push(expense);
  }

  saveState();
  resetForm();
  render();
}

function handleBudgetSubmit(event) {
  event.preventDefault();
  monthlyBudget = Math.max(0, Number(elements.budgetInput.value || 0));
  saveState();
  renderSummary();
}

function handleTableClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const expense = expenses.find((item) => item.id === button.dataset.id);
  if (!expense) return;

  if (button.dataset.action === "delete") {
    expenses = expenses.filter((item) => item.id !== expense.id);
    saveState();
    render();
    return;
  }

  elements.expenseId.value = expense.id;
  elements.titleInput.value = expense.title;
  elements.amountInput.value = expense.amount;
  elements.categoryInput.value = expense.category;
  elements.dateInput.value = expense.date;
  elements.formTitle.textContent = "Edit Expense";
  elements.submitBtn.textContent = "Update Expense";
  elements.cancelEditBtn.classList.remove("hidden");
  elements.titleInput.focus();
}

function exportCsv() {
  if (!expenses.length) return;
  const rows = [
    ["Title", "Amount", "Category", "Date"],
    ...expenses.map((expense) => [expense.title, expense.amount, expense.category, expense.date])
  ];
  const csv = rows
    .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "finance-expenses.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

function applyTheme(theme) {
  document.body.classList.toggle("dark", theme === "dark");
  elements.themeToggleBtn.querySelector("span").textContent = theme === "dark" ? "◐" : "☀";
  localStorage.setItem(THEME_KEY, theme);
  requestAnimationFrame(renderChart);
}

elements.expenseForm.addEventListener("submit", handleExpenseSubmit);
elements.budgetForm.addEventListener("submit", handleBudgetSubmit);
elements.tableBody.addEventListener("click", handleTableClick);
elements.searchInput.addEventListener("input", renderTable);
elements.filterCategory.addEventListener("change", renderTable);
elements.cancelEditBtn.addEventListener("click", resetForm);
elements.exportCsvBtn.addEventListener("click", exportCsv);
elements.themeToggleBtn.addEventListener("click", () => {
  applyTheme(document.body.classList.contains("dark") ? "light" : "dark");
});
window.addEventListener("resize", renderChart);

applyTheme(localStorage.getItem(THEME_KEY) || "light");
resetForm();
render();
