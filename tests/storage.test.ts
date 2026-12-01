// Run with `npm test` (Node's built-in test runner; needs Node 22.18+ for TypeScript support)
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, String(value)),
    removeItem: (key: string) => void store.delete(key),
    clear: () => store.clear(),
  },
});

const storage = await import('../src/utils/storage.ts');
type WorkoutDay = import('../src/utils/storage.ts').WorkoutDay;

let clock = 1000;

function log(week: number, day: WorkoutDay, totalReps = 10, successful = true) {
  storage.addCompletedWorkout({
    id: `w${clock}`,
    programName: 'Beginner 1',
    week,
    day,
    completedAt: clock++,
    sets: [],
    totalReps,
    duration: 60,
    successful,
  });
}

function totalReps() {
  return storage.getWorkoutHistory().workouts.reduce((sum, w) => sum + w.totalReps, 0);
}

function startAtWeek(week: number) {
  storage.saveUserProgress({ currentProgram: 'Beginner 1', currentWeek: week, startDate: 0 });
}

beforeEach(() => {
  store.clear();
  clock = 1000;
});

test('completed workouts mark their day done; failed ones do not', () => {
  startAtWeek(1);
  log(1, 'monday');
  log(1, 'wednesday', 5, false);
  assert.equal(storage.isWorkoutCompleted(1, 'monday'), true);
  assert.equal(storage.isWorkoutCompleted(1, 'wednesday'), false);
  assert.equal(storage.getNextWorkoutDay(1), 'wednesday');
});

test('legacy records without a successful flag count as completed', () => {
  store.set(
    'workout_history',
    JSON.stringify({ workouts: [{ id: 'old', week: 1, day: 'monday', totalReps: 7, completedAt: 1, sets: [], duration: 1, programName: 'Beginner 1' }] })
  );
  assert.equal(storage.isWorkoutCompleted(1, 'monday'), true);
});

test('redoing a workout keeps both attempts in history', () => {
  startAtWeek(1);
  log(1, 'monday', 10);
  log(1, 'monday', 12);
  assert.equal(storage.getWorkoutHistory().workouts.length, 2);
  assert.equal(totalReps(), 22);
  assert.equal(storage.getCompletedWorkout(1, 'monday')?.totalReps, 12);
});

test('a failed retry does not undo an earlier success', () => {
  startAtWeek(1);
  log(1, 'monday', 10);
  log(1, 'monday', 4, false);
  assert.equal(storage.isWorkoutCompleted(1, 'monday'), true);
});

test('going back to a workout un-marks it and everything after, keeping reps', () => {
  startAtWeek(2);
  log(1, 'monday'); log(1, 'wednesday'); log(1, 'friday');
  log(2, 'monday'); log(2, 'wednesday');

  storage.goBackToWorkout(1, 'wednesday');

  assert.equal(storage.getUserProgress()?.currentWeek, 1);
  assert.equal(storage.isWorkoutCompleted(1, 'monday'), true);
  assert.equal(storage.isWorkoutCompleted(1, 'wednesday'), false);
  assert.equal(storage.isWorkoutCompleted(1, 'friday'), false);
  assert.equal(storage.isWorkoutCompleted(2, 'monday'), false);
  assert.equal(storage.isWorkoutCompleted(2, 'wednesday'), false);
  assert.equal(storage.getNextWorkoutDay(1), 'wednesday');
  assert.equal(totalReps(), 50);
});

test('a repeated workout counts as done again once it is redone', () => {
  startAtWeek(1);
  log(1, 'monday'); log(1, 'wednesday');
  storage.goBackToWorkout(1, 'monday');
  assert.equal(storage.getNextWorkoutDay(1), 'monday');

  log(1, 'monday');
  assert.equal(storage.isWorkoutCompleted(1, 'monday'), true);
  assert.equal(storage.isWorkoutCompleted(1, 'wednesday'), false);
  assert.equal(storage.getNextWorkoutDay(1), 'wednesday');
  assert.equal(totalReps(), 30);
});

test('repeatWeek restarts the current week', () => {
  startAtWeek(3);
  log(3, 'monday'); log(3, 'wednesday'); log(3, 'friday');
  assert.equal(storage.getWeekCompletionStatus(3).allCompleted, true);

  storage.repeatWeek(3);

  assert.equal(storage.getUserProgress()?.currentWeek, 3);
  assert.deepEqual(storage.getWeekCompletionStatus(3), {
    monday: false, wednesday: false, friday: false, allCompleted: false,
  });
});

test('repeatWeek on an earlier week moves the current week back', () => {
  startAtWeek(4);
  log(3, 'friday'); log(4, 'monday');
  storage.repeatWeek(3);
  assert.equal(storage.getUserProgress()?.currentWeek, 3);
  assert.equal(storage.isWorkoutCompleted(4, 'monday'), false);
});

test('going back never moves the current week forward', () => {
  startAtWeek(2);
  storage.goBackToWorkout(5, 'monday');
  assert.equal(storage.getUserProgress()?.currentWeek, 2);
});

test('going back discards an in-progress workout at or after the target only', () => {
  startAtWeek(2);
  const active = {
    programName: 'Beginner 1', week: 2, day: 'wednesday' as WorkoutDay,
    restBetweenSets: 60, sets: [], currentSetIndex: 0, startedAt: 0, completedSets: [],
  };
  storage.saveActiveWorkout(active);
  storage.goBackToWorkout(2, 'friday');
  assert.notEqual(storage.getActiveWorkout(), null);
  storage.goBackToWorkout(2, 'monday');
  assert.equal(storage.getActiveWorkout(), null);
});

test('getPreviousWorkout walks the schedule backwards across weeks', () => {
  assert.deepEqual(storage.getPreviousWorkout(2, 'friday'), { week: 2, day: 'wednesday' });
  assert.deepEqual(storage.getPreviousWorkout(2, 'monday'), { week: 1, day: 'friday' });
  assert.equal(storage.getPreviousWorkout(1, 'monday'), null);
});

test('clearAllData removes only this app\'s keys', () => {
  startAtWeek(1);
  log(1, 'monday');
  store.set('someone_elses_key', 'keep');
  storage.clearAllData();
  assert.equal(storage.getUserProgress(), null);
  assert.equal(storage.getWorkoutHistory().workouts.length, 0);
  assert.equal(store.get('someone_elses_key'), 'keep');
});
