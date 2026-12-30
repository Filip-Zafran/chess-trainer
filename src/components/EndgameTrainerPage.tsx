import { useState } from "react";
import { recordTrainingAttempt } from "../storage/trainingStore";

const lessons = [
  { id: "opposition", name: "Opposition", question: "In a basic king-and-pawn ending, what does taking the opposition try to achieve?", answer: "Force the opposing king to yield a square so your king can advance.", hint: "Think about who has to move when the kings face each other with one square between them.", detail: "Opposition is a king-positioning tool. The side not to move has the direct opposition in the simple facing-kings setup; use it to gain access to key squares or escort the pawn." },
  { id: "passed-pawn", name: "Passed pawns", question: "What makes a pawn a passed pawn?", answer: "No opposing pawn can stop it on its file or an adjacent file.", hint: "Check the enemy pawns ahead of it and on neighbouring files.", detail: "A passed pawn has no opposing pawn that can block or capture it on its route to promotion. Its value depends on king support, distance, and tactical details." },
  { id: "rook-endgame", name: "Rook activity", question: "When defending a rook ending, where is an active rook often most useful?", answer: "Behind the passed pawn.", hint: "A rook can support its own pawn from behind or attack an enemy pawn from behind.", detail: "Rooks are often strongest behind passed pawns: they can support their own pawn as it advances or attack an opposing passer along its file." },
];

export function EndgameTrainerPage() {
  const [lessonId, setLessonId] = useState(lessons[0].id);
  const [choice, setChoice] = useState("");
  const [hint, setHint] = useState(false);
  const [checked, setChecked] = useState(false);
  const [complete, setComplete] = useState(false);
  const lesson = lessons.find((item) => item.id === lessonId) ?? lessons[0];
  const answers = [lesson.answer, "The side with more pawns must always push immediately.", "The king should remain on the back rank."].sort((a, b) => a.localeCompare(b));
  function chooseLesson(id: string) { setLessonId(id); setChoice(""); setHint(false); setChecked(false); setComplete(false); }
  function check() {
    setChecked(true);
    const success = choice === lesson.answer;
    setComplete(success);
    recordTrainingAttempt("endgame", lesson.id, success);
  }
  return <section className="settings-page">
    <div className="eyebrow"><span className="eyebrow-line" /> TECHNIQUE AND PRECISION</div>
    <h1>Endgame trainer<span className="accent-dot">.</span></h1>
    <p className="welcome-subtitle">Study a principle, answer a quick check, and repeat the positions you miss.</p>
    <section className="game-panel endgame-panel">
      <label className="settings-field"><span>Lesson</span><select value={lessonId} onChange={(event) => chooseLesson(event.target.value)}>{lessons.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
      <h2 className="tactical-title">{lesson.question}</h2>
      <div className="endgame-answers">{answers.map((answer) => <button className={choice === answer ? "selected" : ""} key={answer} onClick={() => { setChoice(answer); setChecked(false); }}>{answer}</button>)}</div>
      {hint && !checked && <p className="opening-plan">{lesson.hint}</p>}
      {checked && <div className={complete ? "endgame-feedback correct" : "endgame-feedback"}><strong>{complete ? "Correct" : "Review the principle"}</strong><p>{lesson.detail}</p></div>}
      <div className="opening-actions"><button onClick={() => setHint(true)}>Give me a hint</button><button disabled={!choice} onClick={check}>Check answer</button><button onClick={() => { setChoice(""); setHint(false); setChecked(false); setComplete(false); }}>Try again</button></div>
    </section>
  </section>;
}
