import "./style.css";

const TOKEN_KEY = "auth_token";

const app = document.querySelector("#app");

app.innerHTML = `
  <header class="top">
    <div>
      <h1>Octop Theme Starter</h1>
      <p class="lead">最小前端：探活、登录、列出当前用户能看到的专家。</p>
    </div>
    <div class="row">
      <button id="loginBtn" type="button">登录</button>
      <button id="logoutBtn" type="button">退出</button>
    </div>
  </header>

  <section class="card">
    <h2>当前用户</h2>
    <p id="userLine" class="muted">尚未登录</p>
  </section>

  <section class="card">
    <h2>GET /api/health</h2>
    <pre id="healthBox">加载中…</pre>
  </section>

  <section class="card">
    <h2>专家</h2>
    <div id="agentBox" class="muted">登录后显示。</div>
  </section>

  <section class="card">
    <h2>接下来可以改什么</h2>
    <ul>
      <li>在 <code>src/main.js</code> 里接聊天、WebSocket 或自己的页面路由。</li>
      <li><code>/api/</code>、<code>/ws</code>、<code>/.well-known/</code> 留给 Octop。</li>
      <li>改完后执行 <code>npm run build</code>，再把主题目录装回 Octop。</li>
    </ul>
  </section>

  <div id="loginMask" class="login-mask">
    <form id="loginForm" class="card login-card">
      <h2>登录 Octop</h2>
      <input id="loginUser" name="username" placeholder="用户名" autocomplete="username" required />
      <input id="loginPass" name="password" type="password" placeholder="密码" autocomplete="current-password" required />
      <div id="loginErr" class="error"></div>
      <div class="row">
        <button class="primary" type="submit">登录</button>
        <button id="loginCancel" type="button">取消</button>
      </div>
    </form>
  </div>
`;

const $ = (id) => document.getElementById(id);

function getToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || "";
}

function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

function rememberRotatedToken(response) {
  const next = response.headers.get("X-Octop-Access-Token");
  if (next) setToken(next);
}

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch(`/api${path}`, { ...options, headers });
  rememberRotatedToken(response);
  if (response.status === 401) {
    openLogin();
    throw new Error("unauthorized");
  }
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `HTTP ${response.status}`);
  }
  if (response.status === 204) return null;
  return response.json();
}

function openLogin() {
  $("loginMask").classList.add("open");
  $("loginUser").focus();
}

function closeLogin() {
  $("loginMask").classList.remove("open");
  $("loginErr").textContent = "";
}

function renderUser(user) {
  if (!user) {
    $("userLine").textContent = "尚未登录";
    $("userLine").className = "muted";
    return;
  }
  $("userLine").className = "status-ok";
  $("userLine").textContent = `${user.display_name || user.username} · ${user.role || "user"}`;
}

function renderAgents(agents) {
  const box = $("agentBox");
  if (!agents.length) {
    box.className = "muted";
    box.textContent = "当前账号下还没有专家。";
    return;
  }
  box.className = "";
  box.innerHTML = `<ul>${agents
    .map((agent) => `<li>${escapeHtml(agent.name || agent.agent_id)}</li>`)
    .join("")}</ul>`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function loadHealth() {
  try {
    const health = await api("/health");
    $("healthBox").textContent = JSON.stringify(health, null, 2);
  } catch (error) {
    $("healthBox").textContent = error.message;
  }
}

async function loadSession() {
  if (!getToken()) {
    renderUser(null);
    $("agentBox").className = "muted";
    $("agentBox").textContent = "登录后显示。";
    return;
  }
  try {
    const me = await api("/auth/me");
    renderUser(me);
    const agents = await api("/agents");
    renderAgents(Array.isArray(agents) ? agents : []);
  } catch (error) {
    if (error.message !== "unauthorized") {
      $("agentBox").className = "muted";
      $("agentBox").textContent = error.message;
    }
  }
}

$("loginBtn").onclick = () => openLogin();
$("loginCancel").onclick = () => closeLogin();
$("logoutBtn").onclick = async () => {
  try {
    if (getToken()) await api("/auth/logout", { method: "POST" });
  } catch {
    // Token may already be invalid; still clear local state.
  }
  clearToken();
  renderUser(null);
  $("agentBox").className = "muted";
  $("agentBox").textContent = "登录后显示。";
};

$("loginForm").onsubmit = async (event) => {
  event.preventDefault();
  $("loginErr").textContent = "";
  try {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: $("loginUser").value.trim(),
        password: $("loginPass").value,
      }),
    });
    rememberRotatedToken(response);
    const data = await response.json();
    if (!response.ok || !data.access_token) {
      throw new Error(data.error?.message || data.message || data.detail || "登录失败");
    }
    setToken(data.access_token);
    $("loginPass").value = "";
    closeLogin();
    await loadSession();
  } catch (error) {
    $("loginErr").textContent = error.message;
  }
};

async function start() {
  await loadHealth();
  await loadSession();
  if (!getToken()) openLogin();
}

start();
