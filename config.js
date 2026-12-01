// Settings you may need to change before launching.
const CONFIG = {
  // DataPipe experiment ID (from pipe.jspsych.org). Leave "" to run without
  // uploading: data are then offered as a download at the end (for testing).
  DATAPIPE_EXPERIMENT_ID: "NbLsXdpwzbCk",

  // Shown on the consent page. MUST be replaced with the approved wording
  // before running real participants (ask Katie / the 9.66 TAs which protocol).
  CONSENT_HTML: `
    <p><b>[PLACEHOLDER CONSENT TEXT — replace before collecting real data.]</b></p>
    <p>This study is part of a class project for MIT 9.66 (Computational Cognitive Science).
    You will watch short clips of board games and answer questions about them.
    It takes about 5 minutes (short version) or 15–20 minutes (long version); you choose on the next page. Participation is voluntary and you may stop at any time.
    We record your answers and response times, but not your name or any identifying information.</p>
    <p>Contact: [student names and emails]</p>`,

  ANIMATION_MS: 700,   // delay between showing O's reply and X's next move
};
