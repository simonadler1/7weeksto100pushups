import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdWarning } from 'react-icons/md';
import {
  getUserProgress,
  getWeekCompletionStatus,
  repeatWeek,
  clearAllData,
  UserProgress,
} from '@/utils/storage';
import { getProgramWeekCount } from '@/utils/workout-helpers';
import ChoiceModal from '@/components/ChoiceModal';

export default function SettingsPage() {
  const navigate = useNavigate();
  const [progress, setProgress] = useState<UserProgress | null>(null);
  const [showResetModal, setShowResetModal] = useState(false);
  const [repeatWeekTarget, setRepeatWeekTarget] = useState<number | null>(null);

  useEffect(() => {
    setProgress(getUserProgress());
  }, []);

  const currentWeek = progress?.currentWeek ?? 1;

  // Weeks can only be moved backwards here; moving forward happens by
  // completing the week's workouts.
  const canRepeatWeek = (week: number) => {
    if (week < currentWeek) return true;
    if (week > currentWeek) return false;
    const status = getWeekCompletionStatus(week);
    return status.monday || status.wednesday || status.friday;
  };

  const confirmRepeatWeek = () => {
    if (repeatWeekTarget === null) return;
    repeatWeek(repeatWeekTarget);
    setRepeatWeekTarget(null);
    setProgress(getUserProgress());
  };

  const confirmReset = () => {
    clearAllData();
    setShowResetModal(false);
    navigate('/onboarding/welcome', { replace: true });
  };

  const totalWeeks = getProgramWeekCount(progress?.currentProgram || 'Beginner 1');
  const weeks = Array.from({ length: totalWeeks }, (_, i) => i + 1);

  return (
    <div className="min-h-dvh bg-background overflow-y-auto">
      <div className="p-6 pt-[60px] flex flex-col gap-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-card-bg border border-card-border flex items-center justify-center active:opacity-70"
          >
            <span className="text-text-primary text-lg">&times;</span>
          </button>
          <span className="text-text-primary text-xl font-semibold">Settings</span>
          <div className="w-10" />
        </div>

        {/* Program Section */}
        <div className="flex flex-col gap-3">
          <span className="text-text-muted text-xs font-semibold tracking-widest">
            PROGRAM
          </span>
          <div className="bg-card-bg rounded-xl p-4 flex justify-between items-center border border-card-border">
            <span className="text-text-primary text-base">Current Program</span>
            <span className="text-text-muted text-base">
              {progress?.currentProgram || 'Beginner 1'}
            </span>
          </div>
        </div>

        {/* Week Section */}
        <div className="flex flex-col gap-3">
          <span className="text-text-muted text-xs font-semibold tracking-widest">
            WEEK
          </span>
          <div className="grid grid-cols-5 gap-2">
            {weeks.map((week) => {
              const isDisabled = !canRepeatWeek(week);
              const isActive = progress?.currentWeek === week;

              return (
                <button
                  key={week}
                  onClick={() => !isDisabled && setRepeatWeekTarget(week)}
                  aria-label={`Week ${week}`}
                  disabled={isDisabled}
                  className={`w-14 h-14 rounded-xl border flex items-center justify-center active:opacity-70 ${
                    isActive
                      ? 'bg-accent-bg border-accent'
                      : isDisabled
                        ? 'bg-card-bg border-card-border opacity-30 cursor-not-allowed'
                        : 'bg-card-bg border-card-border'
                  }`}
                >
                  <span
                    className={`text-lg font-medium ${
                      isActive
                        ? 'text-accent'
                        : isDisabled
                          ? 'text-text-dim'
                          : 'text-text-muted'
                    }`}
                  >
                    {week}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-text-dim text-xs leading-[18px]">
            Tap your current week or an earlier one to go back and repeat it from
            Monday. Your logged push-ups are kept.
          </p>
        </div>

        {/* Data Section */}
        <div className="flex flex-col gap-3">
          <span className="text-text-muted text-xs font-semibold tracking-widest">
            DATA
          </span>
          <button
            onClick={() => setShowResetModal(true)}
            className="bg-card-bg rounded-xl p-4 border border-danger flex items-center justify-center gap-2 active:opacity-70"
          >
            <MdWarning size={20} className="text-danger" />
            <span className="text-danger font-medium">Reset All Progress</span>
          </button>
          <p className="text-text-dim text-xs text-center leading-[18px]">
            This will permanently delete all workout history and start the onboarding
            process again.
          </p>
        </div>

        {/* About Section */}
        <div className="flex flex-col gap-3">
          <span className="text-text-muted text-xs font-semibold tracking-widest">
            ABOUT
          </span>
          <div className="bg-card-bg rounded-xl p-4 flex justify-between items-center border border-card-border">
            <span className="text-text-primary text-base">Version</span>
            <span className="text-text-muted text-base">1.0.0</span>
          </div>
        </div>
      </div>

      <ChoiceModal
        visible={repeatWeekTarget !== null}
        title={
          repeatWeekTarget === currentWeek
            ? `Restart Week ${repeatWeekTarget}?`
            : `Go back to Week ${repeatWeekTarget}?`
        }
        subtitle={`Week ${repeatWeekTarget} and everything after it will be marked as not done. Your logged push-ups are kept.`}
        options={[
          {
            key: 'confirm',
            label: `Repeat from Week ${repeatWeekTarget} Monday`,
            onSelect: confirmRepeatWeek,
          },
        ]}
        onCancel={() => setRepeatWeekTarget(null)}
      />

      {/* Reset Confirmation Modal */}
      {showResetModal && (
        <div className="fixed inset-0 bg-overlay z-50 flex items-center justify-center p-6">
          <div className="bg-card-bg rounded-2xl p-6 flex flex-col items-center gap-4 w-full max-w-xs border border-card-border">
            <MdWarning size={48} className="text-danger" />
            <span className="text-text-primary text-xl font-semibold">
              Reset All Progress?
            </span>
            <p className="text-text-muted text-sm text-center leading-5">
              This will permanently delete all workout history. You will need to complete
              the initial test again. This action cannot be undone.
            </p>
            <div className="flex gap-3 mt-2 w-full">
              <button
                onClick={() => setShowResetModal(false)}
                className="flex-1 py-3.5 rounded-xl bg-card-border text-text-primary font-medium text-center active:opacity-70"
              >
                Cancel
              </button>
              <button
                onClick={confirmReset}
                className="flex-1 py-3.5 rounded-xl bg-danger text-text-primary font-semibold text-center active:opacity-70"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
