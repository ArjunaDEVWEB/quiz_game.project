// Quiz Game JavaScript
// made by: ArjunaDEVWEB (github.com/ArjunaDEVWEB)
// version: 1.0
// date: 2024-06-15
// This script handles the quiz game logic, including question management, user interactions, and result calculations.
//feel free to modify and use this code for your own quiz game projects.

const QUIZ_QUESTION_COUNT = 25;

//false this configuration if you want to keep the original order of questions and options
const SHUFFLE_QUESTIONS = true;
const SHUFFLE_OPTIONS = true;

// every question must have exactly this many options (one per answer button)
const REQUIRED_OPTION_COUNT = 5;

// questions that passed validation; the quiz is built from this list
let questionPool = [];

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}

// used to spot duplicates: ignores case, extra spaces and trailing punctuation
function normalizeQuestionText(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[?.!\s]+$/, "");
}

// checks the question bank and returns { ok, validQuestions, problems, fatalError }
// invalid or duplicate questions are skipped; the quiz can only start if
// at least QUIZ_QUESTION_COUNT valid questions remain
function validateQuestionBank(bank) {
  const result = { ok: false, validQuestions: [], problems: [], fatalError: "" };

  if (!Array.isArray(bank)) {
    result.fatalError =
      "QUESTION_BANK is missing or is not an array. Check that QUESTION_BANK.js loaded correctly.";
    return result;
  }

  const seenQuestions = new Map();

  bank.forEach((q, index) => {
    const number = index + 1;
    const errors = [];

    if (!q || typeof q !== "object") {
      result.problems.push({ number, question: "(not an object)", errors: ["entry is not a question object"] });
      return;
    }

    if (!isNonEmptyString(q.question)) {
      errors.push("question text is missing or empty");
    }

    if (!Array.isArray(q.options)) {
      errors.push("options is missing or is not an array");
    } else {
      if (q.options.length !== REQUIRED_OPTION_COUNT) {
        errors.push(
          "has " + q.options.length + " options, expected exactly " + REQUIRED_OPTION_COUNT,
        );
      }
      if (!q.options.every(isNonEmptyString)) {
        errors.push("one or more options are empty or not text");
      }
    }

    const optionCount = Array.isArray(q.options) ? q.options.length : 0;
    if (
      !Number.isInteger(q.correctIndex) ||
      q.correctIndex < 0 ||
      q.correctIndex >= optionCount
    ) {
      errors.push(
        "correctIndex " + JSON.stringify(q.correctIndex) +
          " does not point to an option (must be 0 to " + (optionCount - 1) + ")",
      );
    }

    if (!isNonEmptyString(q.explanation)) {
      errors.push("explanation is missing or empty");
    }

    if (isNonEmptyString(q.question)) {
      const key = normalizeQuestionText(q.question);
      if (seenQuestions.has(key)) {
        errors.push("duplicate of question #" + seenQuestions.get(key));
      } else if (errors.length === 0) {
        seenQuestions.set(key, number);
      }
    }

    if (errors.length > 0) {
      result.problems.push({
        number,
        question: isNonEmptyString(q.question) ? q.question : "(no question text)",
        errors,
      });
    } else {
      result.validQuestions.push(q);
    }
  });

  if (result.validQuestions.length < QUIZ_QUESTION_COUNT) {
    result.fatalError =
      "Only " + result.validQuestions.length + " valid question(s) found, but the quiz needs at least " +
      QUIZ_QUESTION_COUNT + ".";
    return result;
  }

  result.ok = true;
  return result;
}

function reportQuestionBankValidation(validation) {
  validation.problems.forEach((p) => {
    console.warn(
      "[Question bank] Skipped question #" + p.number + ' "' + p.question + '": ' +
        p.errors.join("; "),
    );
  });

  if (!validation.ok) {
    console.error("[Question bank] Quiz cannot start: " + validation.fatalError);
    return;
  }

  if (validation.problems.length > 0) {
    console.warn(
      "[Question bank] " + validation.problems.length + " question(s) skipped. Using " +
        validation.validQuestions.length + " valid questions.",
    );
  } else {
    console.info(
      "[Question bank] OK: " + validation.validQuestions.length + " questions passed validation.",
    );
  }
}

// fisher–Yates shuffle algorithm
function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = arr[i];
    arr[i] = arr[j];
    arr[j] = temp;
  }
  return arr;
}

// builds the quiz copy of a bank question with its options in the given order.
// optionOrder[i] is the bank position of the option shown at position i,
// e.g. [2, 0, 4, 1, 3] shows bank option 2 first. bankIndex and optionOrder
// are kept on the copy so the quiz can be saved and rebuilt exactly.
function buildQuestionFromBank(q, bankIndex, optionOrder) {
  return {
    question: q.question,
    category: q.category,
    options: optionOrder.map((bankOption) => q.options[bankOption]),
    correctIndex: optionOrder.indexOf(q.correctIndex),
    explanation: q.explanation,
    bankIndex: bankIndex,
    optionOrder: [...optionOrder],
  };
}

function shuffleQuestionOptions(q, bankIndex) {
  const optionOrder = shuffleArray(q.options.map((text, idx) => idx));
  return buildQuestionFromBank(q, bankIndex, optionOrder);
}

function buildShuffledQuiz() {
  const quiz = questionPool.map((q) => {
    const bankIndex = QUESTION_BANK.indexOf(q);
    return SHUFFLE_OPTIONS
      ? shuffleQuestionOptions(q, bankIndex)
      : buildQuestionFromBank(q, bankIndex, q.options.map((text, idx) => idx));
  });
  if (SHUFFLE_QUESTIONS) shuffleArray(quiz);
  return quiz.slice(0, QUIZ_QUESTION_COUNT);
}

let activeQuestions = [];

const TOTAL_QUESTIONS = QUIZ_QUESTION_COUNT;
const TOTAL_TIME = 25 * 60;
const POINTS_PER_QUESTION = 4;
const ANSWER_LETTERS = ["A", "B", "C", "D", "E"];

let currentQuestionIndex = 0;
let userAnswers = Array(TOTAL_QUESTIONS).fill(null);
let markedQuestions = new Set();
let isSubmitted = false;
let timeRemaining = TOTAL_TIME;
let timerInterval = null;
// Date.now() value at which the running timer reaches 00:00 (null when stopped)
let quizEndTime = null;
let notificationTimeout = null;

const el = (id) => document.getElementById(id);

const currentScoreEl = el("current-score");
const quizTimerEl = el("quiz-timer");
const totalQuestionsEl = el("total-questions");
const answeredCountEl = el("answered-count");
const remainingCountEl = el("remaining-count");

const progressPercentageEl = el("progress-percentage");
const progressContainerEl = el("progress-container");
const progressBarEl = el("progress-bar");

const questionNumberEl = document.querySelector(".question-number");
const questionStatusEl = el("question-status");
const markQuestionBtn = el("mark-question-btn");
const questionTitleEl = el("question-title");
const questionDescriptionEl = el("question-description");

const answerButtons = [
  el("answer-1"),
  el("answer-2"),
  el("answer-3"),
  el("answer-4"),
  el("answer-5"),
];
const answerTextEls = [
  el("answer-text-1"),
  el("answer-text-2"),
  el("answer-text-3"),
  el("answer-text-4"),
  el("answer-text-5"),
];

const feedbackMessageEl = el("feedback-message");

const prevBtn = el("previous-question-btn");
const clearAnswerBtn = el("clear-answer-btn");
const nextBtn = el("next-question-btn");

const togglePaletteBtn = el("toggle-palette-btn");
const questionPaletteEl = el("question-palette");
const paletteButtons = document.querySelectorAll(".question-nav-item");

const restartQuizBtn = el("restart-quiz-btn");
const submitQuizBtn = el("submit-quiz-btn");

const submitDialog = el("submit-confirmation");
const confirmationMessageEl = el("confirmation-message");
const unansweredWarningEl = el("unanswered-warning");
const cancelSubmitBtn = el("cancel-submit-btn");
const confirmSubmitBtn = el("confirm-submit-btn");

const resultContainerEl = el("result-container");
const resultMessageEl = el("result-message");
const finalScoreEl = el("final-score");
const finalPercentageEl = el("final-percentage");
const gradeLabelEl = el("grade-label");
const correctCountEl = el("correct-count");
const incorrectCountEl = el("incorrect-count");
const finalUnansweredCountEl = el("final-unanswered-count");
const finalTotalQuestionsEl = el("final-total-questions");
const totalTimeTakenEl = el("total-time-taken");
const averageTimeEl = el("average-time");
const reviewAnswersBtn = el("review-answers-btn");
const playAgainBtn = el("play-again-btn");

const reviewContainerEl = el("review-container");
const reviewCorrectTotalEl = el("review-correct-total");
const reviewIncorrectTotalEl = el("review-incorrect-total");
const reviewListEl = el("review-list");
const backToResultsBtn = el("back-to-results-btn");

const restartDialog = el("restart-confirmation");
const cancelRestartBtn = el("cancel-restart-btn");
const confirmRestartBtn = el("confirm-restart-btn");

const resumeDialog = el("resume-confirmation");
const resumeMessageEl = el("resume-message");
const resumeQuizBtn = el("resume-quiz-btn");
const startNewQuizBtn = el("start-new-quiz-btn");

const notificationContainerEl = el("notification-container");
const notificationMessageEl = el("notification-message");

const quizContainerEl = el("quiz-container");
const quizInformationEl = el("quiz-information");
const progressSectionEl = el("progress-section");
const questionPaletteSectionEl = el("question-palette-section");
const quizControlsEl = el("quiz-controls");

function formatTime(totalSeconds) {
  const safe = Math.max(0, totalSeconds);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return (
    String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0")
  );
}

function getAnsweredCount() {
  return userAnswers.filter((a) => a !== null).length;
}

function getCorrectCount() {
  return activeQuestions.reduce((total, q, i) => {
    return total + (userAnswers[i] === q.correctIndex ? 1 : 0);
  }, 0);
}

function getIncorrectCount() {
  return activeQuestions.reduce((total, q, i) => {
    if (userAnswers[i] === null) return total;
    return total + (userAnswers[i] !== q.correctIndex ? 1 : 0);
  }, 0);
}

function showNotification(message, duration = 3000) {
  if (!notificationMessageEl) return;
  notificationMessageEl.textContent = message;
  if (notificationContainerEl) {
    notificationContainerEl.classList.add("show", "notification-show");
  }
  clearTimeout(notificationTimeout);
  notificationTimeout = setTimeout(() => {
    if (notificationContainerEl) {
      notificationContainerEl.classList.remove("show", "notification-show");
    }
    notificationMessageEl.textContent = "";
  }, duration);
}

function openDialog(dialog) {
  if (!dialog) return;
  if (typeof dialog.showModal === "function") {
    if (!dialog.open) dialog.showModal();
  } else {
    dialog.setAttribute("open", "");
  }
}

function closeDialog(dialog) {
  if (!dialog) return;
  if (typeof dialog.close === "function" && dialog.open) {
    dialog.close();
  } else {
    dialog.removeAttribute("open");
  }
}

function updateTimerDisplay() {
  if (quizTimerEl) quizTimerEl.textContent = formatTime(timeRemaining);

  if (quizTimerEl) {
    quizTimerEl.classList.toggle("timer-low", timeRemaining <= 60);
    quizTimerEl.classList.toggle(
      "timer-warning",
      timeRemaining <= 300 && timeRemaining > 60,
    );
  }
}

// milliseconds left, read from the clock while the timer runs so it stays
// accurate even when the browser slows down timers in background tabs
function getLiveTimeRemainingMs() {
  if (timerInterval !== null && quizEndTime !== null) {
    return Math.max(0, quizEndTime - Date.now());
  }
  return timeRemaining * 1000;
}

// remainingMs is optional: a resumed quiz passes its exact milliseconds left
function startTimer(remainingMs) {
  stopTimer();
  const startMs =
    typeof remainingMs === "number" ? remainingMs : timeRemaining * 1000;
  quizEndTime = Date.now() + startMs;
  timerInterval = setInterval(() => {
    if (isSubmitted) {
      stopTimer();
      return;
    }
    timeRemaining = Math.ceil(getLiveTimeRemainingMs() / 1000);
    updateTimerDisplay();

    if (timeRemaining <= 0) {
      timeRemaining = 0;
      updateTimerDisplay();
      stopTimer();
      showNotification("Time is up! Your answers have been submitted automatically.");
      submitQuiz(true);
    }
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  quizEndTime = null;
}

function updateStats() {
  const answered = getAnsweredCount();
  const remaining = TOTAL_QUESTIONS - answered;
  const correct = getCorrectCount();
  const liveScore = correct * POINTS_PER_QUESTION;

  if (totalQuestionsEl) totalQuestionsEl.textContent = TOTAL_QUESTIONS;
  if (answeredCountEl) answeredCountEl.textContent = answered;
  if (remainingCountEl) remainingCountEl.textContent = remaining;
  if (currentScoreEl) currentScoreEl.textContent = liveScore;

  const percentage = Math.round((answered / TOTAL_QUESTIONS) * 100);
  if (progressPercentageEl) progressPercentageEl.textContent = percentage + "%";
  if (progressBarEl) progressBarEl.style.width = percentage + "%";
  if (progressContainerEl) {
    progressContainerEl.setAttribute("aria-valuenow", String(answered));
    progressContainerEl.setAttribute("aria-valuemax", String(TOTAL_QUESTIONS));
  }
}

function updatePalette() {
  paletteButtons.forEach((btn) => {
    const qNum = Number(btn.dataset.question);
    const idx = qNum - 1;
    const isCurrent = idx === currentQuestionIndex;
    const isAnswered = userAnswers[idx] !== null;
    const isMarked = markedQuestions.has(idx);

    btn.classList.remove(
      "current",
      "current-question",
      "answered",
      "marked",
      "unanswered",
      "answered-marked",
    );
    btn.classList.toggle("current", isCurrent);
    btn.classList.toggle("current-question", isCurrent);

    if (isAnswered && isMarked) {
      btn.classList.add("answered", "marked", "answered-marked");
    } else if (isAnswered) {
      btn.classList.add("answered");
    } else if (isMarked) {
      btn.classList.add("marked");
    } else {
      btn.classList.add("unanswered");
    }

    btn.setAttribute("aria-current", isCurrent ? "true" : "false");
    btn.setAttribute(
      "aria-label",
      "Go to question " +
        qNum +
        (isAnswered ? " (answered)" : " (unanswered)") +
          (isMarked ? " (marked for review)" : ""),
    );
  });
}

function renderQuestion() {
  const q = activeQuestions[currentQuestionIndex];
  const selected = userAnswers[currentQuestionIndex];
  const isMarked = markedQuestions.has(currentQuestionIndex);

  if (questionNumberEl) {
    questionNumberEl.textContent =
      currentQuestionIndex + 1 + "/" + TOTAL_QUESTIONS;
  }

  if (questionTitleEl) questionTitleEl.textContent = q.question;
  if (questionDescriptionEl) {
    questionDescriptionEl.textContent =
      q.category + " • Choose one of the five answers below.";
  }

  answerButtons.forEach((btn, i) => {
    if (answerTextEls[i]) answerTextEls[i].textContent = q.options[i];
    btn.classList.toggle("selected", selected === i);
    btn.classList.toggle("active", selected === i);
    btn.setAttribute("aria-pressed", selected === i ? "true" : "false");
    btn.disabled = false;
  });

  if (questionStatusEl) {
    let status = "Not Answered";
    if (selected !== null && isMarked) status = "Answered & Marked";
    else if (selected !== null) status = "Answered";
    else if (isMarked) status = "Marked";
    questionStatusEl.textContent = status;
    questionStatusEl.classList.toggle("status-answered", selected !== null);
    questionStatusEl.classList.toggle("status-marked", isMarked);
  }

  if (markQuestionBtn) {
    markQuestionBtn.textContent = isMarked
      ? "Unmark Question"
      : "Mark for Review";
    markQuestionBtn.classList.toggle("marked", isMarked);
    markQuestionBtn.setAttribute("aria-pressed", isMarked ? "true" : "false");
  }

  if (feedbackMessageEl) {
    if (selected !== null) {
      feedbackMessageEl.textContent =
        "Answer " +
        ANSWER_LETTERS[selected] +
        " saved. You can still change it before submitting.";
    } else {
      feedbackMessageEl.textContent = "";
    }
  }

  if (prevBtn) prevBtn.disabled = currentQuestionIndex === 0;
  if (nextBtn) {
    nextBtn.disabled = currentQuestionIndex === TOTAL_QUESTIONS - 1;
    nextBtn.textContent =
      currentQuestionIndex === TOTAL_QUESTIONS - 1 ? "Last Question" : "Next";
  }
  if (clearAnswerBtn) clearAnswerBtn.disabled = selected === null;

  updateStats();
  updatePalette();
}

function selectAnswer(answerIndex) {
  if (isSubmitted) return;
  userAnswers[currentQuestionIndex] = answerIndex;

  answerButtons.forEach((btn, i) => {
    btn.classList.toggle("selected", i === answerIndex);
    btn.classList.toggle("active", i === answerIndex);
    btn.setAttribute("aria-pressed", i === answerIndex ? "true" : "false");
  });

  if (feedbackMessageEl) {
    feedbackMessageEl.textContent =
      "Answer " +
      ANSWER_LETTERS[answerIndex] +
      " saved. You can still change it before submitting.";
  }

  updateStats();

  if (questionStatusEl) {
    const isMarked = markedQuestions.has(currentQuestionIndex);
    questionStatusEl.textContent = isMarked ? "Answered & Marked" : "Answered";
  }
  if (clearAnswerBtn) clearAnswerBtn.disabled = false;

  showNotification(
    "Answer " +
      ANSWER_LETTERS[answerIndex] +
    " saved for question " +
      (currentQuestionIndex + 1) +
      ".",
    1500,
  );
  saveSession();
}

function clearAnswer() {
  if (isSubmitted) return;
  if (userAnswers[currentQuestionIndex] === null) {
    showNotification("This question has not been answered.");
    return;
  }
  userAnswers[currentQuestionIndex] = null;
  renderQuestion();
  if (feedbackMessageEl)
    feedbackMessageEl.textContent =
      "Answer cleared. Please choose another answer.";
  showNotification("Answer to question " + (currentQuestionIndex + 1) + " cleared.");
  saveSession();
}

function goToQuestion(index) {
  if (index < 0 || index >= TOTAL_QUESTIONS) return;
  currentQuestionIndex = index;
  renderQuestion();
  saveSession();

  if (quizContainerEl)
    quizContainerEl.scrollIntoView({ behavior: "smooth", block: "start" });
}

function goToNext() {
  if (currentQuestionIndex < TOTAL_QUESTIONS - 1) {
    goToQuestion(currentQuestionIndex + 1);
  }
}

function goToPrevious() {
  if (currentQuestionIndex > 0) {
    goToQuestion(currentQuestionIndex - 1);
  }
}

function toggleMark() {
  if (isSubmitted) return;
  if (markedQuestions.has(currentQuestionIndex)) {
    markedQuestions.delete(currentQuestionIndex);
    showNotification(
      "Review mark removed from question " + (currentQuestionIndex + 1) + ".",
    );
  } else {
    markedQuestions.add(currentQuestionIndex);
    showNotification(
      "Question " + (currentQuestionIndex + 1) + " marked for review.",
    );
  }
  renderQuestion();
  saveSession();
}

function togglePalette() {
  const isHidden = questionPaletteEl.style.display === "none";
  if (isHidden) {
    questionPaletteEl.style.display = "";
    questionPaletteEl.classList.remove("palette-hidden", "collapsed");
    togglePaletteBtn.textContent = "Toggle Navigator";
    togglePaletteBtn.setAttribute("aria-expanded", "true");
  } else {
    questionPaletteEl.style.display = "none";
    questionPaletteEl.classList.add("palette-hidden", "collapsed");
    togglePaletteBtn.textContent = "Show Navigator";
    togglePaletteBtn.setAttribute("aria-expanded", "false");
  }
}

function openSubmitConfirmation() {
  const answered = getAnsweredCount();
  const unanswered = TOTAL_QUESTIONS - answered;

  if (confirmationMessageEl) {
    confirmationMessageEl.textContent =
      "You have answered " +
      answered +
      " out of " +
      TOTAL_QUESTIONS +
      " questions. " +
      "Are you sure you want to submit your answers?";
  }

  if (unansweredWarningEl) {
    if (unanswered > 0) {
      unansweredWarningEl.textContent =
        "You still have " + unanswered + " unanswered question(s).";
      unansweredWarningEl.style.display = "";
      unansweredWarningEl.hidden = false;
    } else {
      unansweredWarningEl.textContent = "All questions have been answered. Great!";
      unansweredWarningEl.style.display = "";
      unansweredWarningEl.hidden = false;
    }
  }

  openDialog(submitDialog);
}

function getGrade(percentage) {
  if (percentage >= 90)
    return {
      label: "A - Excellent!",
      message: "Excellent! You have mastered this material.",
    };
  if (percentage >= 80)
    return {
      label: "B - Very Good",
      message: "Great work! You're just a little short of a perfect score.",
    };
  if (percentage >= 70)
    return {
      label: "C - Good",
      message: "Well done! You understand most of the material.",
    };
  if (percentage >= 60)
    return {
      label: "D - Fair",
      message: "Not bad. Review the answers you got wrong.",
    };
  return {
    label: "E - Needs Improvement",
    message: "Don't give up! Review your answers and try again.",
  };
}

function submitQuiz(isAutoSubmit = false) {
  if (isSubmitted) return;
  isSubmitted = true;
  // take the exact time left from the clock before the timer stops
  timeRemaining = Math.ceil(getLiveTimeRemainingMs() / 1000);
  stopTimer();
  // a submitted quiz is never kept as an unfinished session
  clearSavedSession();
  closeDialog(submitDialog);

  const correct = getCorrectCount();
  const incorrect = getIncorrectCount();
  const answered = getAnsweredCount();
  const unanswered = TOTAL_QUESTIONS - answered;
  const finalScore = correct * POINTS_PER_QUESTION;
  const percentage = Math.round((correct / TOTAL_QUESTIONS) * 100);
  const grade = getGrade(percentage);

  const timeTakenSeconds = TOTAL_TIME - timeRemaining;
  const avgSeconds =
    TOTAL_QUESTIONS > 0 ? Math.round(timeTakenSeconds / TOTAL_QUESTIONS) : 0;

  if (resultMessageEl) resultMessageEl.textContent = grade.message;
  if (finalScoreEl) finalScoreEl.textContent = finalScore;
  if (finalPercentageEl) finalPercentageEl.textContent = percentage + "%";
  if (gradeLabelEl) gradeLabelEl.textContent = grade.label;
  if (correctCountEl) correctCountEl.textContent = correct;
  if (incorrectCountEl) incorrectCountEl.textContent = incorrect;
  if (finalUnansweredCountEl) finalUnansweredCountEl.textContent = unanswered;
  if (finalTotalQuestionsEl)
    finalTotalQuestionsEl.textContent = TOTAL_QUESTIONS;
  if (totalTimeTakenEl)
    totalTimeTakenEl.textContent = formatTime(timeTakenSeconds);
  if (averageTimeEl) averageTimeEl.textContent = formatTime(avgSeconds);

  if (currentScoreEl) currentScoreEl.textContent = finalScore;

  if (quizContainerEl) quizContainerEl.hidden = true;
  if (quizInformationEl) quizInformationEl.hidden = true;
  if (progressSectionEl) progressSectionEl.hidden = true;
  if (questionPaletteSectionEl) questionPaletteSectionEl.hidden = true;
  if (quizControlsEl) quizControlsEl.hidden = true;
  if (reviewContainerEl) reviewContainerEl.hidden = true;
  if (resultContainerEl) {
    resultContainerEl.hidden = false;
    resultContainerEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  answerButtons.forEach((btn) => (btn.disabled = true));
  if (prevBtn) prevBtn.disabled = true;
  if (nextBtn) nextBtn.disabled = true;
  if (clearAnswerBtn) clearAnswerBtn.disabled = true;
  if (markQuestionBtn) markQuestionBtn.disabled = true;

  showNotification(
    isAutoSubmit
      ? "Time is up. The quiz was submitted automatically. Your score: " +
          finalScore +
          " (" +
          percentage +
          "%)."
      : "Quiz submitted successfully! Your score: " +
          finalScore +
          " (" +
          percentage +
          "%).",
  );
}

function renderReview() {
  if (!reviewListEl) return;
  reviewListEl.innerHTML = "";

  const correct = getCorrectCount();
  const incorrect = getIncorrectCount();

  if (reviewCorrectTotalEl)
    reviewCorrectTotalEl.textContent = "Correct: " + correct;
  if (reviewIncorrectTotalEl)
    reviewIncorrectTotalEl.textContent = "Incorrect: " + incorrect;

  activeQuestions.forEach((q, i) => {
    const user = userAnswers[i];
    const isCorrect = user === q.correctIndex;
    const isUnanswered = user === null;

    const item = document.createElement("article");
    item.className =
      "review-item" +
      (isUnanswered
        ? " review-unanswered"
        : isCorrect
          ? " review-correct"
          : " review-incorrect");

    const title = document.createElement("h3");
    title.className = "review-question-title";
    title.textContent = "Question " + (i + 1) + ": " + q.question;

    const cat = document.createElement("p");
    cat.className = "review-category";
    cat.textContent = q.category;

    const list = document.createElement("ul");
    list.className = "review-options";

    q.options.forEach((opt, optIdx) => {
      const li = document.createElement("li");
      li.className = "review-option";
      let label = ANSWER_LETTERS[optIdx] + ". " + opt;

      if (optIdx === q.correctIndex) {
        li.classList.add("review-option-correct");
        label += " ✓ (Correct answer)";
      }
      if (user !== null && optIdx === user && user !== q.correctIndex) {
        li.classList.add("review-option-wrong");
        label += " ✗ (Your answer)";
      }
      if (user !== null && optIdx === user && user === q.correctIndex) {
        label += " ✓ (Your answer)";
      }
      li.textContent = label;
      list.appendChild(li);
    });

    const status = document.createElement("p");
    status.className = "review-status";
    if (isUnanswered) {
      status.textContent =
        "Status: Unanswered — Correct answer: " +
        ANSWER_LETTERS[q.correctIndex];
    } else if (isCorrect) {
      status.textContent = "Status: Correct ✓";
    } else {
      status.textContent =
        "Status: Incorrect ✗ — Your answer: " +
        ANSWER_LETTERS[user] +
        ", Correct answer: " +
        ANSWER_LETTERS[q.correctIndex];
    }

    const expl = document.createElement("p");
    expl.className = "review-explanation";
    expl.textContent = "Explanation: " + q.explanation;

    item.appendChild(title);
    item.appendChild(cat);
    item.appendChild(list);
    item.appendChild(status);
    item.appendChild(expl);
    reviewListEl.appendChild(item);
  });
}

function showReview() {
  if (!isSubmitted) return;
  renderReview();
  if (resultContainerEl) resultContainerEl.hidden = true;
  if (reviewContainerEl) {
    reviewContainerEl.hidden = false;
    reviewContainerEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function backToResults() {
  if (reviewContainerEl) reviewContainerEl.hidden = true;
  if (resultContainerEl) {
    resultContainerEl.hidden = false;
    resultContainerEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function resetQuiz() {
  activeQuestions = buildShuffledQuiz();
  currentQuestionIndex = 0;
  userAnswers = Array(TOTAL_QUESTIONS).fill(null);
  markedQuestions.clear();
  isSubmitted = false;
  timeRemaining = TOTAL_TIME;

  closeDialog(submitDialog);
  closeDialog(restartDialog);

  if (quizContainerEl) quizContainerEl.hidden = false;
  if (quizInformationEl) quizInformationEl.hidden = false;
  if (progressSectionEl) progressSectionEl.hidden = false;
  if (questionPaletteSectionEl) questionPaletteSectionEl.hidden = false;
  if (quizControlsEl) quizControlsEl.hidden = false;
  if (resultContainerEl) resultContainerEl.hidden = true;
  if (reviewContainerEl) reviewContainerEl.hidden = true;

  if (questionPaletteEl) {
    questionPaletteEl.style.display = "";
    questionPaletteEl.classList.remove("palette-hidden", "collapsed");
  }
  if (togglePaletteBtn) {
    togglePaletteBtn.textContent = "Toggle Navigator";
    togglePaletteBtn.setAttribute("aria-expanded", "true");
  }

  if (markQuestionBtn) markQuestionBtn.disabled = false;
  if (clearAnswerBtn) clearAnswerBtn.disabled = false;

  if (reviewListEl) reviewListEl.innerHTML = "";

  updateTimerDisplay();
  renderQuestion();
  startTimer();
  saveSession(); // replaces any previous unfinished session
  showNotification("Questions shuffled for a new attempt. Good luck!");

  if (quizContainerEl)
    quizContainerEl.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------------------------------------------------------------------------
// Save & resume
// An unfinished quiz is saved in localStorage whenever its state changes, so it
// can be resumed after a reload or after the browser was closed. Questions are
// saved as references to QUESTION_BANK (plus their text and options, to detect
// bank edits) and are rebuilt from the bank when the quiz is resumed.
// ---------------------------------------------------------------------------

const SAVE_KEY = "quizGame.session";
const SAVE_VERSION = 1;

let storageAvailable = null; // null = not checked yet
let pendingSavedSession = null; // valid saved session waiting for Resume / Start New

function isStorageAvailable() {
  if (storageAvailable !== null) return storageAvailable;
  try {
    const testKey = SAVE_KEY + ".test";
    localStorage.setItem(testKey, "1");
    localStorage.removeItem(testKey);
    storageAvailable = true;
  } catch (e) {
    storageAvailable = false;
    console.warn("[Save] localStorage is not available. Progress will not be saved.", e);
  }
  return storageAvailable;
}

// everything needed to rebuild the current quiz exactly
function createSessionSnapshot() {
  return {
    version: SAVE_VERSION,
    status: "in-progress",
    savedAt: Date.now(),
    // read from the timer's end time, not the last tick, so it is never stale
    remainingMs: Math.round(getLiveTimeRemainingMs()),
    totalQuestions: TOTAL_QUESTIONS,
    totalTime: TOTAL_TIME,
    currentQuestionIndex: currentQuestionIndex,
    questions: activeQuestions.map((q) => {
      const bankQuestion = QUESTION_BANK[q.bankIndex];
      return {
        bankIndex: q.bankIndex,
        question: bankQuestion.question,
        options: [...bankQuestion.options], // original order, to detect edits
        optionOrder: [...q.optionOrder],
      };
    }),
    answers: [...userAnswers],
    marked: [...markedQuestions].sort((a, b) => a - b),
  };
}

// only unfinished quizzes are saved
function saveSession() {
  if (isSubmitted || activeQuestions.length !== TOTAL_QUESTIONS) return;
  if (!isStorageAvailable()) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(createSessionSnapshot()));
  } catch (e) {
    console.warn("[Save] Could not save quiz progress.", e);
  }
}

function clearSavedSession() {
  if (!isStorageAvailable()) return;
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (e) {
    console.warn("[Save] Could not remove saved quiz.", e);
  }
}

function isAnswerIndex(value) {
  return (
    value === null ||
    (Number.isInteger(value) && value >= 0 && value < REQUIRED_OPTION_COUNT)
  );
}

function isPermutation(order, length) {
  if (!Array.isArray(order) || order.length !== length) return false;
  const seen = new Set();
  return order.every((n) => {
    if (!Number.isInteger(n) || n < 0 || n >= length || seen.has(n)) return false;
    seen.add(n);
    return true;
  });
}

// checks saved data and rebuilds its questions from the current bank.
// returns { ok: true, questions } or { ok: false, reason }
function validateSavedSession(data, bank, pool) {
  const fail = (reason) => ({ ok: false, reason: reason });

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return fail("saved data is not an object");
  }
  if (data.version !== SAVE_VERSION) {
    return fail("saved data version " + JSON.stringify(data.version) + " is not supported");
  }
  if (data.status !== "in-progress") return fail("saved quiz is not in progress");
  if (data.totalQuestions !== TOTAL_QUESTIONS || data.totalTime !== TOTAL_TIME) {
    return fail("quiz settings changed since the quiz was saved");
  }
  if (!Number.isFinite(data.savedAt) || data.savedAt <= 0) {
    return fail("save time is missing or invalid");
  }
  if (
    !Number.isInteger(data.remainingMs) ||
    data.remainingMs < 0 ||
    data.remainingMs > TOTAL_TIME * 1000
  ) {
    return fail("remaining time is invalid");
  }
  if (
    !Number.isInteger(data.currentQuestionIndex) ||
    data.currentQuestionIndex < 0 ||
    data.currentQuestionIndex >= TOTAL_QUESTIONS
  ) {
    return fail("current question index is out of range");
  }
  if (!Array.isArray(data.answers) || data.answers.length !== TOTAL_QUESTIONS) {
    return fail("answers list has the wrong length");
  }
  if (!data.answers.every(isAnswerIndex)) return fail("an answer index is invalid");
  if (
    !Array.isArray(data.marked) ||
    new Set(data.marked).size !== data.marked.length ||
    !data.marked.every((n) => Number.isInteger(n) && n >= 0 && n < TOTAL_QUESTIONS)
  ) {
    return fail("review marks are invalid");
  }
  if (!Array.isArray(data.questions) || data.questions.length !== TOTAL_QUESTIONS) {
    return fail("question list has the wrong length");
  }

  const usedBankIndexes = new Set();
  const questions = [];

  for (let i = 0; i < data.questions.length; i++) {
    const saved = data.questions[i];
    const label = "saved question " + (i + 1);

    if (!saved || typeof saved !== "object") return fail(label + " is not an object");
    if (
      !Number.isInteger(saved.bankIndex) ||
      saved.bankIndex < 0 ||
      saved.bankIndex >= bank.length
    ) {
      return fail(label + " points to a question that does not exist");
    }
    if (usedBankIndexes.has(saved.bankIndex)) return fail(label + " is a duplicate");
    usedBankIndexes.add(saved.bankIndex);

    const bankQuestion = bank[saved.bankIndex];
    if (!pool.includes(bankQuestion)) {
      return fail(label + " no longer passes question bank validation");
    }
    if (saved.question !== bankQuestion.question) {
      return fail(label + " text has changed in the question bank");
    }
    if (
      !Array.isArray(saved.options) ||
      saved.options.length !== bankQuestion.options.length ||
      !saved.options.every((opt, idx) => opt === bankQuestion.options[idx])
    ) {
      return fail(label + " options have changed in the question bank");
    }
    if (!isPermutation(saved.optionOrder, bankQuestion.options.length)) {
      return fail(label + " option order is invalid");
    }

    // same option order as before, so saved answers point to the same options
    questions.push(buildQuestionFromBank(bankQuestion, saved.bankIndex, saved.optionOrder));
  }

  return { ok: true, questions: questions };
}

// reads and checks the saved quiz; anything unusable is removed
function loadSavedSession() {
  if (!isStorageAvailable()) return null;

  let raw = null;
  try {
    raw = localStorage.getItem(SAVE_KEY);
  } catch (e) {
    console.warn("[Save] Could not read saved quiz.", e);
    return null;
  }
  if (raw === null) return null;

  let data = null;
  let check = null;
  try {
    data = JSON.parse(raw);
    check = validateSavedSession(data, QUESTION_BANK, questionPool);
  } catch (e) {
    check = { ok: false, reason: "saved data could not be read (" + e.message + ")" };
  }

  if (!check.ok) {
    console.warn("[Save] Discarded saved quiz: " + check.reason + ".");
    clearSavedSession();
    showNotification("Your saved quiz couldn't be restored, so a new quiz was started.", 4000);
    return null;
  }
  return { data: data, questions: check.questions };
}

// time left after the page was closed; never negative. If the clock moved
// backwards (savedAt in the future) no time is deducted.
function getRemainingTimeAfterAbsence(savedData, now) {
  const elapsed = Math.max(0, now - savedData.savedAt);
  return Math.max(0, savedData.remainingMs - elapsed);
}

// puts a validated saved session back into the quiz state
function restoreSession(session, remainingMs) {
  activeQuestions = session.questions;
  currentQuestionIndex = session.data.currentQuestionIndex;
  userAnswers = [...session.data.answers];
  markedQuestions = new Set(session.data.marked);
  isSubmitted = false;
  timeRemaining = Math.ceil(remainingMs / 1000);
}

// restores the quiz and submits it with the existing logic (only once:
// submitQuiz ignores repeat calls and removes the saved session)
function submitExpiredSession(session) {
  restoreSession(session, 0);
  updateTimerDisplay();
  renderQuestion();
  console.info("[Save] Time ran out while the quiz was closed. Submitting automatically.");
  submitQuiz(true);
}

function showResumePrompt(session) {
  pendingSavedSession = session;
  const answered = session.data.answers.filter((a) => a !== null).length;
  const secondsLeft = Math.ceil(
    getRemainingTimeAfterAbsence(session.data, Date.now()) / 1000,
  );
  if (resumeMessageEl) {
    resumeMessageEl.textContent =
      "You have an unfinished quiz: " + answered + " of " + TOTAL_QUESTIONS +
      " questions answered, " + formatTime(secondsLeft) + " left. " +
      "Would you like to continue it or start a new quiz?";
  }
  openDialog(resumeDialog);
}

function resumeSavedQuiz() {
  const session = pendingSavedSession;
  pendingSavedSession = null;
  closeDialog(resumeDialog);
  if (!session) return;

  // time is measured when Resume is clicked, so time spent on the prompt counts
  const remainingMs = getRemainingTimeAfterAbsence(session.data, Date.now());
  if (remainingMs <= 0) {
    submitExpiredSession(session);
    return;
  }

  restoreSession(session, remainingMs);
  updateTimerDisplay();
  renderQuestion();
  startTimer(remainingMs);
  saveSession();
  showNotification("Quiz resumed. Good luck!");
}

function startNewQuizFromPrompt() {
  pendingSavedSession = null;
  closeDialog(resumeDialog);
  clearSavedSession();
  resetQuiz(); // builds a new quiz, starts the timer and saves it
}

function initEventListeners() {
  answerButtons.forEach((btn, i) => {
    btn.addEventListener("click", () => selectAnswer(i));
  });

  if (prevBtn) prevBtn.addEventListener("click", goToPrevious);
  if (nextBtn) nextBtn.addEventListener("click", goToNext);
  if (clearAnswerBtn) clearAnswerBtn.addEventListener("click", clearAnswer);

  if (markQuestionBtn) markQuestionBtn.addEventListener("click", toggleMark);

  paletteButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const num = Number(btn.dataset.question);
      goToQuestion(num - 1);
    });
  });

  if (togglePaletteBtn)
    togglePaletteBtn.addEventListener("click", togglePalette);

  if (submitQuizBtn)
    submitQuizBtn.addEventListener("click", openSubmitConfirmation);
  if (cancelSubmitBtn)
    cancelSubmitBtn.addEventListener("click", () => closeDialog(submitDialog));
  if (confirmSubmitBtn)
    confirmSubmitBtn.addEventListener("click", () => submitQuiz(false));

  if (restartQuizBtn)
    restartQuizBtn.addEventListener("click", () => openDialog(restartDialog));
  if (cancelRestartBtn)
    cancelRestartBtn.addEventListener("click", () =>
      closeDialog(restartDialog),
    );
  if (confirmRestartBtn) confirmRestartBtn.addEventListener("click", resetQuiz);

  if (reviewAnswersBtn) reviewAnswersBtn.addEventListener("click", showReview);
  if (playAgainBtn) playAgainBtn.addEventListener("click", resetQuiz);

  if (backToResultsBtn)
    backToResultsBtn.addEventListener("click", backToResults);

  document.addEventListener("keydown", (e) => {
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if (isSubmitted) return;
    if (submitDialog && submitDialog.open) return;
    if (restartDialog && restartDialog.open) return;
    if (resumeDialog && resumeDialog.open) return;
    if (pendingSavedSession) return; // waiting for Resume / Start New

    if (e.key === "ArrowRight") {
      e.preventDefault();
      goToNext();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goToPrevious();
    } else if (["1", "2", "3", "4", "5"].includes(e.key)) {
      selectAnswer(Number(e.key) - 1);
    } else if (
      ["a", "b", "c", "d", "e", "A", "B", "C", "D", "E"].includes(e.key)
    ) {
      const idx = ANSWER_LETTERS.indexOf(e.key.toUpperCase());
      selectAnswer(idx);
    }
  });

  [submitDialog, restartDialog].forEach((dlg) => {
    if (!dlg) return;
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) closeDialog(dlg);
    });
  });

  if (resumeQuizBtn) resumeQuizBtn.addEventListener("click", resumeSavedQuiz);
  if (startNewQuizBtn)
    startNewQuizBtn.addEventListener("click", startNewQuizFromPrompt);
  // the resume prompt needs an answer, so Escape does not close it.
  // Some browsers close it anyway before the user has interacted with the
  // page, so it is reopened while no choice has been made.
  if (resumeDialog) {
    const keepResumePromptOpen = () => {
      if (pendingSavedSession && !resumeDialog.open) openDialog(resumeDialog);
    };
    resumeDialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      setTimeout(keepResumePromptOpen, 0);
    });
    resumeDialog.addEventListener("close", keepResumePromptOpen);
  }

  // save the exact time left when the page is hidden or closed
  window.addEventListener("pagehide", saveSession);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") saveSession();
  });
}

// shown instead of the quiz when the question bank cannot be used
function showQuestionBankError(message) {
  if (questionNumberEl) questionNumberEl.textContent = "";
  if (questionStatusEl) questionStatusEl.textContent = "";
  if (questionTitleEl) questionTitleEl.textContent = "Quiz could not be loaded";
  if (questionDescriptionEl) {
    questionDescriptionEl.textContent =
      message + " See the browser console for details.";
  }

  answerTextEls.forEach((textEl) => {
    if (textEl) textEl.textContent = "";
  });
  answerButtons.forEach((btn) => {
    if (btn) btn.disabled = true;
  });
  paletteButtons.forEach((btn) => {
    btn.disabled = true;
  });
  [
    prevBtn,
    nextBtn,
    clearAnswerBtn,
    markQuestionBtn,
    submitQuizBtn,
    restartQuizBtn,
  ].forEach((btn) => {
    if (btn) btn.disabled = true;
  });

  updateTimerDisplay();
}

function initQuiz() {
  const validation = validateQuestionBank(
    typeof QUESTION_BANK !== "undefined" ? QUESTION_BANK : undefined,
  );
  reportQuestionBankValidation(validation);
  if (!validation.ok) {
    showQuestionBankError(validation.fatalError);
    return;
  }
  questionPool = validation.validQuestions;

  if (totalQuestionsEl) totalQuestionsEl.textContent = TOTAL_QUESTIONS;
  if (finalTotalQuestionsEl)
    finalTotalQuestionsEl.textContent = TOTAL_QUESTIONS;

  // an unfinished quiz from an earlier visit is offered first
  const savedSession = loadSavedSession();
  if (savedSession) {
    initEventListeners();
    if (getRemainingTimeAfterAbsence(savedSession.data, Date.now()) <= 0) {
      submitExpiredSession(savedSession);
    } else {
      showResumePrompt(savedSession);
    }
    return;
  }

  activeQuestions = buildShuffledQuiz();

  updateTimerDisplay();
  initEventListeners();
  renderQuestion();
  startTimer();
  saveSession(); // replaces any previous unfinished session
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initQuiz);
} else {
  initQuiz();
}
