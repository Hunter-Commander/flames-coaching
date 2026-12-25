type Item = [slug: string, sets: number, reps: number, restSeconds: number];
export const templates: { id: string; name: string; blurb: string; items: Item[] }[] = [
  {
    id: "barbell", name: "Barbell basics", blurb: "Five big lifts. Needs a bar, a rack and a bench.",
    items: [["barbell-squat", 3, 5, 180], ["barbell-bench-press", 3, 5, 180], ["barbell-bent-over-row", 3, 8, 120],
      ["barbell-overhead-press", 3, 8, 120], ["barbell-romanian-deadlift", 3, 8, 120]],
  },
  {
    id: "dumbbell", name: "Dumbbell full body", blurb: "One pair of dumbbells and a bench.",
    items: [["dumbbell-goblet-squat", 3, 10, 90], ["dumbbell-bench-press", 3, 10, 90], ["dumbbell-single-arm-row", 3, 10, 60],
      ["dumbbell-seated-overhead-press", 3, 10, 90], ["dumbbell-curl", 2, 12, 60]],
  },
  {
    id: "bodyweight", name: "No equipment", blurb: "Floor space is all you need.",
    items: [["bodyweight-squat", 3, 15, 60], ["push-up", 3, 10, 60], ["glute-bridge", 3, 15, 60],
      ["supermans", 3, 12, 45], ["dead-bug", 3, 10, 45]],
  },
];
