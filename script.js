const roleButtons = document.querySelectorAll(".role-option");
const accountTabs = document.querySelectorAll(".account-tab");
const planButtons = document.querySelectorAll(".plan-card");
const loginForm = document.querySelector("#loginForm");
const registerForm = document.querySelector("#registerForm");
const paymentForm = document.querySelector("#paymentForm");
const formMessage = document.querySelector("#formMessage");
const registerMessage = document.querySelector("#registerMessage");
const paymentMessage = document.querySelector("#paymentMessage");
const dashboardPreview = document.querySelector("#dashboardPreview");
const welcomeTitle = document.querySelector("#welcomeTitle");
const taskList = document.querySelector("#taskList");
const togglePassword = document.querySelector("#togglePassword");
const passwordInput = document.querySelector("#password");
const logoutButton = document.querySelector("#logoutButton");
const payAmount = document.querySelector("#payAmount");
const receiptFile = document.querySelector("#receiptFile");
const childNameLabel = document.querySelector("#childNameLabel");
const childNameInput = document.querySelector("#childName");

const API_BASE = location.protocol === "file:" ? "http://127.0.0.1:5174" : "";

let selectedRole = "parent";
let selectedPlan = "شهري";
let selectedPrice = "25";

const tasks = {
  parent: [
    ["حلقة الطفل القادمة", "اليوم 5:00 مساءً"],
    ["مقدار الحفظ", "سورة النبأ: 1-10"],
    ["المراجعة المطلوبة", "آخر خمسة أوجه"],
  ],
  teacher: [
    ["طلاب حلقة اليوم", "8 طلاب"],
    ["تقييم التلاوة", "3 تسجيلات جديدة"],
    ["إرسال تقرير", "لأولياء الأمور"],
  ],
};

async function api(path, body) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("السيرفر غير شغال. شغل الأمر: node server.js ثم افتح http://127.0.0.1:5174");
  }

  const text = await response.text();
  let data = {};

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error("السيرفر رجع جواب غير صحيح. افتح الموقع من http://127.0.0.1:5174 وليس file://");
    }
  }

  if (!response.ok) throw new Error(data.message || "حدث خطأ غير متوقع في السيرفر.");
  return data;
}

function setView(view) {
  const isLogin = view === "login";
  loginForm.hidden = !isLogin;
  registerForm.hidden = isLogin;
  formMessage.textContent = "";
  registerMessage.textContent = "";

  accountTabs.forEach((button) => {
    button.classList.toggle("active", button.dataset.view === view);
  });
}

function setRole(role) {
  selectedRole = role;
  roleButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.role === role);
  });
  childNameLabel.hidden = role === "teacher";
  childNameInput.required = role !== "teacher";
}

function renderDashboard(account) {
  const roleLabel = account.role === "parent" ? "ولي الأمر" : "المعلم";
  welcomeTitle.textContent = `مرحباً ${roleLabel} | ${account.name}`;
  taskList.innerHTML = tasks[account.role]
    .map(([title, meta]) => `<div class="task-item"><strong>${title}</strong><span>${meta}</span></div>`)
    .join("");
  loginForm.hidden = true;
  registerForm.hidden = true;
  dashboardPreview.hidden = false;
}

accountTabs.forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
roleButtons.forEach((button) => button.addEventListener("click", () => setRole(button.dataset.role)));

planButtons.forEach((button) => {
  button.addEventListener("click", () => {
    selectedPlan = button.dataset.plan;
    selectedPrice = button.dataset.price;
    payAmount.textContent = `${selectedPrice}$`;
    planButtons.forEach((item) => item.classList.toggle("active", item === button));
  });
});

togglePassword.addEventListener("click", () => {
  const show = passwordInput.type === "password";
  passwordInput.type = show ? "text" : "password";
  togglePassword.textContent = show ? "إخفاء" : "عرض";
});

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const account = {
    role: selectedRole,
    name: document.querySelector("#fullName").value.trim(),
    childName: childNameInput.value.trim(),
    email: document.querySelector("#registerEmail").value.trim().toLowerCase(),
    phone: document.querySelector("#registerPhone").value.trim(),
    password: document.querySelector("#registerPassword").value.trim(),
  };

  if (!account.name || !account.email || !account.phone || !account.password || (account.role === "parent" && !account.childName)) {
    registerMessage.textContent = "يرجى تعبئة بيانات الحساب المطلوبة.";
    registerMessage.classList.remove("success");
    return;
  }

  try {
    await api("/api/register", account);
    registerForm.reset();
    document.querySelector("#email").value = account.email;
    setView("login");
    formMessage.textContent = "تم إنشاء الحساب على السيرفر. أدخل كلمة المرور لتسجيل الدخول.";
    formMessage.classList.add("success");
  } catch (error) {
    registerMessage.textContent = error.message;
    registerMessage.classList.remove("success");
  }
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = document.querySelector("#email").value.trim().toLowerCase();
  const password = passwordInput.value.trim();

  try {
    const data = await api("/api/login", { email, password, role: selectedRole });
    sessionStorage.setItem("ahl-alathar-session", JSON.stringify(data.user));
    renderDashboard(data.user);
  } catch (error) {
    formMessage.textContent = error.message;
    formMessage.classList.remove("success");
  }
});

paymentForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const studentName = document.querySelector("#studentName").value.trim();
  const phone = document.querySelector("#guardianPhone").value.trim();
  if (!studentName || !phone || receiptFile.files.length === 0) {
    paymentMessage.textContent = "يرجى إدخال اسم الطالب ورقم ولي الأمر وإرفاق إيصال التحويل.";
    paymentMessage.classList.remove("success");
    return;
  }
  paymentMessage.textContent = `تم استلام طلب اشتراك ${selectedPlan} بقيمة ${selectedPrice}$، وسيتم مراجعة الإيصال.`;
  paymentMessage.classList.add("success");
  paymentForm.reset();
});

logoutButton.addEventListener("click", () => {
  sessionStorage.removeItem("ahl-alathar-session");
  dashboardPreview.hidden = true;
  setView("login");
  loginForm.reset();
});

setRole("parent");

const savedSession = JSON.parse(sessionStorage.getItem("ahl-alathar-session") || "null");
if (savedSession) renderDashboard(savedSession);
