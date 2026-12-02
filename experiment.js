// Study 2: watch clips of a 5x5 board game, and after each X move judge
// (1) which of four games is being played and (2) how skilled X is.
//
// Flow: consent -> rules tutorial + quiz (repeats until passed) -> practice clip
//       -> 16 clips in random order -> background questions -> save data.

const params = new URLSearchParams(window.location.search);
const DEBUG = params.get("debug") === "1";
// Which deploy of the site this participant saw (the "?v=..." stamp on this script's URL).
const SITE_VERSION = ((document.currentScript && document.currentScript.src.match(/[?&]v=(\w+)/)) || [])[1] || "dev";
// Upload to DataPipe unless none is configured or the URL has ?nosave=1 (for our own testing).
const UPLOAD = Boolean(CONFIG.DATAPIPE_EXPERIMENT_ID) && params.get("nosave") !== "1";
const ANIM = DEBUG ? 0 : CONFIG.ANIMATION_MS;
const PID = params.get("pid") || Math.random().toString(36).slice(2, 12);

// How each game is presented to participants. Internal names match src/games.py.
const GAME_INFO = {
  win3:        { label: "Classic",              rule: "3 in a row (any direction) wins." },
  lose3:       { label: "Reverse",              rule: "3 in a row (any direction) LOSES." },
  x_no_diag:   { label: "No diagonals for X",   rule: "3 in a row wins, but X can't win with a diagonal. O can win with any line." },
  x_only_diag: { label: "Diagonals only for X", rule: "3 in a row wins, but X can only win with a diagonal. O can win with any line." },
};

const jsPsych = initJsPsych({
  show_progress_bar: false,
  on_trial_finish: () => {
    // Backup in case the tab crashes; ignored if storage is unavailable.
    try { localStorage.setItem("watchgames_backup_" + PID, jsPsych.data.get().json()); } catch (e) {}
  },
});

// Each participant sees the four games listed in a random (but fixed) order.
const GAME_ORDER = jsPsych.randomization.shuffle(Object.keys(GAME_INFO));

// ---------------------------------------------------------------------------
// The judgment screen (one per X move)
// ---------------------------------------------------------------------------

// Answers carry over from one move to the next within a clip, so people only
// move sliders when their belief changes. Reset at the start of every clip.
let memory = null;

// Ending early (LONG version only): from the practice clip on, every clip screen has an "end now" button.
// Clicking it (and confirming) skips all remaining clips and the optional comments,
// asks the two quick background questions, and saves what was answered so far.
let ENDED_EARLY = false;
const END_EARLY_HTML = `<button type="button" class="end-early" id="end-early">I'm bored: end now &amp; save my answers</button>`;
// Only shown to long-version participants (VERSION is set before the practice clip).
const endEarlyButton = (prefix = "") => (VERSION === "long" ? prefix + END_EARLY_HTML : "");

function wireEndEarly() {
  const b = document.getElementById("end-early");
  if (!b) return;
  b.addEventListener("click", () => {
    if (!window.confirm("End the study now? Your answers so far will be saved.")) return;
    ENDED_EARLY = true;
    jsPsych.finishTrial({ ended_early_here: true });   // leave this screen without an answer
  });
}

// Wrap a trial so it is skipped once the participant has ended early.
const unlessEnded = trial => ({ timeline: [trial], conditional_function: () => !ENDED_EARLY });

function judgmentTrial(clip, k, clipNumber, nClips) {
  // k = 1-based index of X's move. The board shows moves up to and including it.
  const shown = clip.moves.slice(0, 2 * k - 1);
  const xIdx = 2 * k - 2;                 // index of X's new move
  const oIdx = k > 1 ? 2 * k - 3 : null;  // index of O's reply just before it
  const newest = oIdx === null ? [xIdx] : [oIdx, xIdx];

  const caption = k === 1
    ? "X (blue) has made its first move (outlined)."
    : `O (red) replied with move ${oIdx + 1}, then X played move ${xIdx + 1} (both outlined).`;

  return {
    type: jsPsychSurveyHtmlForm,
    button_label: "Continue",
    html: () => {
      if (k === 1) memory = { games: Object.fromEntries(GAME_ORDER.map(g => [g, 25])), skill: null };
      const gameRows = GAME_ORDER.map(g => `
        <div class="game-row">
          <label class="name" for="g_${g}">${GAME_INFO[g].label}<span class="rule">${GAME_INFO[g].rule}</span></label>
          <input type="range" min="0" max="100" step="1" name="g_${g}" id="g_${g}" value="${memory.games[g]}">
          <span class="pct" id="pct_${g}"></span>
        </div>`).join("");
      const skillVal = memory.skill === null ? 50 : memory.skill;
      return `
        <div class="judge-wrap">
          <div class="judge-left">
            <div class="progress">${clip.id === "practice" ? "Practice clip" : `Clip ${clipNumber} of ${nClips}`}
              ${endEarlyButton("&middot; ")}</div>
            <div class="move-counter">X's move ${k} of ${clip.n_x_moves}<span class="dots">${
              Array.from({ length: clip.n_x_moves }, (_, i) =>
                `<span class="${i < k ? "dot-done" : "dot-todo"}">●</span>`).join("")}</span></div>
            ${boardHTML(shown, { newest, pending: ANIM ? newest : [], id: "board" })}
            <p class="caption">${caption}</p>
          </div>
          <div class="judge-right">
            <fieldset id="answers" disabled>
              <div class="q">Which game do you think X and O are playing?</div>
              <div class="caption" style="margin:0 0 6px;max-width:none">Drag the sliders to show how likely each game is.
                They are converted to percentages (right).</div>
              ${k === 1 ? `<div class="hint">Hard to tell from just one move? That's fine. If you have no idea yet,
                leave the game sliders as they are. For skill, a middle rating is fine.</div>` : ""}
              ${gameRows}
              <div class="q">How skilled is X (blue)?</div>
              <div class="caption" style="margin:0 0 6px;max-width:none">Out of 100 new players who just learned this game,
                where would X rank?</div>
              <input type="range" min="0" max="100" step="1" name="skill" id="skill" value="${skillVal}"
                     class="${memory.skill === null ? "untouched" : ""}">
              <div class="skill-labels"><span>0: worst</span><span>50: average</span><span>100: best</span></div>
              <div class="warn" id="warn"></div>
            </fieldset>
          </div>
        </div>`;
    },
    on_load: () => {
      const btn = document.querySelector("#jspsych-survey-html-form-next");
      const skill = document.getElementById("skill");
      const warn = document.getElementById("warn");

      function update() {
        const vals = GAME_ORDER.map(g => +document.getElementById("g_" + g).value);
        const total = vals.reduce((a, b) => a + b, 0);
        GAME_ORDER.forEach((g, i) => {
          document.getElementById("pct_" + g).textContent = total ? Math.round(100 * vals[i] / total) + "%" : "–";
        });
        const ok = total > 0 && !skill.classList.contains("untouched");
        warn.textContent = total === 0 ? "At least one game needs a value above 0."
          : skill.classList.contains("untouched") ? "Please click or drag the skill slider." : "";
        btn.disabled = !ok || document.getElementById("answers").disabled;
      }
      document.querySelectorAll("#answers input[type=range]").forEach(el => el.addEventListener("input", update));
      skill.addEventListener("pointerdown", () => { skill.classList.remove("untouched"); update(); });
      skill.addEventListener("input", () => { skill.classList.remove("untouched"); update(); });

      // Reveal O's reply, then X's move, then unlock the questions.
      const reveal = idx => {
        const cell = document.querySelector(`#board .cell[data-move="${idx}"]`);
        if (cell) cell.classList.remove("pending");
      };
      btn.disabled = true;
      let t = 0;
      if (ANIM) newest.forEach(idx => { t += ANIM; setTimeout(() => reveal(idx), t); });
      setTimeout(() => {
        const answers = document.getElementById("answers");
        if (answers) { answers.disabled = false; update(); }   // (screen may be gone if they ended early)
      }, t + (ANIM ? 300 : 0));
      update();
      wireEndEarly();
    },
    data: {
      task: clip.id === "practice" ? "practice" : "judgment",
      clip_id: clip.id, clip_number: clipNumber, split: clip.split || null,
      category: clip.category || null, true_game: clip.true_game,
      x_move: k, n_x_moves: clip.n_x_moves, n_moves_shown: shown.length,
    },
    on_finish: data => {
      if (data.ended_early_here) { data.task = "ended_early"; return; }   // no answer on this screen
      const r = data.response;
      const raw = Object.fromEntries(GAME_ORDER.map(g => [g, +r["g_" + g]]));
      const total = Object.values(raw).reduce((a, b) => a + b, 0);
      for (const g of GAME_ORDER) {
        data["raw_" + g] = raw[g];
        data["p_" + g] = raw[g] / total;
      }
      data.skill = +r.skill;
      memory = { games: raw, skill: data.skill };
    },
  };
}

function clipTimeline(clip, clipNumber, nClips) {
  const intro = {
    type: jsPsychHtmlButtonResponse,
    // A function, so the end button appears only for the long version.
    stimulus: () => (clip.id === "practice"
      ? `<h3>Practice clip</h3><p>This one is just for practice.</p>`
      : `<h3>Clip ${clipNumber} of ${nClips}</h3>
         <p>A new match: new players, and the game could be any of the four.</p>`)
      + `<p class="progress">${endEarlyButton()}</p>`,
    choices: ["Start"],
    data: { task: "clip_intro", clip_id: clip.id },
    on_load: wireEndEarly,
    on_finish: data => { if (data.ended_early_here) data.task = "ended_early"; },
  };
  const judgments = [];
  for (let k = 1; k <= clip.n_x_moves; k++) judgments.push(judgmentTrial(clip, k, clipNumber, nClips));
  return { timeline: [intro, ...judgments].map(unlessEnded) };
}

// ---------------------------------------------------------------------------
// Consent, tutorial, quiz
// ---------------------------------------------------------------------------

const consent = {
  type: jsPsychHtmlButtonResponse,
  stimulus: `<h2>Watching board games</h2>${CONFIG.CONSENT_HTML}
             <p>By clicking "I agree", you confirm you are at least 18 and agree to take part.</p>`,
  choices: ["I agree"],
  data: { task: "consent" },
};

const H = [[2, 1], [2, 2], [2, 3]];    // a horizontal three
const D = [[1, 1], [2, 2], [3, 3]];    // a diagonal three
const O_FILL = [[1, 2], [3, 1]];       // O pieces for the pictures

function picture(xs, caption, line) {
  return `<figure>${boardHTML(interleave(xs, O_FILL), { small: true, highlight: line })}
          <figcaption>${caption}</figcaption></figure>`;
}

const rulesPages = [
  `<h2>The board and the players</h2>
   <p>Two players take turns placing pieces on a 5&times;5 board.
   <b style="color:var(--x)">X (blue)</b> always moves first; <b style="color:var(--o)">O (red)</b> moves second.
   Pieces are never moved or removed.</p>
   <p>There are <b>four different games</b>. They all use this board and these pieces; they differ only
   in which lines count. A game ends <b>as soon as</b> a player completes a line that counts.</p>
   <div class="center">${boardHTML(interleave([[2, 2], [1, 3]], [[1, 2]]), {})}</div>`,

  `<h2>Game 1: ${GAME_INFO.win3.label}</h2><p>${GAME_INFO.win3.rule}
   Rows, columns and diagonals all count, for both players. Like tic-tac-toe.</p>
   <div class="rule-card">${picture(H, "X wins (row).", H)}${picture(D, "X wins (diagonal).", D)}</div>`,

  `<h2>Game 2: ${GAME_INFO.lose3.label}</h2><p>${GAME_INFO.lose3.rule}
   Whoever completes 3 in a row first <b>loses</b>, so players try to <i>avoid</i> making lines.</p>
   <div class="rule-card">${picture(H, "X loses (O wins).", H)}${picture(D, "X loses (O wins).", D)}</div>`,

  `<h2>Game 3: ${GAME_INFO.x_no_diag.label}</h2><p>${GAME_INFO.x_no_diag.rule}</p>
   <div class="rule-card">${picture(H, "X wins (row counts).", H)}
     ${picture(D, "Doesn't count for X: the game goes on.", [])}</div>`,

  `<h2>Game 4: ${GAME_INFO.x_only_diag.label}</h2><p>${GAME_INFO.x_only_diag.rule}</p>
   <div class="rule-card">${picture(H, "Doesn't count for X: the game goes on.", [])}
     ${picture(D, "X wins (diagonal counts).", D)}</div>`,

  `<h2>Your task</h2>
   <p>You will watch the start of <b>__N_CLIPS__ matches</b>. In each, you are <b>not told which game</b> is being played.
   Each match is one of the four games, and each match has different players.</p>
   <p>The players vary a lot: some are people who just learned the game, some are computer players,
   and they range from strong to playing almost at random.</p>
   <p>The clip pauses after each of <b>X's</b> moves and asks:</p>
   <ol><li><b>Which game</b> do you think is being played? (four sliders, turned into percentages)</li>
       <li><b>How skilled is X?</b> (where would X rank out of 100 new players)</li></ol>
   <p>Your answers carry over to the next move, so only move a slider if your opinion changes.
   Clips stop before the end of the match, so you won't see who won.</p>
   <p>The rules stay on screen next to the sliders.</p>`,
];

const rules = {
  type: jsPsychInstructions,
  // A function, so the number of clips matches the version the participant chose.
  pages: () => rulesPages.map(p => `<div style="max-width:760px;margin:auto">
    ${p.replace("__N_CLIPS__", CLIPS[VERSION].length)}</div>`),
  show_clickable_nav: true,
  data: { task: "rules" },
};

const QUIZ = [
  { prompt: `In <b>${GAME_INFO.lose3.label}</b>, what happens if X gets 3 in a row?`,
    options: ["X wins", "X loses", "Nothing, the game goes on"], correct: "X loses" },
  { prompt: `In <b>${GAME_INFO.x_only_diag.label}</b>, X gets 3 in a horizontal row. What happens?`,
    options: ["X wins", "X loses", "Nothing, the game goes on"], correct: "Nothing, the game goes on" },
  { prompt: `In <b>${GAME_INFO.x_no_diag.label}</b>, O gets 3 in a diagonal row. What happens?`,
    options: ["O wins", "O loses", "Nothing, the game goes on"], correct: "O wins" },
  { prompt: "Whose skill will you rate?",
    options: ["X (blue, moves first)", "O (red, moves second)", "Both"], correct: "X (blue, moves first)" },
  { prompt: "Will you be told which game is being played in each clip?",
    options: ["Yes", "No"], correct: "No" },
];

const quiz = {
  type: jsPsychSurveyMultiChoice,
  preamble: "<h3>Quick check</h3><p>Answer these to make sure the rules are clear.</p>",
  questions: QUIZ.map((q, i) => ({ prompt: q.prompt, options: q.options, required: true, name: "q" + i })),
  data: { task: "quiz" },
  on_finish: data => {
    data.n_correct = QUIZ.filter((q, i) => data.response["q" + i] === q.correct).length;
    data.passed = data.n_correct === QUIZ.length;
  },
};

const quizFeedback = {
  timeline: [{
    type: jsPsychHtmlButtonResponse,
    stimulus: "<p>Some answers weren't right. Please read the rules again, then retake the check.</p>",
    choices: ["Review the rules"],
    data: { task: "quiz_feedback" },
  }],
  conditional_function: () => !jsPsych.data.get().filter({ task: "quiz" }).last(1).values()[0].passed,
};

const tutorial = {
  timeline: [rules, quiz, quizFeedback],
  loop_function: () => !jsPsych.data.get().filter({ task: "quiz" }).last(1).values()[0].passed,
};

// ---------------------------------------------------------------------------
// Background questions and saving
// ---------------------------------------------------------------------------

const background = {
  type: jsPsychSurveyMultiChoice,
  questions: [
    { prompt: "How often do you play strategy board games (chess, Go, Connect Four, etc.)?", name: "boardgame_freq",
      options: ["Never", "A few times a year", "About monthly", "About weekly", "Several times a week"], required: true },
    { prompt: "Did you use any outside help (other people, search, chatbots) during the study? (Your answer won't affect anything.)",
      name: "outside_help", options: ["No", "Yes"], required: true },
  ],
  preamble: () => (ENDED_EARLY ? "<h3>Thanks! Two quick questions and you're done.</h3>" : ""),
  data: { task: "background" },
  // Mark every row of this participant's data with whether they ended early.
  on_finish: () => jsPsych.data.addProperties({ ended_early: ENDED_EARLY }),
};

const strategy = {
  type: jsPsychSurveyText,
  questions: [
    { prompt: "How did you decide which game was being played? (optional)", name: "strategy_game", rows: 3 },
    { prompt: "How did you decide how skilled X was? (optional)", name: "strategy_skill", rows: 3 },
    { prompt: "Anything confusing or broken? (optional)", name: "comments", rows: 2 },
  ],
  data: { task: "strategy" },
};

const saveTrials = UPLOAD ? [{
  type: jsPsychPipe,
  action: "save",
  experiment_id: CONFIG.DATAPIPE_EXPERIMENT_ID,
  filename: `${PID}.csv`,
  data_string: () => jsPsych.data.get().csv(),
}] : [];

// Did the upload to DataPipe succeed? (false if no upload was configured)
function saved() {
  const p = jsPsych.data.get().filter({ trial_type: "pipe" }).values()[0];
  return Boolean(p && p.success);
}

const finish = {
  type: jsPsychHtmlButtonResponse,
  // If the upload failed (or none is configured), don't claim the data were saved:
  // offer a download so the participant can email the file instead.
  stimulus: () => saved()
    ? "<h2>Thank you!</h2><p>Your answers have been saved. You can close this tab.</p>"
    : UPLOAD
      ? `<h2>Thank you!</h2><p><b>There was a problem saving your answers.</b>
         Please click below to download them, and send the file to whoever shared this
         survey with you. Sorry for the trouble!</p>`
      : "<h2>Thank you!</h2><p>(Test mode: no upload configured.) Click below to download the data.</p>",
  choices: () => (saved() ? [] : ["Download my answers (CSV)"]),
  on_finish: () => { if (!saved()) jsPsych.data.get().localSave("csv", `watchgames_${PID}.csv`); },
  data: { task: "end" },
};

// ---------------------------------------------------------------------------
// Assemble and run
// ---------------------------------------------------------------------------

// Two versions. The participant chooses one right after consent.
//   long:  all 16 clips (about 15-20 min)
//   short: 4 clips, one per game, 2 from the training half and 2 from the test half
//          (about 5 min). Across short-version participants every clip is equally likely,
//          so all 16 clips still get rated and both halves stay balanced.
let VERSION = "long";
const CLIPS = { long: [], short: [] };

function pickShortClips(stimuli) {
  const games = Object.keys(GAME_INFO);
  const trainGames = new Set(jsPsych.randomization.sampleWithoutReplacement(games, 2));
  return games.map(g => {
    const split = trainGames.has(g) ? "train" : "test";
    const options = stimuli.filter(c => c.true_game === g && c.split === split);
    return jsPsych.randomization.sampleWithoutReplacement(options, 1)[0];
  });
}

const versionChoice = {
  type: jsPsychHtmlButtonResponse,
  stimulus: `<h2>Pick your version</h2>
    <p>Both versions teach you the same four games. They differ only in how many matches you watch.</p>
    <p><b>Short (~5 minutes):</b> 4 matches. Perfect for a mini study break.<br>
       <b>Long (~15 minutes):</b> 16 matches. If you want to procrastinate a little more
       (and it helps us even more!).</p>`,
  choices: ["Short (~5 min)", "Long (~15 min)"],
  data: { task: "version_choice" },
  on_finish: data => {
    VERSION = data.response === 0 ? "short" : "long";
    jsPsych.data.addProperties({
      version: VERSION, clip_order: CLIPS[VERSION].map(c => c.id).join(","),
    });
  },
};

// The main block for one version; only the chosen one runs.
function mainBlock(version) {
  const clips = CLIPS[version];
  return {
    timeline: [
      unlessEnded({ type: jsPsychHtmlButtonResponse, choices: ["Begin"], data: { task: "begin_main" },
        stimulus: `<h3>That's the practice done.</h3><p>Now the ${clips.length} real clips.
                   Remember: each clip is a new match, and the game could be any of the four.</p>
                   <p class="progress">${version === "long" ? END_EARLY_HTML : ""}</p>`,
        on_load: wireEndEarly,
        on_finish: data => { if (data.ended_early_here) data.task = "ended_early"; } }),
      ...clips.map((c, i) => clipTimeline(c, i + 1, clips.length)),
    ],
    conditional_function: () => VERSION === version,
  };
}

fetch("stimuli.json")
  .then(r => r.json())
  .then(stim => {
    CLIPS.long = jsPsych.randomization.shuffle(stim.stimuli);
    CLIPS.short = jsPsych.randomization.shuffle(pickShortClips(stim.stimuli));
    // Practice: only the first 2 of X's moves, to keep it quick.
    const practice = { ...stim.practice, n_x_moves: 2, moves: stim.practice.moves.slice(0, 3) };
    jsPsych.data.addProperties({
      pid: PID, debug: DEBUG, site_version: SITE_VERSION,
      game_order: GAME_ORDER.join(","), started: new Date().toISOString(),
    });
    const timeline = [consent, versionChoice, tutorial, clipTimeline(practice, 0, 0),
      mainBlock("short"), mainBlock("long"),
      background, unlessEnded(strategy), ...saveTrials, finish];
    jsPsych.run(timeline);
  })
  .catch(err => {
    document.body.innerHTML = `<p style="color:#b00">Could not load the study (${err}). Please contact the researchers.</p>`;
  });
