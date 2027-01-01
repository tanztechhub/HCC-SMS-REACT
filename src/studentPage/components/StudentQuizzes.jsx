import { useEffect, useRef, useState } from "react";
import { Clock, CheckCircle2, FileText, Loader2, ArrowRight } from "lucide-react";
import toast from "react-hot-toast";
import { formatSeconds } from "../../utils/examTiming";

const API_URL = import.meta.env.VITE_API_URL;

// Unsent answers to timed quizzes, kept in this browser so closing the window loses nothing
const draftKey = (quizId) => `quiz-draft:${quizId}`;
const readDraft = (quizId) => {
  try { return localStorage.getItem(draftKey(quizId)) || ""; } catch { return ""; }
};
const saveDraft = (quizId, text) => {
  try { localStorage.setItem(draftKey(quizId), text); } catch { /* storage unavailable */ }
};
const clearDraft = (quizId) => {
  try { localStorage.removeItem(draftKey(quizId)); } catch { /* storage unavailable */ }
};

const formatCountdown = (ms) => {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  return `${minutes}:${String(totalSeconds % 60).padStart(2, "0")}`;
};

export default function StudentQuizzes() {
  const [quizzes, setQuizzes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentQuiz, setCurrentQuiz] = useState(null);
  const [answer, setAnswer] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isStarting, setIsStarting] = useState(null);
  const [user, setUser] = useState(null);
  const [remainingMs, setRemainingMs] = useState(null);
  // Server time minus this device's time, so a wrong device clock doesn't change the countdown
  const clockOffsetRef = useRef(0);
  const answerRef = useRef("");
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    const userData = JSON.parse(localStorage.getItem("user"));
    if (userData && userData.token) {
      setUser(userData);
      fetchStudentQuizzes(userData);
    } else {
      setIsLoading(false);
      setError("User not authenticated. Please log in.");
    }
  }, []);

  const syncClock = (serverTime) => {
    if (serverTime) clockOffsetRef.current = new Date(serverTime).getTime() - Date.now();
  };

  const fetchStudentQuizzes = async (userData) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_URL}/quizzes/student/single`, {
        headers: {
          Authorization: `Bearer ${userData.token}`,
          groupId: userData.group.groupId,
          studentId: userData.id
        },
      });
      const data = await response.json();
      if (data.success) {
        syncClock(data.serverTime);
        setQuizzes(data.data);
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError("Failed to fetch quizzes. Please check your network connection.");
    } finally {
      setIsLoading(false);
    }
  };

  const updateAnswer = (text) => {
    answerRef.current = text;
    setAnswer(text);
    if (currentQuiz?.deadline) saveDraft(currentQuiz._id, text);
  };

  const showQuiz = (quiz, text) => {
    autoSubmittedRef.current = false;
    answerRef.current = text;
    setAnswer(text);
    setCurrentQuiz(quiz);
  };

  const handleOpenQuiz = async (quiz) => {
    if (quiz.response || !quiz.timeLimitSeconds) {
      showQuiz(quiz, quiz.response?.answer || "");
      return;
    }

    // Timed quiz: opening it starts (or resumes) this student's countdown on the server
    if (!quiz.startedAt && !window.confirm(
      `You will have ${formatSeconds(quiz.timeLimitSeconds)} to answer once you start. ` +
      "Your answer is submitted automatically when the time runs out. The timer keeps running even if you close the quiz. Start now?"
    )) return;

    setIsStarting(quiz._id);
    try {
      const response = await fetch(`${API_URL}/quizzes/${quiz._id}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${user.token}` },
        body: JSON.stringify({ studentId: user.id }),
      });
      const data = await response.json();
      if (!data.success) {
        toast.error(data.message || "Could not start the quiz.");
        return;
      }
      syncClock(data.serverTime);
      showQuiz({ ...quiz, startedAt: data.data.startedAt, deadline: data.data.deadline }, readDraft(quiz._id));
    } catch (err) {
      toast.error("Could not start the quiz. Please check your network connection.");
    } finally {
      setIsStarting(null);
    }
  };

  const handleCloseQuiz = () => {
    setCurrentQuiz(null);
    setAnswer("");
    setRemainingMs(null);
    setError(null);
  };

  // Closing a running timed quiz doesn't pause it, so make sure the student means to
  const requestCloseQuiz = () => {
    const running = currentQuiz?.deadline && !currentQuiz.response && remainingMs > 0 && !isSubmitting;
    if (running && !window.confirm(
      "The timer keeps running while the quiz is closed. Your answer is saved on this device, but if the time runs out before you come back, it is not submitted. Close anyway?"
    )) return;
    handleCloseQuiz();
  };

  const submitQuiz = async ({ timedOut = false } = {}) => {
    const text = answerRef.current;
    if (!timedOut && !text.trim()) {
      toast.error("Please provide an answer.");
      return;
    }
    setIsSubmitting(true);
    setError(null);

    const studentResponse = {
      studentId: user.id,
      studentName: `${user.firstName} ${user.lastName}`,
      admissionNumber: user.admissionNumber,
      course: "Student's Course Name",
      answer: text,
    };

    // A quick way to get the course from local storage, if available
    const student = JSON.parse(localStorage.getItem('student'));
    if (student?.courseName) {
      studentResponse.course = student.courseName;
    } else {
      try {
        const studentRes = await fetch(`${API_URL}/students/${user.admissionNumber}`, {
          headers: { Authorization: `Bearer ${user.token}` },
        });
        const studentData = await studentRes.json();
        if (studentData.success && studentData.data?.courseName) {
          studentResponse.course = studentData.data.courseName;
        }
      } catch {
        // keep the placeholder course
      }
    }

    try {
      const response = await fetch(`${API_URL}/quizzes/${currentQuiz._id}/submit-response`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify(studentResponse),
      });
      const data = await response.json();
      if (data.success) {
        toast.success(timedOut ? "Time is up. Your answer was submitted." : "Response submitted successfully!");
        clearDraft(currentQuiz._id);
        handleCloseQuiz();
        fetchStudentQuizzes(user); // Refresh the list of quizzes
      } else {
        setError(data.message);
        toast.error(`Error: ${data.message}`);
      }
    } catch (err) {
      setError("Failed to submit response. Please try again.");
      toast.error("Failed to submit response. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitQuiz = (e) => {
    e.preventDefault();
    submitQuiz();
  };

  // Countdown for an open timed quiz; submits whatever is written when it reaches zero
  const submitRef = useRef(submitQuiz);
  submitRef.current = submitQuiz;
  const deadline = currentQuiz && !currentQuiz.response ? currentQuiz.deadline : null;
  useEffect(() => {
    if (!deadline) return undefined;
    const deadlineMs = new Date(deadline).getTime();
    const tick = () => {
      const left = deadlineMs - (Date.now() + clockOffsetRef.current);
      setRemainingMs(left);
      if (left <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        submitRef.current({ timedOut: true });
      }
    };
    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [deadline]);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-8">
        <Loader2 className="animate-spin text-orange-600 h-8 w-8" />
      </div>
    );
  }

  if (error && !currentQuiz) {
    return <div className="text-red-500 p-4 text-center px-4 bg-red-50/50 border-2 border-red-600 mb-5">{error}</div>;
  }

  const upcomingQuizzes = quizzes.filter(quiz => new Date(quiz.startDate) > new Date());
  const activeQuizzes = quizzes.filter(quiz => new Date(quiz.startDate) <= new Date() && (quiz.status === 'active' || quiz.startedAt) && !quiz.response);
  const completedQuizzes = quizzes.filter(quiz => quiz.response);
  const timeIsUp = deadline && remainingMs !== null && remainingMs <= 0;

  return (
    <div className="bg-white rounded-lg shadow-lg border-2 border-orange-600 overflow-hidden mb-8">
      <div className="bg-orange-600 text-white p-4 flex items-center">
        <FileText className="mr-2" />
        <p className="text-xl font-bold">Quizzes</p>
      </div>
      <div className="p-6">
        {quizzes.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p>No quizzes available at the moment.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {upcomingQuizzes.length > 0 && (
              <div>
                <h3 className="text-lg font-bold mb-2 text-orange-700">🗓️ Upcoming Quizzes</h3>
                <ul className="space-y-2">
                  {upcomingQuizzes.map(quiz => {
                    const start = new Date(quiz.startDate);
                    const end = new Date(quiz.endDate);

                    // Calculate duration in hours/minutes
                    const durationMs = end - start;
                    const durationMinutes = Math.floor(durationMs / (1000 * 60));
                    const durationHours = Math.floor(durationMinutes / 60);
                    const remainingMinutes = durationMinutes % 60;

                    const durationText =
                      durationHours > 0
                        ? `${durationHours}h ${remainingMinutes}m`
                        : `${durationMinutes} minutes`;

                    return (
                      <li
                        key={quiz._id}
                        className="bg-gray-100 p-4 rounded-lg flex justify-between items-center border border-gray-200"
                      >
                        <div>
                          <p className="font-semibold">{quiz.title}</p>
                          <p className="text-sm text-gray-600">
                            Date: {start.toLocaleDateString()} <br />
                            Time: {start.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} –{" "}
                            {end.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </p>
                          <p className="text-sm text-gray-600">
                            Duration: {durationText}
                          </p>
                          {quiz.timeLimitSeconds && (
                            <p className="text-sm text-gray-600">
                              Time to answer: {formatSeconds(quiz.timeLimitSeconds)}, starting when you open it
                            </p>
                          )}
                          <p className="text-xs text-blue-600 mt-1">
                            This quiz will be active at the above date & time. Please be ready.
                          </p>
                        </div>
                        <Clock className="h-5 w-5 text-gray-500" />
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}


            {/* Active Quizzes */}
            {activeQuizzes.length > 0 && (
              <div>
                <h3 className="text-lg font-bold mb-2 text-blue-700">✍️ Active Quizzes</h3>
                <ul className="space-y-2">
                  {activeQuizzes.map(quiz => (
                    <li key={quiz._id} className="bg-blue-50 p-4 rounded-lg flex justify-between items-center gap-3 border border-blue-200">
                      <div>
                        <p className="font-semibold text-blue-800">{quiz.title}</p>
                        <p className="text-sm text-blue-600">Due: {new Date(quiz.endDate).toLocaleDateString()} at {new Date(quiz.endDate).toLocaleTimeString()}</p>
                        {quiz.timeLimitSeconds && !quiz.timedOut && (
                          <p className="text-sm text-red-700 flex items-center gap-1 mt-1">
                            <Clock className="h-4 w-4" />
                            {quiz.startedAt
                              ? "Timer running. Continue before it runs out."
                              : `Timed: ${formatSeconds(quiz.timeLimitSeconds)} to answer, starting when you open it`}
                          </p>
                        )}
                      </div>
                      {quiz.timedOut ? (
                        <span className="text-sm font-semibold text-red-700 whitespace-nowrap">Time ran out</span>
                      ) : (
                        <button
                          onClick={() => handleOpenQuiz(quiz)}
                          disabled={isStarting === quiz._id}
                          className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-2 px-4 rounded-full text-sm transition-colors duration-200 flex items-center whitespace-nowrap cursor-pointer"
                        >
                          {isStarting === quiz._id
                            ? <Loader2 className="h-4 w-4 animate-spin" />
                            : <>{quiz.startedAt ? "Continue" : "Start Quiz"} <ArrowRight className="ml-2 h-4 w-4" /></>}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Completed Quizzes */}
            {completedQuizzes.length > 0 && (
              <div>
                <h3 className="text-lg font-bold mb-2 text-orange-700">✅ Graded Quizzes</h3>
                <ul className="space-y-2">
                  {completedQuizzes.map(quiz => (
                    <li key={quiz._id} className="bg-orange-50 p-4 rounded-lg flex justify-between items-center border border-orange-200">
                      <div>
                        <p className="font-semibold text-orange-800">{quiz.title}</p>
                        <p className="text-sm text-gray-600">Submitted: {new Date(quiz.response.submittedAt).toLocaleDateString()}</p>
                      </div>
                      <button
                        onClick={() => handleOpenQuiz(quiz)}
                        className="bg-orange-600 hover:bg-orange-700 text-white font-bold py-2 px-4 rounded-full text-sm transition-colors duration-200 cursor-pointer"
                      >
                        View Grade
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Quiz Modal */}
      {currentQuiz && (
        <div className="fixed inset-0 bg-gray-600/75 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b-2 border-gray-300 p-4">
              <h2 className="text-xl font-bold">{currentQuiz.title}</h2>
              <button onClick={requestCloseQuiz} className="text-gray-500 hover:text-gray-700">
                <span className="text-2xl font-bold">&times;</span>
              </button>
            </div>
            {deadline && remainingMs !== null && (
              <div className="border-b-2 border-red-300 bg-red-50 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-red-800">
                    {timeIsUp ? "Time is up. Submitting your answer..." : "Your answer is submitted automatically when the timer reaches zero. Closing this window does not stop the timer."}
                  </p>
                  <div className="flex items-center gap-2 text-2xl font-bold text-red-700" aria-live="polite">
                    <Clock className="h-6 w-6" /> {formatCountdown(remainingMs)}
                  </div>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-red-200">
                  <div
                    className="h-full bg-red-600"
                    style={{ width: `${Math.max(0, Math.min(100, (remainingMs / (currentQuiz.timeLimitSeconds * 1000)) * 100))}%` }}
                  />
                </div>
              </div>
            )}
            <div className="p-6">
              <p className="text-sm text-gray-600 mb-4 italic">
                {new Date(currentQuiz.startDate).toLocaleDateString()} - {new Date(currentQuiz.endDate).toLocaleDateString()}
              </p>
              <div className="prose max-w-none">
                <h3 className="text-lg font-semibold mb-2 text-gray-800">Question:</h3>
                <p className="whitespace-pre-wrap">{currentQuiz.question}</p>
                {currentQuiz.additionalNotes && (
                  <>
                    <h4 className="text-md font-semibold mt-4 text-gray-700">Additional Notes:</h4>
                    <p className="text-sm text-gray-600 whitespace-pre-wrap">{currentQuiz.additionalNotes}</p>
                  </>
                )}
              </div>
              {/* FIXED: Added null check before accessing response.answer */}
              {currentQuiz.response && currentQuiz.response.answer && (
                <div className="py-4">
                  <h5 className="text-xl font-semibold mt-4 text-gray-700">Your Response</h5>
                  <p>{currentQuiz.response.answer}</p>
                </div>
              )}
              {!currentQuiz.response ? (
                // Submission form for active quizzes
                <form onSubmit={handleSubmitQuiz} className="mt-6">
                  <div className="mb-4">
                    <label htmlFor="answer" className="block text-sm font-medium text-gray-700 mb-2">Your Answer:</label>
                    <textarea
                      id="answer"
                      rows="8"
                      value={answer}
                      onChange={(e) => updateAnswer(e.target.value)}
                      readOnly={Boolean(timeIsUp) || isSubmitting}
                      className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-orange-500 focus:ring focus:ring-orange-500 focus:ring-opacity-50 outline-orange-600"
                      required
                    ></textarea>
                  </div>
                  {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
                  <button
                    type="submit"
                    className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold py-3 px-4 rounded-md transition-colors duration-200 flex items-center justify-center cursor-pointer"
                    disabled={isSubmitting || Boolean(timeIsUp)}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="animate-spin mr-2" /> Submitting...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="mr-2" /> Submit Answer
                      </>
                    )}
                  </button>
                </form>
              ) : (
                // Displaying grade and feedback for graded quizzes
                <div className="mt-6 p-4 border border-orange-200 bg-orange-50 rounded-lg">
                  <h3 className="text-lg font-bold text-orange-700 mb-2">Your Grade</h3>
                  <p className="text-3xl font-bold text-orange-600 mb-2">{`${currentQuiz.response.grade || `N/A`} out of ${currentQuiz.weight || 'N/A'}` || 'N/A'}</p>
                  {currentQuiz.response.feedback && (
                    <>
                      <h4 className="font-semibold text-gray-700">Tutor Feedback:</h4>
                      <p className="text-sm text-gray-600 italic whitespace-pre-wrap">{currentQuiz.response.feedback}</p>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
