(function () {
  var S = window.AdminShared;
  var EVENT_LABELS = {
    "login.success": "登入成功",
    "login.failure:bad_password": "登入失敗（密碼錯誤）",
    "login.failure:disabled": "登入失敗（帳號停用）",
    "login.failure:unknown": "登入失敗（查無帳號）",
    logout: "登出"
  };
  var state = {
    q: "",
    event: "",
    from: "",
    to: "",
    userId: "",
    page: 1,
    pageSize: 20,
    total: 0,
    items: []
  };
  var loadToken = 0;
  var bodyEl = document.getElementById("activity-body");
  var pagerMeta = document.getElementById("pager-meta");
  var prevBtn = document.getElementById("prev-page");
  var nextBtn = document.getElementById("next-page");
  var searchInput = document.getElementById("search-input");
  var eventFilter = document.getElementById("event-filter");
  var fromDate = document.getElementById("from-date");
  var toDate = document.getElementById("to-date");
  var pageSizeSelect = document.getElementById("page-size");
  var refreshBtn = document.getElementById("refresh-btn");

  function eventKey(item) {
    return item.action === "login.failure" ? item.action + ":" + (item.detail || "") : item.action;
  }

  function eventLabel(item) {
    return EVENT_LABELS[eventKey(item)] || item.action || "—";
  }

  function shortAgent(value) {
    var text = String(value || "").trim();
    if (!text) return "—";
    return text.length > 42 ? text.slice(0, 42) + "…" : text;
  }

  function render() {
    var pages = Math.max(1, Math.ceil(state.total / state.pageSize) || 1);
    if (!state.items.length) {
      bodyEl.innerHTML = '<tr><td colspan="6"><p class="empty">' +
        (state.total ? "沒有符合條件的記錄。" : "尚無操作記錄。") + "</p></td></tr>";
    } else {
      bodyEl.innerHTML = state.items.map(function (item) {
        var when = item.createdAt ? S.formatDate(item.createdAt, true) : "—";
        var agent = String(item.userAgent || "");
        return "<tr>" +
          "<td>" + S.esc(when) + "</td>" +
          "<td>" + S.esc(item.username || "—") + "</td>" +
          "<td>" + S.esc(item.displayName || "—") + "</td>" +
          "<td>" + S.esc(eventLabel(item)) + "</td>" +
          "<td>" + S.esc(item.ip || "—") + "</td>" +
          '<td title="' + S.esc(agent) + '">' + S.esc(shortAgent(agent)) + "</td>" +
          "</tr>";
      }).join("");
    }
    pagerMeta.textContent = "共 " + state.total + " 筆, 第 " + state.page + "/" + pages + " 頁";
    prevBtn.disabled = state.page <= 1;
    nextBtn.disabled = state.page >= pages;
  }

  function queryString() {
    var params = new URLSearchParams();
    if (state.userId) params.set("userId", state.userId);
    if (state.q.trim()) params.set("q", state.q.trim());
    if (state.event) {
      var parts = state.event.split(":");
      if (parts[0]) params.set("action", parts[0]);
      if (parts[1]) params.set("detail", parts[1]);
    }
    if (state.from) params.set("from", state.from);
    if (state.to) params.set("to", state.to);
    params.set("limit", String(state.pageSize));
    params.set("offset", String((state.page - 1) * state.pageSize));
    return params.toString();
  }

  function subjectLine(subject) {
    if (!subject) return "";
    var account = subject.username ? "@" + subject.username : "";
    var name = subject.displayName ? "（" + subject.displayName + "）" : "";
    if (!account && !name) return "";
    return "正在查看 " + account + name + "的記錄";
  }

  function renderSubject(subject) {
    var bar = document.getElementById("user-filter");
    var text = document.getElementById("user-filter-text");
    var line = state.userId ? subjectLine(subject) : "";
    if (!line) {
      bar.hidden = true;
      text.textContent = "";
      return;
    }
    text.textContent = line;
    bar.hidden = false;
  }

  function load() {
    var token = ++loadToken;
    return S.api("/api/activity?" + queryString()).then(function (payload) {
      if (token !== loadToken) return;
      state.total = Number(payload.total) || 0;
      state.items = payload.items || [];
      var pages = Math.max(1, Math.ceil(state.total / state.pageSize) || 1);
      if (state.page > pages) {
        state.page = pages;
        return load();
      }
      renderSubject(payload.subject);
      render();
    });
  }

  var searchTimer = null;
  searchInput.addEventListener("input", function () {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      state.q = searchInput.value;
      state.page = 1;
      load().catch(showError);
    }, 180);
  });

  eventFilter.addEventListener("change", function () {
    state.event = eventFilter.value;
    state.page = 1;
    load().catch(showError);
  });

  fromDate.addEventListener("change", function () {
    state.from = fromDate.value;
    state.page = 1;
    load().catch(showError);
  });

  toDate.addEventListener("change", function () {
    state.to = toDate.value;
    state.page = 1;
    load().catch(showError);
  });

  pageSizeSelect.addEventListener("change", function () {
    state.pageSize = Number(pageSizeSelect.value) || 20;
    state.page = 1;
    load().catch(showError);
  });

  prevBtn.addEventListener("click", function () {
    if (state.page <= 1) return;
    state.page -= 1;
    load().catch(showError);
  });

  nextBtn.addEventListener("click", function () {
    state.page += 1;
    load().catch(showError);
  });

  refreshBtn.addEventListener("click", function () {
    load().catch(showError);
  });

  document.getElementById("clear-user-filter").addEventListener("click", function () {
    state.userId = "";
    state.page = 1;
    var url = new URL(location.href);
    url.searchParams.delete("userId");
    var query = url.searchParams.toString();
    history.replaceState(null, "", url.pathname + (query ? "?" + query : ""));
    load().catch(showError);
  });

  function showError(error) {
    if (!error || error.message === "unauthorized") return;
    S.toast(error.message || "無法載入操作記錄", true);
  }

  var initial = new URLSearchParams(location.search);
  state.userId = initial.get("userId") || "";

  S.bindLogout();
  S.ensureAuth()
    .then(function () {
      return load();
    })
    .catch(showError);
})();
