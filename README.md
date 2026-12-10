# Quiz Game

An interactive, browser-based quiz application built with **HTML, CSS, and JavaScript**. Test your knowledge across different topics with a randomized set of questions in every attempt.

🌐 **Live Demo:** https://arjunadevweb.github.io/quiz_game.project/

## Features

- **110-question question bank** covering topics such as science, geography, mathematics, history, technology, art, literature, music, and sports.
- **25 questions per attempt**, selected randomly from the question bank.
- Randomized question order and answer options.
- Five answer choices for each question.
- 25-minute quiz timer.
- Live score and progress tracking.
- Question navigator to move between questions.
- Mark questions for review.
- Clear an answer and change it before submitting.
- Submit confirmation and quiz result screen.
- Question bank validation when the page loads.
- Automatic save: an unfinished quiz can be resumed after a reload or after closing the browser.

## Benefits

This project is designed to make learning and self-assessment more engaging. By taking the quiz regularly, users can:

- **Test their general knowledge** across a variety of subjects.
- **Improve and reinforce knowledge** by answering questions and reviewing explanations.
- **Practice logical thinking and problem-solving** when working through challenging questions.
- **Train focus and time management** with a timed quiz format.
- **Identify learning gaps** and discover topics they may want to study further.
- **Challenge themselves** with a different randomized set of questions on each attempt.

> **Note:** This quiz is an educational practice tool, not a standardized IQ test. Its score should not be interpreted as an official measure of intelligence or IQ.

## Built With

- HTML5
- CSS3
- Vanilla JavaScript

## Getting Started

You can run the project locally:

1. Clone this repository:
   ```bash
   git clone https://github.com/ArjunaDEVWEB/quiz_game.project.git
   ```
2. Open the project folder.
3. Open `index.html` in your browser.

No package installation or build step is required.

## Project Structure

```text
quiz_game.project/
├── index.html         # Page layout: quiz, navigator, dialogs, results and review screens
├── style.css          # Styling
├── QUESTION_BANK.js   # All quiz questions (loaded before script.js)
├── script.js          # Quiz logic: validation, shuffling, timer, scoring, review
└── README.md
```

## How It Works

The questions live in `QUESTION_BANK.js` (currently 110). When the page loads, `script.js` first validates the question bank, then shuffles the valid questions and uses 25 of them for that attempt. Answer options are also shuffled while keeping the correct answer associated with its option.

### Question bank validation

Each question is checked when the page loads:

- The question text is not empty.
- There are exactly 5 options, and none of them is empty.
- `correctIndex` is a whole number from 0 to 4 that points to one of the options.
- The explanation is not empty.
- The question is not a duplicate of an earlier one (case, extra spaces and trailing punctuation are ignored).

Questions that fail are skipped, and a warning explaining why is shown in the browser console (F12). If fewer than 25 valid questions remain, the quiz does not start and shows a "Quiz could not be loaded" message instead.

### Saving and resuming

An unfinished quiz is saved in the browser's `localStorage` whenever you answer, clear, mark or move between questions, and when the page is hidden or closed. The next time you open the page you can choose **Resume Quiz** or **Start New Quiz**.

- Resuming restores the same question order, answer order, selected answers, current question, review marks and remaining time.
- Time keeps running while the page is closed. If it ran out, the quiz is submitted automatically when you return.
- A submitted quiz is not saved. Saved data that is damaged, from an older version, or no longer matches the question bank is discarded and a new quiz starts.
- If `localStorage` is unavailable (for example, it is blocked), the quiz works normally without saving.

## Adding Questions

Add a new object to the `QUESTION_BANK` array in `QUESTION_BANK.js`:

```js
{
  question: "Which planet is known as the Red Planet?",
  category: "Science • Astronomy",
  options: ["Venus", "Jupiter", "Saturn", "Mars", "Mercury"],
  correctIndex: 3, // position of the correct option, counting from 0
  explanation: "Mars looks red because of iron oxide on its surface.",
},
```

Then reload the page and check the browser console for any validation warnings.

## Deployment

This project is deployed with **GitHub Pages**.

## Author

Created by [ArjunaDEVWEB](https://github.com/ArjunaDEVWEB).

---

If you find this project useful or interesting, feel free to explore the repository!
