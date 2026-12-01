import { useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { MdSettings } from 'react-icons/md';
import {
  getUserProgress,
  getWeekCompletionStatus,
  getActiveWorkout,
  getWorkoutHistory,
  getCompletedWorkout,
  getPreviousWorkout,
  goBackToWorkout,
  repeatWeek,
  saveUserProgress,
  clearActiveWorkout,
  UserProgress,
  WORKOUT_DAYS,
} from '@/utils/storage';
import {
  capitalizeDayName,
  getProgramWeekCount,
  DayOfWeek,
} from '@/utils/workout-helpers';
import ChoiceModal, { type ChoiceOption } from '@/components/ChoiceModal';

export default function HomePage() {
  const navigate = useNavigate();
  const [progress, setProgress] = useState<UserProgress | null>(null);
  const [weekCompletion, setWeekCompletion] = useState({
    monday: false,
    wednesday: false,
    friday: false,
    allCompleted: false,
  });
  const [hasActiveWorkout, setHasActiveWorkout] = useState(false);
  const [activeWorkoutDay, setActiveWorkoutDay] = useState<DayOfWeek | null>(null);
  const [totalReps, setTotalReps] = useState(0);
  const [completedDayMenu, setCompletedDayMenu] = useState<DayOfWeek | null>(null);
  const [showAdjustPlan, setShowAdjustPlan] = useState(false);

  useEffect(() => {
    loadData();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') loadData();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const loadData = () => {
    const userProgress = getUserProgress();
    setProgress(userProgress);

    if (userProgress) {
      const completion = getWeekCompletionStatus(userProgress.currentWeek);
      setWeekCompletion(completion);

      const active = getActiveWorkout();
      if (active) {
        // An in-progress workout only counts if it is still part of the
        // current week and that day has not been completed since
        const isCompleted =
          active.week !== userProgress.currentWeek || completion[active.day];
        setHasActiveWorkout(!isCompleted);
        setActiveWorkoutDay(!isCompleted ? active.day : null);
        if (isCompleted) {
          clearActiveWorkout();
        }
      } else {
        setHasActiveWorkout(false);
        setActiveWorkoutDay(null);
      }

      // Calculate total reps
      const history = getWorkoutHistory();
      const total = history.workouts.reduce((sum, w) => sum + w.totalReps, 0);
      setTotalReps(total);
    }
  };

  const handleStartWorkout = (day: DayOfWeek) => {
    if (!progress) return;
    navigate(
      `/workout/${day}?week=${progress.currentWeek}&program=${encodeURIComponent(progress.currentProgram)}`
    );
  };

  const handleResumeWorkout = () => {
    const active = getActiveWorkout();
    if (active) {
      navigate(
        `/workout/${active.day}?week=${active.week}&program=${encodeURIComponent(active.programName)}&resume=true`
      );
    }
  };

  const handleAdvanceWeek = () => {
    if (progress && progress.currentWeek < getProgramWeekCount(progress.currentProgram)) {
      const newProgress: UserProgress = {
        ...progress,
        currentWeek: progress.currentWeek + 1,
      };
      saveUserProgress(newProgress);
      setProgress(newProgress);
      loadData();
    }
  };

  const getEarliestUncompletedDay = (): DayOfWeek | null => {
    if (!weekCompletion.monday) return 'monday';
    if (!weekCompletion.wednesday) return 'wednesday';
    if (!weekCompletion.friday) return 'friday';
    return null;
  };

  const days = WORKOUT_DAYS;
  const totalWeeks = progress ? getProgramWeekCount(progress.currentProgram) : 1;
  const progressPercent = progress ? (progress.currentWeek / totalWeeks) * 100 : 0;

  // Schedule adjustments keep every logged workout; they only change what counts as done
  const applyAdjustment = (adjust: () => void) => {
    adjust();
    setShowAdjustPlan(false);
    setCompletedDayMenu(null);
    loadData();
  };

  const getCompletedDayOptions = (day: DayOfWeek): ChoiceOption[] => {
    if (!progress) return [];
    const week = progress.currentWeek;
    const isLastDone =
      day === days[days.length - 1] || !weekCompletion[days[days.indexOf(day) + 1]];
    return [
      {
        key: 'repeat-from-here',
        label: `Repeat from ${capitalizeDayName(day)}`,
        description: isLastDone
          ? `Mark ${capitalizeDayName(day)} as not done so it's your next workout.`
          : `Mark ${capitalizeDayName(day)} and the workouts after it as not done, so your plan picks up from here.`,
        onSelect: () => applyAdjustment(() => goBackToWorkout(week, day)),
      },
      {
        key: 'practice',
        label: 'Just do it again',
        description: 'Extra practice. Your plan stays where it is.',
        onSelect: () => {
          setCompletedDayMenu(null);
          handleStartWorkout(day);
        },
      },
    ];
  };

  const getAdjustPlanOptions = (): ChoiceOption[] => {
    if (!progress) return [];
    const week = progress.currentWeek;
    const options: ChoiceOption[] = [];

    // The workout done most recently in schedule order, i.e. the one right before the next one up
    const nextDay = getEarliestUncompletedDay();
    const last = nextDay
      ? getPreviousWorkout(week, nextDay)
      : { week, day: days[days.length - 1] };
    if (last) {
      options.push({
        key: 'repeat-last',
        label: 'Repeat last workout',
        description: `Go back to Week ${last.week} ${capitalizeDayName(last.day)} and continue from there.`,
        onSelect: () => applyAdjustment(() => goBackToWorkout(last.week, last.day)),
      });
    }
    // Only useful when it differs from "repeat last workout"
    if (weekCompletion.wednesday) {
      options.push({
        key: 'restart-week',
        label: `Restart Week ${week}`,
        description: 'Start this week over from Monday.',
        onSelect: () => applyAdjustment(() => repeatWeek(week)),
      });
    }
    if (week > 1) {
      options.push({
        key: 'previous-week',
        label: `Go back to Week ${week - 1}`,
        description: `Repeat all of Week ${week - 1} before returning to Week ${week}.`,
        onSelect: () => applyAdjustment(() => repeatWeek(week - 1)),
      });
    }
    return options;
  };

  const adjustPlanOptions = getAdjustPlanOptions();
  const completedDayRecord =
    progress && completedDayMenu
      ? getCompletedWorkout(progress.currentWeek, completedDayMenu)
      : null;

  if (!progress) {
    return (
      <div className="min-h-dvh bg-background flex items-center justify-center">
        <span className="text-text-primary text-lg text-center mt-[100px]">Loading...</span>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-background relative">
      {/* Settings Button */}
      <button
        onClick={() => navigate('/settings')}
        aria-label="Settings"
        className="absolute top-[60px] right-6 z-10 w-11 h-11 rounded-full bg-card-bg border border-card-border flex items-center justify-center active:opacity-70"
      >
        <MdSettings size={24} className="text-text-muted" />
      </button>

      <div className="overflow-y-auto p-6 flex flex-col gap-6 pt-[100px]">
        {/* Hero Card with Week Progress */}
        <div className="bg-card-bg rounded-2xl p-7 shadow-[0_0_24px_rgba(0,255,255,0.15)] flex flex-col gap-5">
          <div className="flex items-baseline justify-center gap-1">
            <span className="text-text-secondary text-sm font-semibold tracking-widest mr-2">
              WEEK
            </span>
            <span className="text-accent text-[64px] font-light">{progress.currentWeek}</span>
            <span className="text-text-muted text-[28px] font-light">/{totalWeeks}</span>
          </div>
          <div className="h-1 bg-card-border rounded-sm overflow-hidden">
            <div
              className="h-full bg-accent rounded-sm"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Resume Workout Button */}
        {hasActiveWorkout && (
          <button
            onClick={handleResumeWorkout}
            className="bg-warning py-4 rounded-xl text-center active:opacity-70"
          >
            <span className="text-text-primary text-base font-semibold">Resume Workout</span>
          </button>
        )}

        {/* Workout Day Cards */}
        <div className="flex flex-col gap-2.5">
          {days.map((day) => {
            const isCompleted = weekCompletion[day];
            const isNextUp = !hasActiveWorkout && day === getEarliestUncompletedDay();
            const isInProgress = activeWorkoutDay === day;

            return (
              <button
                key={day}
                onClick={() =>
                  isInProgress
                    ? handleResumeWorkout()
                    : isCompleted
                      ? setCompletedDayMenu(day)
                      : handleStartWorkout(day)
                }
                className={`flex items-center justify-between p-[18px] rounded-[14px] border active:opacity-70 ${
                  isCompleted
                    ? 'border-accent bg-accent-bg'
                    : isInProgress
                      ? 'border-warning bg-warning-bg shadow-[0_0_12px_rgba(255,149,0,0.3)]'
                      : isNextUp
                        ? 'border-accent bg-card-bg shadow-[0_0_12px_rgba(0,255,255,0.25)]'
                        : 'bg-card-bg border-card-border'
                }`}
              >
                <div className="flex-1 flex flex-col gap-1 text-left">
                  <span
                    className={`text-base font-medium ${
                      isCompleted
                        ? 'text-accent'
                        : isNextUp || isInProgress
                          ? 'text-text-primary'
                          : 'text-text-dim'
                    }`}
                  >
                    {capitalizeDayName(day)}
                  </span>
                  {isInProgress && (
                    <span className="text-warning text-[10px] font-bold tracking-wider">
                      IN PROGRESS
                    </span>
                  )}
                </div>
                {isCompleted && (
                  <span className="text-accent text-lg font-semibold">&#10003;</span>
                )}
                {isNextUp && <span className="text-accent text-xl">&rarr;</span>}
                {isInProgress && <span className="text-warning text-base">&#9654;</span>}
              </button>
            );
          })}
        </div>

        {/* Adjust Plan */}
        {adjustPlanOptions.length > 0 && (
          <button
            onClick={() => setShowAdjustPlan(true)}
            className="self-center py-2 px-4 active:opacity-70"
          >
            <span className="text-text-muted text-sm underline underline-offset-4">
              Need to repeat a workout or week?
            </span>
          </button>
        )}

        {/* Program Complete Banner */}
        {weekCompletion.allCompleted && progress.currentWeek >= totalWeeks && (
          <div className="bg-card-bg rounded-2xl p-5 border border-accent flex flex-col items-center gap-1">
            <span className="text-accent text-lg font-semibold">Program Complete!</span>
            <span className="text-text-muted text-sm text-center">
              You finished all {totalWeeks} weeks of {progress.currentProgram}.
            </span>
          </div>
        )}

        {/* Week Complete Banner */}
        {weekCompletion.allCompleted && progress.currentWeek < totalWeeks && (
          <div className="bg-card-bg rounded-2xl p-5 border border-accent flex flex-col items-center gap-3">
            <span className="text-accent text-lg font-semibold">
              Week {progress.currentWeek} Complete!
            </span>
            <button
              onClick={handleAdvanceWeek}
              className="bg-accent py-3.5 px-6 rounded-[10px] active:opacity-70"
            >
              <span className="text-background text-sm font-bold">
                Advance to Week {progress.currentWeek + 1}
              </span>
            </button>
          </div>
        )}

        {/* Total Stats */}
        <div className="flex flex-col items-center gap-1 py-2">
          <span className="text-text-primary text-4xl font-light">{totalReps}</span>
          <span className="text-text-secondary text-sm">push-ups</span>
        </div>

        {/* Start Button for Next Workout */}
        {!weekCompletion.allCompleted && !hasActiveWorkout && (
          <button
            onClick={() => {
              const nextDay = getEarliestUncompletedDay();
              if (nextDay) handleStartWorkout(nextDay);
            }}
            className="border border-accent py-4 rounded-xl text-center active:opacity-70"
          >
            <span className="text-accent text-base font-medium">
              Start {capitalizeDayName(getEarliestUncompletedDay() || 'monday')}
            </span>
          </button>
        )}
      </div>

      <ChoiceModal
        visible={completedDayMenu !== null}
        title={
          completedDayMenu
            ? `Week ${progress.currentWeek} ${capitalizeDayName(completedDayMenu)}`
            : ''
        }
        subtitle={
          completedDayRecord
            ? `Completed with ${completedDayRecord.totalReps} push-ups. Not happy with it?`
            : undefined
        }
        options={completedDayMenu ? getCompletedDayOptions(completedDayMenu) : []}
        onCancel={() => setCompletedDayMenu(null)}
      />

      <ChoiceModal
        visible={showAdjustPlan}
        title="Adjust your plan"
        subtitle={
          hasActiveWorkout
            ? 'Go back and repeat as much as you need. Your logged push-ups are kept, but your workout in progress may be discarded.'
            : 'Go back and repeat as much as you need. Your logged push-ups are kept.'
        }
        options={adjustPlanOptions}
        onCancel={() => setShowAdjustPlan(false)}
      />
    </div>
  );
}
