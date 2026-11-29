import React, { useState, useMemo } from 'react';
import {
  X,
  Sparkles,
  CalendarRange,
  CheckCircle2,
  Play,
  Plus,
  Bot,
  Trash2,
  Pencil,
} from 'lucide-react';
import {
  BODY_PART_SETS,
  HIIT_CARDIO_EXERCISES,
  generateAiExercise,
  generateCustomUserPlan,
  buildCustomPlanDaySession,
  getTodaysCustomPlanDay,
} from '../../data/hiitAndLeapWorkouts';
import { HOME_WORKOUTS_EXPANDED } from '../../data/homeWorkoutsExpanded';
import { CALISTHENICS_EXERCISES } from '../../data/calisthenicsExercises';
import { YOGA_AND_HOME_WORKOUTS } from '../../data/yogaAndHomeWorkouts';
import { useApp } from '../../context/AppContext';

export function AiAndCustomPlanModal({ isOpen, onClose }) {
  const {
    user,
    wellnessToday,
    customExercises,
    saveCustomUserPlan,
    deleteCustomUserPlan,
    saveUserAiExercise,
    setActiveGuidedSession,
    hasPaidPlan,
    openPlanUpgradeModal,
  } = useApp();

  const [mode, setMode] = useState('custom_plan'); // 'custom_plan' | 'ai_exercise'

  // Custom Plan Builder State
  const [editingPlanId, setEditingPlanId] = useState('');
  const [planName, setPlanName] = useState('');
  const [goal, setGoal] = useState('fat_loss');
  const [selectedTypes, setSelectedTypes] = useState(['hiit_cardio', 'abs', 'yoga_mobility']);
  const [durationDays, setDurationDays] = useState(30);
  const [dailyMinutes, setDailyMinutes] = useState(30);
  const [daysPerWeek, setDaysPerWeek] = useState(5);
  const [savedNotice, setSavedNotice] = useState('');

  // AI Exercise Generator State
  const [aiGoal, setAiGoal] = useState('fat_loss');
  const [aiBodyPart, setAiBodyPart] = useState('hiit_cardio');
  const [aiEquipment, setAiEquipment] = useState('bodyweight');
  const [aiLevel, setAiLevel] = useState('Intermediate');
  const [aiFocus, setAiFocus] = useState('');
  const [generatedEx, setGeneratedEx] = useState(() =>
    generateAiExercise({ goal: 'fat_loss', bodyPart: 'hiit_cardio', equipment: 'bodyweight', level: 'Intermediate' })
  );

  const previewPlan = useMemo(
    () =>
      generateCustomUserPlan({
        id: editingPlanId || 'preview-draft',
        planName,
        goal,
        exerciseTypes: selectedTypes,
        durationDays,
        dailyMinutes,
        daysPerWeek,
        userWeightKg: user?.currentWeight || 75,
      }),
    [editingPlanId, planName, goal, selectedTypes, durationDays, dailyMinutes, daysPerWeek, user?.currentWeight]
  );

  const combinedCatalog = useMemo(
    () => [
      ...(Array.isArray(user?.customAiExercises) ? user.customAiExercises : []),
      ...(Array.isArray(customExercises) ? customExercises : []),
      ...HIIT_CARDIO_EXERCISES,
      ...HOME_WORKOUTS_EXPANDED,
      ...CALISTHENICS_EXERCISES,
      ...YOGA_AND_HOME_WORKOUTS,
    ],
    [user?.customAiExercises, customExercises]
  );

  if (!isOpen) return null;

  const toggleType = (id) => {
    setSelectedTypes((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((x) => x !== id)
          : prev
        : [...prev, id]
    );
  };

  const resetDraft = () => {
    setEditingPlanId('');
    setPlanName('');
  };

  const launchCustomSession = (planObj, dayRow = null) => {
    const builtSession = buildCustomPlanDaySession({
      plan: planObj,
      dayRow,
      catalogExercises: combinedCatalog,
      userWeightKg: user?.currentWeight || 75,
    });
    onClose();
    setActiveGuidedSession(builtSession);
  };

  const handleSaveCustomPlan = ({ startNow = false } = {}) => {
    const builtPlan = generateCustomUserPlan({
      id: editingPlanId || undefined,
      planName,
      goal,
      exerciseTypes: selectedTypes,
      durationDays,
      dailyMinutes,
      daysPerWeek,
      userWeightKg: user?.currentWeight || 75,
    });
    const saved = saveCustomUserPlan(builtPlan, true) || builtPlan;
    setEditingPlanId(saved.id);
    if (startNow) {
      launchCustomSession(saved, getTodaysCustomPlanDay(saved));
      return;
    }
    setSavedNotice(`Saved & activated "${saved.title}"! Tap Start Workout or any weekday to begin.`);
    setTimeout(() => setSavedNotice(''), 3200);
  };

  const handleLoadPlanIntoEditor = (cp) => {
    setEditingPlanId(cp.id);
    setPlanName(cp.title || '');
    setGoal(cp.goal || 'fat_loss');
    setSelectedTypes(Array.isArray(cp.exerciseTypes) && cp.exerciseTypes.length ? cp.exerciseTypes : ['hiit_cardio', 'abs']);
    setDurationDays(Number(cp.durationDays) || 30);
    setDailyMinutes(Number(cp.dailySessionMinutes) || 30);
    setDaysPerWeek(Number(cp.workoutDaysPerWeek) || 5);
    setSavedNotice(`Loaded "${cp.title}" for editing.`);
    setTimeout(() => setSavedNotice(''), 2200);
  };

  const handleGenerateAi = () => {
    const ex = generateAiExercise({
      goal: aiGoal,
      bodyPart: aiBodyPart,
      equipment: aiEquipment,
      level: aiLevel,
      customFocus: aiFocus,
    });
    setGeneratedEx(ex);
  };

  const handleSaveAiExercise = () => {
    const saved = saveUserAiExercise?.(generatedEx);
    setSavedNotice(`Saved AI Exercise "${saved?.name || generatedEx.name}" to your Exercise Library!`);
    setTimeout(() => setSavedNotice(''), 2600);
  };

  const handleLaunchAiExerciseNow = (ex = generatedEx) => {
    if (ex.level === 'Advanced' && !hasPaidPlan) {
      openPlanUpgradeModal?.('Upgrade to the ₹249/yr All-Access Plan to launch Advanced intensity AI exercises.');
      return;
    }
    onClose();
    setActiveGuidedSession({
      routineTitle: `AI Guided Session: ${ex.name}`,
      badge: 'AI Voice-Coached Protocol',
      exercises: [ex, ex, ex],
      restDurationSeconds: 15,
      isLowImpact: ex.lowImpact,
    });
  };

  const savedCustomPlans = wellnessToday?.customUserPlans || [];
  const savedAiExercises = Array.isArray(user?.customAiExercises) ? user.customAiExercises : [];
  const todayDayObj = getTodaysCustomPlanDay(previewPlan);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-xl animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-2xl max-h-[92dvh] sm:max-h-[90vh] glass-panel-glow rounded-t-3xl sm:rounded-3xl border border-amber-500/30 text-slate-100 shadow-2xl flex flex-col overflow-hidden">
        {/* Header (shrink-0 prevents top clipping on smaller screens) */}
        <div className="shrink-0 p-4 sm:p-5 bg-obsidian-900/95 border-b border-amber-500/15 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/35 text-amber-400 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">
                AI Architect &amp; Custom Builder
              </span>
              <h2 className="text-base sm:text-xl font-black text-white truncate">
                Build Custom Plan or AI Exercise
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close builder"
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch (shrink-0 prevents squeeze) */}
        <div className="shrink-0 flex p-2 bg-black/50 border-b border-white/10 gap-2 px-4">
          <button
            type="button"
            onClick={() => setMode('custom_plan')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              mode === 'custom_plan'
                ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-black'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <CalendarRange className="w-4 h-4 shrink-0" />
            <span className="truncate">Custom Goal &amp; Exercise Plan</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('ai_exercise')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              mode === 'ai_exercise'
                ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-black'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span className="truncate">AI Exercise Generator</span>
          </button>
        </div>

        {/* Scrollable Workspace Body */}
        <div className="flex-1 min-h-0 p-4 sm:p-6 space-y-5 overflow-y-auto overscroll-contain text-xs">
          {savedNotice && (
            <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          {mode === 'custom_plan' ? (
            <div className="space-y-4">
              {editingPlanId && (
                <div className="px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-amber-200 font-semibold">
                    Editing existing plan · Saving updates it live
                  </span>
                  <button
                    type="button"
                    onClick={resetDraft}
                    className="px-2.5 py-1 rounded-lg bg-black/50 text-white font-bold hover:bg-black"
                  >
                    + New Draft
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Custom Plan Title (Optional)
                  </label>
                  <input
                    type="text"
                    value={planName}
                    onChange={(e) => setPlanName(e.target.value)}
                    placeholder="e.g., Summer Abs & 30m HIIT"
                    className="w-full px-3 py-2.5 rounded-xl glass-input text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Primary Goal
                  </label>
                  <select
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl glass-input text-white"
                  >
                    <option className="bg-obsidian-900" value="fat_loss">Fast Fat Loss &amp; Core Definition</option>
                    <option className="bg-obsidian-900" value="muscle_gain">Lean Muscle Hypertrophy</option>
                    <option className="bg-obsidian-900" value="stamina">HIIT Stamina &amp; Endurance</option>
                    <option className="bg-obsidian-900" value="flexibility">Mobility, Yoga &amp; Posture</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block mb-1.5">
                  Select Your Exercise Types ({selectedTypes.length} active)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {BODY_PART_SETS.map((item) => {
                    const checked = selectedTypes.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleType(item.id)}
                        className={`p-2.5 rounded-xl border text-left transition ${
                          checked
                            ? 'bg-amber-500/20 border-amber-400 text-white'
                            : 'bg-black/45 border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        <div className="font-bold flex items-center justify-between gap-1">
                          <span className="truncate">{item.icon} {item.label.split(' ')[0]}</span>
                          {checked && <CheckCircle2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                    Plan Days
                  </label>
                  <select
                    value={durationDays}
                    onChange={(e) => setDurationDays(Number(e.target.value))}
                    className="w-full px-2.5 sm:px-3 py-2 rounded-xl glass-input text-white"
                  >
                    <option className="bg-obsidian-900" value={14}>14 Days</option>
                    <option className="bg-obsidian-900" value={30}>30 Days</option>
                    <option className="bg-obsidian-900" value={60}>60 Days</option>
                    <option className="bg-obsidian-900" value={90}>90 Days</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                    Session Duration
                  </label>
                  <select
                    value={dailyMinutes}
                    onChange={(e) => setDailyMinutes(Number(e.target.value))}
                    className="w-full px-2.5 sm:px-3 py-2 rounded-xl glass-input text-white"
                  >
                    <option className="bg-obsidian-900" value={15}>15 Min</option>
                    <option className="bg-obsidian-900" value={20}>20 Min</option>
                    <option className="bg-obsidian-900" value={30}>30 Min</option>
                    <option className="bg-obsidian-900" value={45}>45 Min</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                    Days / Week
                  </label>
                  <select
                    value={daysPerWeek}
                    onChange={(e) => setDaysPerWeek(Number(e.target.value))}
                    className="w-full px-2.5 sm:px-3 py-2 rounded-xl glass-input text-white"
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                      <option className="bg-obsidian-900" key={d} value={d}>{d} Days / wk</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Generated Blueprint Preview — Tap any day to start immediately */}
              <div className="p-4 rounded-2xl bg-black/55 border border-amber-500/25 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-amber-400 font-bold">
                      Weekly Schedule Preview (Tap Any Day To Train)
                    </span>
                    <h4 className="text-sm font-black text-white">{previewPlan.title}</h4>
                  </div>
                  <div className="text-[11px] font-mono text-emerald-300">
                    Protein: {previewPlan.dailyProteinTargetGrams}g · Sugar &lt;{previewPlan.dailySugarLimitGrams}g
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {previewPlan.splitSchedule.map((row) => {
                    const isToday = todayDayObj?.day === row.day;
                    return (
                      <button
                        key={row.day}
                        type="button"
                        onClick={() => launchCustomSession(previewPlan, row)}
                        className={`px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left transition active:scale-[0.98] border ${
                          isToday
                            ? 'bg-amber-500/15 border-amber-400/50 hover:bg-amber-500/25'
                            : 'bg-white/[0.04] border-transparent hover:border-amber-500/30 hover:bg-white/[0.07]'
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="font-bold text-amber-300 shrink-0">{row.day}</span>
                          {isToday && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black text-[9px] font-black uppercase">
                              Today
                            </span>
                          )}
                          <span className="text-slate-200 truncate">{row.focus}</span>
                        </div>
                        <Play className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {savedCustomPlans.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                    Your Saved Custom Plans ({savedCustomPlans.length})
                  </span>
                  {savedCustomPlans.map((cp) => {
                    const isActive = user?.activePlan?.id === cp.id;
                    return (
                      <div
                        key={cp.id}
                        className={`p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                          isActive
                            ? 'bg-amber-500/10 border-amber-400/45'
                            : 'bg-black/45 border-white/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-white truncate">{cp.title}</span>
                            {isActive && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/35 text-emerald-300 text-[9px] font-black uppercase">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">{cp.focus}</div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              saveCustomUserPlan(cp, true);
                              launchCustomSession(cp, getTodaysCustomPlanDay(cp));
                            }}
                            className="px-2.5 py-1.5 rounded-lg gold-btn text-[11px] font-black flex items-center gap-1"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Start</span>
                          </button>
                          {!isActive && (
                            <button
                              type="button"
                              onClick={() => {
                                saveCustomUserPlan(cp, true);
                                setSavedNotice(`Activated "${cp.title}"!`);
                                setTimeout(() => setSavedNotice(''), 2500);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 font-bold"
                            >
                              Activate
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleLoadPlanIntoEditor(cp)}
                            className="p-1.5 rounded-lg bg-white/5 text-slate-300 hover:text-white"
                            title="Edit plan"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              deleteCustomUserPlan(cp.id);
                              if (editingPlanId === cp.id) resetDraft();
                              setSavedNotice(`Removed "${cp.title}"`);
                              setTimeout(() => setSavedNotice(''), 2200);
                            }}
                            className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15"
                            title="Delete plan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                    Training Goal
                  </label>
                  <select
                    value={aiGoal}
                    onChange={(e) => setAiGoal(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl glass-input text-white"
                  >
                    <option className="bg-obsidian-900" value="fat_loss">Calorie Burn &amp; Fat Loss</option>
                    <option className="bg-obsidian-900" value="muscle_gain">Hypertrophy Tension</option>
                    <option className="bg-obsidian-900" value="stamina">Metabolic Conditioning</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                    Target Area
                  </label>
                  <select
                    value={aiBodyPart}
                    onChange={(e) => setAiBodyPart(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl glass-input text-white"
                  >
                    <option className="bg-obsidian-900" value="hiit_cardio">HIIT Cardio</option>
                    <option className="bg-obsidian-900" value="abs">Abs &amp; Core</option>
                    <option className="bg-obsidian-900" value="chest">Chest</option>
                    <option className="bg-obsidian-900" value="arms">Arms &amp; Shoulders</option>
                    <option className="bg-obsidian-900" value="back_shoulders">Back &amp; Posture</option>
                    <option className="bg-obsidian-900" value="legs_glutes">Legs &amp; Glutes</option>
                    <option className="bg-obsidian-900" value="yoga_mobility">Yoga &amp; Mobility</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                    Equipment
                  </label>
                  <select
                    value={aiEquipment}
                    onChange={(e) => setAiEquipment(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl glass-input text-white"
                  >
                    <option className="bg-obsidian-900" value="bodyweight">Zero Equipment / Bodyweight</option>
                    <option className="bg-obsidian-900" value="dumbbell">Dumbbells</option>
                    <option className="bg-obsidian-900" value="yogamat">Yoga Mat</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                    Difficulty Level
                  </label>
                  <select
                    value={aiLevel}
                    onChange={(e) => setAiLevel(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl glass-input text-white"
                  >
                    <option className="bg-obsidian-900" value="Beginner">Beginner (Low-Impact Friendly)</option>
                    <option className="bg-obsidian-900" value="Intermediate">Intermediate</option>
                    <option className="bg-obsidian-900" value="Advanced">
                      Advanced {!hasPaidPlan ? '(₹249/yr Plan)' : ''}
                    </option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                    Custom Prompt Focus (Optional)
                  </label>
                  <input
                    type="text"
                    value={aiFocus}
                    onChange={(e) => setAiFocus(e.target.value)}
                    placeholder="e.g., Knee-safe explosive finisher"
                    className="w-full px-3 py-2.5 rounded-xl glass-input text-white"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerateAi}
                className="gold-btn-outline w-full py-2.5 rounded-xl font-bold flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Synthesize AI Exercise</span>
              </button>

              {generatedEx && (
                <div className="p-4 rounded-2xl bg-black/55 border border-amber-500/30 space-y-3">
                  <div className="flex items-start gap-3">
                    <img
                      src={generatedEx.gifUrl}
                      alt={generatedEx.name}
                      className="w-20 h-20 rounded-xl object-contain dark-3d-animation bg-black shrink-0 border border-white/10"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                        AI Generated · MET {generatedEx.metScore}
                      </span>
                      <h4 className="text-sm font-black text-white">{generatedEx.name}</h4>
                      <p className="text-slate-300">{generatedEx.tagline}</p>
                      <p className="text-[11px] text-emerald-300 font-semibold">Voice Cue: {generatedEx.voiceCue}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleSaveAiExercise}
                      className="py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Save to Exercise Library</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLaunchAiExerciseNow(generatedEx)}
                      className="gold-btn py-2.5 rounded-xl font-black flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Start with Voice Coach</span>
                    </button>
                  </div>
                </div>
              )}

              {savedAiExercises.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                    Your Saved AI Exercises ({savedAiExercises.length})
                  </span>
                  {savedAiExercises.slice(0, 5).map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-black/45 border border-white/10 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{item.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {item.level} · MET {item.metScore}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLaunchAiExerciseNow(item)}
                        className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 font-bold shrink-0 flex items-center gap-1"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Start</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Bottom CTA Bar for Custom Plan Builder (Never Cut Off) */}
        {mode === 'custom_plan' && (
          <div className="shrink-0 p-4 bg-obsidian-900/95 backdrop-blur-md border-t border-amber-500/20 flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => handleSaveCustomPlan({ startNow: false })}
              className="flex-1 py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>{editingPlanId ? 'Save Changes & Activate' : 'Save & Activate Plan'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSaveCustomPlan({ startNow: true })}
              className="flex-1 gold-btn py-2.5 px-4 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 shadow-gold-glow-sm active:scale-95 transition"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Save &amp; Start {todayDayObj?.day || 'Today'}&apos;s Workout</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
export default AiAndCustomPlanModal;
