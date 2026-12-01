import { useEffect, useState } from 'react';
import ChoiceModal, { type ChoiceOption } from '@/components/ChoiceModal';
import { getPreviousWorkout, type WorkoutDay } from '@/utils/storage';
import { capitalizeDayName } from '@/utils/workout-helpers';

// What to do with the schedule after a workout the user could not finish
export type IncompleteChoice = 'repeat-workout' | 'back-one' | 'repeat-week';

interface WorkoutCompleteModalProps {
  visible: boolean;
  week: number;
  day: WorkoutDay;
  onCompleted: () => void;
  onIncomplete: (choice: IncompleteChoice) => void;
}

export default function WorkoutCompleteModal({
  visible,
  week,
  day,
  onCompleted,
  onIncomplete,
}: WorkoutCompleteModalProps) {
  const [stage, setStage] = useState<'question' | 'options'>('question');

  useEffect(() => {
    if (visible) {
      setStage('question');
    }
  }, [visible]);

  if (!visible) return null;

  if (stage === 'options') {
    const dayName = capitalizeDayName(day);
    const previous = getPreviousWorkout(week, day);

    const options: ChoiceOption[] = [
      {
        key: 'repeat-workout',
        label: `Repeat ${dayName}`,
        description: `Try this workout again next time. Nothing else changes.`,
        onSelect: () => onIncomplete('repeat-workout'),
      },
    ];
    if (previous) {
      const previousName =
        previous.week === week
          ? capitalizeDayName(previous.day)
          : `Week ${previous.week} ${capitalizeDayName(previous.day)}`;
      options.push({
        key: 'back-one',
        label: 'Go back one workout',
        description: `Redo ${previousName} first, then build back up to ${dayName}.`,
        onSelect: () => onIncomplete('back-one'),
      });
    }
    // On the first day of the week this would be the same as repeating the workout
    if (previous && previous.week === week) {
      options.push({
        key: 'repeat-week',
        label: `Repeat Week ${week}`,
        description: `Start this week over from Monday.`,
        onSelect: () => onIncomplete('repeat-week'),
      });
    }

    return (
      <ChoiceModal
        visible
        title="No problem!"
        subtitle="Finish any remaining push-ups in as many sets as you need, resting as long as necessary. Then choose how to adjust your plan. Your logged push-ups are kept either way."
        options={options}
        onCancel={() => setStage('question')}
        cancelLabel="Back"
      />
    );
  }

  return (
    <div className="fixed inset-0 bg-overlay z-50 flex items-center justify-center p-6">
      <div className="bg-card-bg rounded-3xl p-8 flex flex-col items-center gap-5 min-w-[300px] max-w-[400px] border border-card-border">
        <span className="text-2xl font-light text-text-primary text-center">
          Did you complete the workout?
        </span>

        <span className="text-sm text-text-muted text-center">
          Were you able to finish every set at the target reps?
        </span>

        <div className="flex gap-3 w-full">
          <button
            onClick={() => setStage('options')}
            className="flex-1 py-3.5 rounded-xl border border-card-border text-text-muted font-medium active:opacity-70 transition-opacity"
          >
            Not quite
          </button>
          <button
            onClick={onCompleted}
            className="flex-1 py-3.5 rounded-xl bg-accent text-background font-semibold active:opacity-70 transition-opacity"
          >
            Yes!
          </button>
        </div>
      </div>
    </div>
  );
}
