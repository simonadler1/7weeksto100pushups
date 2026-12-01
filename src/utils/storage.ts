// Storage keys
const STORAGE_KEYS = {
  USER_PROGRESS: 'user_progress',
  WORKOUT_HISTORY: 'workout_history',
  ACTIVE_WORKOUT: 'active_workout',
} as const;

// Types
export type WorkoutDay = 'monday' | 'wednesday' | 'friday';

export const WORKOUT_DAYS: readonly WorkoutDay[] = ['monday', 'wednesday', 'friday'];

export interface UserProgress {
  currentProgram: string;
  currentWeek: number;
  startDate: number;
}

export interface CompletedSet {
  setNumber: number;
  targetReps: number | string;
  actualReps: number;
  completedAt: number;
}

export interface CompletedWorkout {
  id: string;
  programName: string;
  week: number;
  day: WorkoutDay;
  completedAt: number;
  sets: CompletedSet[];
  totalReps: number;
  duration: number;
  // false when the user reported they couldn't finish; absent on legacy records means successful
  successful?: boolean;
  // true once the user went back to repeat this workout: the record stays in
  // history (and in the rep totals) but no longer marks the day as done
  repeated?: boolean;
}

export interface WorkoutHistory {
  workouts: CompletedWorkout[];
}

export interface WorkoutSet {
  setNumber: number;
  targetReps: number | string;
  isMinimum: boolean;
}

export interface ActiveWorkout {
  programName: string;
  week: number;
  day: WorkoutDay;
  restBetweenSets: number;
  sets: WorkoutSet[];
  currentSetIndex: number;
  startedAt: number;
  completedSets: CompletedSet[];
}

// User Progress functions
export function getUserProgress(): UserProgress | null {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.USER_PROGRESS);
    if (!data) return null;
    return JSON.parse(data) as UserProgress;
  } catch (error) {
    console.error('Error getting user progress:', error);
    return null;
  }
}

export function saveUserProgress(progress: UserProgress): void {
  try {
    localStorage.setItem(STORAGE_KEYS.USER_PROGRESS, JSON.stringify(progress));
  } catch (error) {
    console.error('Error saving user progress:', error);
  }
}

export function initializeDefaultProgress(): void {
  const existing = getUserProgress();
  if (!existing) {
    const defaultProgress: UserProgress = {
      currentProgram: 'Beginner 1',
      currentWeek: 1,
      startDate: Date.now(),
    };
    saveUserProgress(defaultProgress);
  }
}

// Workout History functions
export function getWorkoutHistory(): WorkoutHistory {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.WORKOUT_HISTORY);
    if (!data) return { workouts: [] };
    return JSON.parse(data) as WorkoutHistory;
  } catch (error) {
    console.error('Error getting workout history:', error);
    return { workouts: [] };
  }
}

// History is append-only: every attempt is kept so totals never shrink when a
// workout is redone or the schedule is moved back.
export function addCompletedWorkout(workout: CompletedWorkout): void {
  try {
    const history = getWorkoutHistory();
    const workouts = [...history.workouts, workout];

    // Sort by completion date (newest first)
    workouts.sort((a, b) => b.completedAt - a.completedAt);

    saveWorkoutHistory({ workouts });
  } catch (error) {
    console.error('Error adding completed workout:', error);
  }
}

function saveWorkoutHistory(history: WorkoutHistory): void {
  localStorage.setItem(STORAGE_KEYS.WORKOUT_HISTORY, JSON.stringify(history));
}

// A record marks its day as done only if it was successful and the user has
// not since gone back to repeat it.
function countsAsCompleted(workout: CompletedWorkout): boolean {
  return workout.successful !== false && workout.repeated !== true;
}

// The most recent attempt that currently marks (week, day) as done
export function getCompletedWorkout(week: number, day: WorkoutDay): CompletedWorkout | null {
  const history = getWorkoutHistory();
  return (
    history.workouts.find(w => w.week === week && w.day === day && countsAsCompleted(w)) || null
  );
}

export function isWorkoutCompleted(week: number, day: WorkoutDay): boolean {
  return getCompletedWorkout(week, day) !== null;
}

// Get the workout that comes right before (week, day) in the schedule
export function getPreviousWorkout(
  week: number,
  day: WorkoutDay
): { week: number; day: WorkoutDay } | null {
  const index = WORKOUT_DAYS.indexOf(day);
  if (index > 0) return { week, day: WORKOUT_DAYS[index - 1] };
  if (week > 1) return { week: week - 1, day: WORKOUT_DAYS[WORKOUT_DAYS.length - 1] };
  return null;
}

// Position of a workout in the schedule, for ordering comparisons
function scheduleIndex(week: number, day: WorkoutDay): number {
  return week * WORKOUT_DAYS.length + WORKOUT_DAYS.indexOf(day);
}

// Move the schedule back so that (week, day) is the next workout to do.
// That workout and everything after it become "not done" again; the old
// attempts stay in history. Any workout in progress at or after that point
// is discarded since it no longer matches the schedule.
export function goBackToWorkout(week: number, day: WorkoutDay): void {
  try {
    const target = scheduleIndex(week, day);

    const history = getWorkoutHistory();
    saveWorkoutHistory({
      workouts: history.workouts.map(w =>
        scheduleIndex(w.week, w.day) >= target && !w.repeated ? { ...w, repeated: true } : w
      ),
    });

    const progress = getUserProgress();
    if (progress && progress.currentWeek > week) {
      saveUserProgress({ ...progress, currentWeek: week });
    }

    const active = getActiveWorkout();
    if (active && scheduleIndex(active.week, active.day) >= target) {
      clearActiveWorkout();
    }
  } catch (error) {
    console.error('Error moving schedule back:', error);
  }
}

// Repeat a whole week from its first workout
export function repeatWeek(week: number): void {
  goBackToWorkout(week, WORKOUT_DAYS[0]);
}

// The next workout to do in the current week, or null if the week is finished
export function getNextWorkoutDay(week: number): WorkoutDay | null {
  return WORKOUT_DAYS.find(day => !isWorkoutCompleted(week, day)) ?? null;
}

export function getWeekCompletionStatus(week: number): {
  monday: boolean;
  wednesday: boolean;
  friday: boolean;
  allCompleted: boolean;
} {
  const monday = isWorkoutCompleted(week, 'monday');
  const wednesday = isWorkoutCompleted(week, 'wednesday');
  const friday = isWorkoutCompleted(week, 'friday');

  return {
    monday,
    wednesday,
    friday,
    allCompleted: monday && wednesday && friday,
  };
}

// Remove everything this app stored (used by "Reset All Progress")
export function clearAllData(): void {
  try {
    Object.values(STORAGE_KEYS).forEach(key => localStorage.removeItem(key));
  } catch (error) {
    console.error('Error clearing data:', error);
  }
}

// Active Workout functions
export function getActiveWorkout(): ActiveWorkout | null {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.ACTIVE_WORKOUT);
    if (!data) return null;
    return JSON.parse(data) as ActiveWorkout;
  } catch (error) {
    console.error('Error getting active workout:', error);
    return null;
  }
}

export function saveActiveWorkout(workout: ActiveWorkout): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_WORKOUT, JSON.stringify(workout));
  } catch (error) {
    console.error('Error saving active workout:', error);
  }
}

export function clearActiveWorkout(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_WORKOUT);
  } catch (error) {
    console.error('Error clearing active workout:', error);
  }
}
