// Settings you may need to change before launching.
const CONFIG = {
  // DataPipe experiment ID (from pipe.jspsych.org). Leave "" to run without
  // uploading: data are then offered as a download at the end (for testing).
  DATAPIPE_EXPERIMENT_ID: "NbLsXdpwzbCk",

  // Shown on the consent page. The page adds the "By clicking 'I agree'..." line itself.
  CONSENT_HTML: `
    <p>This survey is part of a class project for MIT 9.66 (Computational Cognitive Science).
    You will watch short clips of board games and answer questions about them.</p>
    <p>We have two versions of the survey that you can pick from on the next page:</p>
    <ul>
      <li><b>Short version (~5 minutes)</b>: perfect for a mini study break</li>
      <li><b>Long version (~15 minutes)</b>: if you want to procrastinate a little more</li>
    </ul>
    <p>Participation is voluntary and you may stop at any time. We record your answers and
    response times, but not your name or any identifying information.</p>
    <p>We really appreciate your help with this project, and have fun thinking about games!</p>`,

  ANIMATION_MS: 700,   // delay between showing O's reply and X's next move
};
