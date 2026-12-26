export interface FirstAidTopic {
  id: string;
  title: string;
  icon: string;
  steps: string[];
}

/** Static, offline-cached reference content - no network call, ever. Not a
 *  substitute for professional care; written to be read fast under stress. */
export const FIRST_AID_TOPICS: FirstAidTopic[] = [
  {
    id: "bleeding",
    title: "Severe Bleeding",
    icon: "🩸",
    steps: [
      "Call for help immediately.",
      "Apply firm, direct pressure to the wound with a clean cloth.",
      "Do not remove the cloth if it soaks through - add more on top.",
      "Keep pressure on until help arrives.",
      "If a limb, raise it above heart level if possible.",
    ],
  },
  {
    id: "cpr",
    title: "CPR (Adult, No Breathing)",
    icon: "💓",
    steps: [
      "Call for help immediately.",
      "Lay the person on their back on a firm surface.",
      "Push hard and fast in the center of the chest, 2x per second.",
      "Push down at least 5cm (2 inches) each time.",
      "Continue until help arrives or the person responds.",
    ],
  },
  {
    id: "choking",
    title: "Choking (Adult)",
    icon: "🫁",
    steps: [
      "Ask \"Are you choking?\" - if they can't speak or cough, act.",
      "Stand behind them, lean them forward.",
      "Give 5 sharp back blows between the shoulder blades.",
      "If that fails, give 5 abdominal thrusts (Heimlich maneuver).",
      "Alternate back blows and thrusts until the object clears.",
    ],
  },
  {
    id: "shock",
    title: "Shock",
    icon: "⚠️",
    steps: [
      "Lay the person down and raise their legs slightly, if no spinal injury.",
      "Keep them warm with a blanket or clothing.",
      "Do not give food or water.",
      "Loosen tight clothing.",
      "Call for help and monitor breathing until it arrives.",
    ],
  },
  {
    id: "burns",
    title: "Burns",
    icon: "🔥",
    steps: [
      "Cool the burn under cool (not ice-cold) running water for 20 minutes.",
      "Remove jewelry/tight items near the burn before swelling starts.",
      "Do not apply ice, butter, or ointments.",
      "Cover loosely with a clean, non-fluffy cloth.",
      "Seek medical help for burns larger than a hand or on the face/joints.",
    ],
  },
  {
    id: "fracture",
    title: "Suspected Fracture",
    icon: "🦴",
    steps: [
      "Keep the person still - do not try to realign the limb.",
      "Support the area above and below the injury to prevent movement.",
      "Apply a cold pack wrapped in cloth to reduce swelling.",
      "Do not let them eat or drink in case surgery is needed.",
      "Get medical help as soon as possible.",
    ],
  },
];
