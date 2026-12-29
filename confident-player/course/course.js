(function (global) {
  "use strict";

  var STORAGE_KEY = "unshakableAthleteProgress";
  var ACTIVITY_KEY_PREFIX = "unshakableAthleteActivity:";

  function getProgress() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch (e) {
      return {};
    }
  }

  function setModuleComplete(moduleId) {
    var p = getProgress();
    p[moduleId] = true;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  }

  function isModuleComplete(moduleId) {
    return Boolean(getProgress()[moduleId]);
  }

  function renderModuleGrid(modules) {
    var progress = getProgress();
    var done = 0;
    modules.forEach(function (m) {
      if (progress[m.id]) done++;
    });
    var pct = Math.round((done / modules.length) * 100);
    var fill = document.getElementById("progressFill");
    var label = document.getElementById("progressLabel");
    if (fill) fill.style.width = pct + "%";
    if (label) label.textContent = done + " of " + modules.length + " modules complete";

    modules.forEach(function (m) {
      var card = document.getElementById("card-" + m.id);
      if (!card) return;
      if (progress[m.id]) card.classList.add("done");
    });
  }

  function saveActivity(key, value) {
    localStorage.setItem(ACTIVITY_KEY_PREFIX + key, value);
  }

  function loadActivity(key) {
    return localStorage.getItem(ACTIVITY_KEY_PREFIX + key) || "";
  }

  function wireActivityTextareas() {
    var boxes = document.querySelectorAll("textarea[data-activity-key]");
    boxes.forEach(function (box) {
      var key = box.getAttribute("data-activity-key");
      box.value = loadActivity(key);
      var note = box.parentElement.querySelector(".saved-note");
      var timer = null;
      box.addEventListener("input", function () {
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () {
          saveActivity(key, box.value);
          if (note) {
            note.textContent = "Saved on this device";
            setTimeout(function () { if (note) note.textContent = ""; }, 2000);
          }
        }, 400);
      });
    });
  }

  function initQuiz(containerId, questions, moduleId, passLabel) {
    var container = document.getElementById(containerId);
    if (!container) return;
    var answers = new Array(questions.length).fill(null);

    questions.forEach(function (q, qi) {
      var item = document.createElement("div");
      item.className = "qitem";
      var p = document.createElement("p");
      p.className = "qtext";
      p.textContent = (qi + 1) + ". " + q.q;
      item.appendChild(p);
      q.options.forEach(function (opt, oi) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "qopt";
        btn.textContent = opt;
        btn.addEventListener("click", function () {
          if (answers[qi] !== null) return;
          answers[qi] = oi;
          var buttons = item.querySelectorAll(".qopt");
          buttons.forEach(function (b, bi) {
            b.disabled = true;
            if (bi === q.correct) b.classList.add("correct");
            else if (bi === oi) b.classList.add("incorrect");
          });
          maybeFinish();
        });
        item.appendChild(btn);
      });
      container.appendChild(item);
    });

    function maybeFinish() {
      if (answers.some(function (a) { return a === null; })) return;
      var score = 0;
      questions.forEach(function (q, qi) {
        if (answers[qi] === q.correct) score++;
      });
      var result = document.getElementById(containerId + "-result");
      if (result) {
        result.classList.add("show");
        result.innerHTML =
          '<div class="score">' + score + " / " + questions.length + "</div>" +
          "<p>" + (score === questions.length
            ? "Perfect score. " + (passLabel || "Module complete.")
            : "Nice work, review any missed ones above whenever you want, your progress is still saved.") + "</p>";
      }
      if (moduleId) setModuleComplete(moduleId);
    }
  }

  global.CourseProgress = {
    isModuleComplete: isModuleComplete,
    setModuleComplete: setModuleComplete,
    renderModuleGrid: renderModuleGrid,
    wireActivityTextareas: wireActivityTextareas,
    initQuiz: initQuiz,
  };
})(window);
