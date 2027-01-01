// Timing rules shared by the tutor's exam and quiz forms and the student's exam runner.
// Timed exams show one question at a time; each question moves on when its time runs out.

export const MIN_QUESTION_SECONDS = 10;
export const MAX_QUESTION_SECONDS = 60 * 60;
export const DEFAULT_QUESTION_SECONDS = 90;

export const isQuestionSeconds = (seconds) =>
  Number.isFinite(seconds) && seconds >= MIN_QUESTION_SECONDS && seconds <= MAX_QUESTION_SECONDS;

const isMultipleChoice = (question) =>
  String(question?.type || '').trim().toLowerCase() === 'multiplechoice';

// The exam's timing choice. Exams saved before tutors could choose have no mode:
// all-multiple-choice ones ran at 90 seconds a question, anything else was untimed.
export const examTiming = (exam) => {
  if (exam?.timing?.mode) {
    return { mode: exam.timing.mode, secondsPerQuestion: exam.timing.secondsPerQuestion || DEFAULT_QUESTION_SECONDS };
  }
  const legacyTimed = exam?.answerMode !== 'tutor' && exam?.questions?.length > 0 && exam.questions.every(isMultipleChoice);
  return { mode: legacyTimed ? 'all' : 'none', secondsPerQuestion: DEFAULT_QUESTION_SECONDS };
};

// Seconds for each question in the exam's own order, or null when the exam is untimed.
export const questionSeconds = (exam) => {
  const { mode, secondsPerQuestion } = examTiming(exam);
  if (mode === 'none' || exam?.answerMode === 'tutor' || !exam?.questions?.length) return null;
  return exam.questions.map((question) =>
    mode === 'each' && isQuestionSeconds(question.timeLimitSeconds) ? question.timeLimitSeconds : secondsPerQuestion
  );
};

// 90 -> "1m 30s", 600 -> "10m", 45 -> "45s", 3725 -> "1h 2m 5s"
export const formatSeconds = (totalSeconds) => {
  const seconds = Math.max(0, Math.round(totalSeconds || 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return [hours && `${hours}h`, minutes && `${minutes}m`, (rest || seconds === 0) && `${rest}s`].filter(Boolean).join(' ');
};
