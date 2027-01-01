// Lifts people ask for by name that the open collections lack, each with its own steps.
// [name, main muscles, also works, equipment, steps, other names, level]
const BI = ["Biceps"], FO = ["Forearms"], TR = ["Triceps"], SH = ["Shoulders"], BA = ["Back"], CH = ["Chest"], TZ = ["Trapezius"], GL = ["Glutes"], CO = ["Core"], QU = ["Quadriceps"];
const D = "Dumbbell", B = "Barbell", C = "Cable Machine", M = "Machine", BE = "Bench", W = "Bodyweight", P = "Pull-up Bar", R = "Rings", S = "Sandbag";

const bench = (deg) => `Set the backrest to ${deg} degrees from the floor. If your bench has no numbers, use a phone level.`;
const spider = (deg, hold) => [bench(deg), "Lie face down with your chest on the backrest and your arms hanging straight down.", hold, "Keep your upper arms still and curl the weight up to shoulder height.", "Squeeze for a second, then lower until your arms are straight."];
const up = "Hold your palms facing forward and up.", flatTop = "Hold the angled parts of the bar with your palms up.", hammer = "Hold the dumbbells with your palms facing each other.";
const incline = (deg, hold) => [bench(deg), "Sit back with your head and shoulders on the pad and let your arms hang behind your body.", hold, "Curl up without letting your elbows drift forward.", "Lower slowly until your arms are straight."];
const press = (deg, start) => [bench(deg), "Pull your shoulder blades back and down and keep your feet planted.", start, "Lower with control to your upper chest.", "Press back up until your arms are straight."];
const fly = (deg) => [bench(deg), "Hold the dumbbells above your chest with palms facing and a small bend in your elbows.", "Open your arms until you feel a stretch across your chest.", "Bring the dumbbells back together in the same wide arc."];
const row = (deg, hold) => [bench(deg), "Lie face down with your chest on the pad and your feet on the floor.", hold, "Pull your elbows back and squeeze your shoulder blades.", "Lower until your arms are straight."];
const angled = [
  ...[30, 35, 45, 60].flatMap((a) => [
    [`${a} Degree Incline Dumbbell Spider Curl`, BI, FO, [D, BE], spider(a, up), [`${a} Degree Spider Curl`, `${a} Degree Incline Spider Curl`]],
    [`${a} Degree Incline EZ-Bar Spider Curl`, BI, FO, [B, BE], spider(a, flatTop)],
    [`${a} Degree Incline Hammer Spider Curl`, BI, FO, [D, BE], spider(a, hammer)],
    [`${a} Degree Incline Dumbbell Curl`, BI, FO, [D, BE], incline(a, up)],
    [`${a} Degree Incline Dumbbell Hammer Curl`, BI, FO, [D, BE], incline(a, hammer)],
  ]),
  ...[15, 30, 45].flatMap((a) => [
    [`${a} Degree Incline Dumbbell Bench Press`, CH, ["Shoulders", "Triceps"], [D, BE], press(a, "Start with the dumbbells above your upper chest."), [`${a} Degree Incline Dumbbell Press`]],
    [`${a} Degree Incline Barbell Bench Press`, CH, ["Shoulders", "Triceps"], [B, BE], press(a, "Unrack the bar and hold it above your upper chest."), [`${a} Degree Incline Press`]],
    [`${a} Degree Incline Smith Machine Bench Press`, CH, ["Shoulders", "Triceps"], [M, BE], press(a, "Place the bench so the bar comes down to your upper chest, then unhook it."), [`${a} Degree Smith Incline Press`]],
    [`${a} Degree Incline Dumbbell Fly`, CH, SH, [D, BE], fly(a)],
  ]),
  ...[30, 45].flatMap((a) => [
    [`${a} Degree Chest-Supported Dumbbell Row`, BA, ["Trapezius", "Biceps"], [D, BE], row(a, "Hold the dumbbells with your palms facing each other."), [`${a} Degree Incline Dumbbell Row`]],
    [`${a} Degree Underhand Chest-Supported Dumbbell Row`, BA, ["Biceps", "Trapezius"], [D, BE], row(a, "Hold the dumbbells with your palms facing forward.")],
  ]),
];

const sledge = "advanced";
export const trending = [
  ...angled,
  // Arms
  ["Katana Triceps Extension", TR, [], [C], ["Set the pulley at about hip height and turn side-on, with the cable behind you.", "Reach across and hold the cable beside your opposite shoulder, elbow pointing up and out.", "Straighten your arm up and across, like drawing a sword.", "Return slowly until your elbow is fully bent."], ["Katana Extension", "Cable Katana Extension", "Single-Arm Katana Extension"], "intermediate"],
  ["Crossed-Cable Triceps Extension", TR, [], [C], ["Set two pulleys above head height and take each cable in the opposite hand.", "Step back to the middle with your elbows at your sides.", "Straighten both arms down and slightly out.", "Return until your elbows are well bent."], ["Cross Cable Tricep Extension", "Cable Crossover Triceps Extension", "Dual-Cable Triceps Pushdown"]],
  ["Arm Blaster Barbell Curl", BI, FO, [B], ["Wear the arm blaster with its strap behind your neck and rest your elbows in it.", "Curl the bar up without moving your elbows.", "Lower until your arms are straight."], ["Arm Blaster Curl"]],
  ["Face-Away Dual-Cable Curl", BI, FO, [C], ["Set both pulleys low, hold one handle in each hand and step forward, facing away.", "Let your arms sit behind your body.", "Curl both handles up without letting your elbows move forward.", "Lower until you feel a stretch."], ["Face Away Cable Curl", "Behind the Body Cable Curl"]],
  // Shoulders
  ["Super ROM Dumbbell Lateral Raise", SH, TZ, [D], ["Start with light dumbbells at your sides.", "Raise your arms out to the sides and keep going until they are overhead.", "Lower all the way down with control."], ["Super ROM Lateral Raise", "Full Range Lateral Raise", "Overhead Lateral Raise"]],
  ["Cuffed Cable Lateral Raise", SH, TZ, [C], ["Put a cuff on your wrist and set the pulley at about hand height.", "Stand side-on with the cable in front of you.", "Raise your arm out to the side to shoulder height.", "Lower slowly."], ["Cuffed Lateral Raise", "Cuff Lateral Raise"]],
  ["Egyptian Cable Lateral Raise", SH, TZ, [C], ["Set the pulley low and hold the machine with your free hand.", "Lean away with your arm straight and the cable passing behind or in front of you.", "Raise your arm out to the side to shoulder height.", "Lower slowly without standing up."], ["Egyptian Lateral Raise"]],
  ["Dumbbell Incline Side-Lying Lateral Raise", SH, [], [D, BE], ["Lie on your side on a bench set to about 30 to 45 degrees.", "Let the dumbbell hang across your body.", "Raise it until your arm is a little above level.", "Lower slowly."], ["Incline Lateral Raise"]],
  // Back
  ["Lat Prayer", BA, [], [C], ["Set the pulley high and hold a rope or bar with your arms nearly straight.", "Step back and hinge forward so your arms reach overhead.", "Sweep your hands down to your thighs as you straighten up.", "Return to the deep stretch."], ["Cable Lat Prayer", "Lat Prayers"]],
  ["Kelso Shrug", TZ, BA, [D, BE], ["Lie face down with your chest on an incline bench and your arms hanging.", "Keep your elbows straight and squeeze your shoulder blades together.", "Hold for a second, then let them spread apart."], ["Kelso Shrugs", "Chest-Supported Kelso Shrug"]],
  ["Barbell Kelso Shrug", TZ, BA, [B, BE], ["Lie face down on a high or inclined bench and hold the bar with straight arms.", "Squeeze your shoulder blades together without bending your elbows.", "Hold for a second, then let them spread apart."]],
  ["Machine Kelso Shrug", TZ, BA, [M], ["Sit at a chest-supported row machine and hold the handles with straight arms.", "Pull your shoulder blades back without bending your elbows.", "Hold for a second, then reach forward again."]],
  ["High-to-Low Cable Row", BA, ["Biceps"], [C], ["Set the pulley above head height and sit or kneel facing it.", "Pull your elbows down and back toward your hips.", "Return slowly until your arms are straight and your lats stretch."], ["High to Low Row", "Lat-Focused Cable Row", "Lat Focused Row"]],
  ["Single-Arm High-to-Low Cable Row", BA, ["Biceps"], [C], ["Set the pulley above head height and face it with one knee forward.", "Pull your elbow down toward your hip.", "Return until your arm is straight and your lat stretches."]],
  ["Upper Back Cable Row, Elbows Out", ["Back", "Trapezius"], ["Shoulders", "Biceps"], [C], ["Sit at the cable row and take a wide overhand grip.", "Keep your elbows out at about 60 to 75 degrees from your sides.", "Pull toward your lower chest and squeeze your shoulder blades.", "Reach forward and let your upper back open."], ["Upper Back Row", "Flared Elbow Cable Row"]],
  // Chest
  ["Converging Machine Chest Press", CH, ["Triceps", "Shoulders"], [M], ["Set the seat so the handles line up with the middle of your chest.", "Press forward and let the handles come together.", "Return slowly until you feel a stretch."], ["Converging Chest Press"]],
  // Glutes and legs
  ["KAS Glute Bridge", GL, ["Hamstrings"], [B, BE], ["Set up as for a hip thrust, with your upper back on a bench and the bar over your hips.", "Lift to full height and squeeze your glutes.", "Lower only a few inches, then push back up.", "Keep the movement short and slow for every rep."], ["Kas Bridge", "Barbell KAS Glute Bridge"]],
  ["Smith Machine KAS Glute Bridge", GL, ["Hamstrings"], [M, BE], ["Set up as for a hip thrust under the Smith machine bar.", "Lift to full height and squeeze your glutes.", "Lower only a few inches, then push back up."]],
  ["Cable Glute Medius Kickback", GL, [], [C], ["Put an ankle cuff on and set the pulley low.", "Lean forward a little and hold the machine.", "Kick back and out at about 30 to 45 degrees.", "Return slowly."], ["Glute Medius Kickback"]],
  ["Football Bar Bench Press", CH, ["Triceps", "Shoulders"], [B, BE], ["Lie on the bench and hold the football bar with your palms facing each other.", "Lower it with control to your lower chest.", "Press back up until your arms are straight."], ["Football Bar Press", "Multi-Grip Bar Bench Press"]],
  ["Side-Lying Dumbbell Hip Abduction", GL, [], [D], ["Lie on your side with your legs straight and a light dumbbell resting on your top thigh.", "Raise the top leg with your toes pointing forward.", "Lower slowly."], ["Dumbbell Hip Abduction"]],
  ["Cable Hip Flexion", CO, QU, [C], ["Put an ankle cuff on, set the pulley low and face away from it.", "Drive your knee up to hip height.", "Lower slowly without leaning back."], ["Cable Knee Drive", "Cable Hip Flexor Raise"]],
  // Hyrox and sandbag
  ["Sandbag Lunge", ["Quadriceps", "Glutes"], ["Hamstrings", "Core"], [S], ["Carry the sandbag across your upper back.", "Step forward until your back knee touches the floor lightly.", "Stand up and step into the next lunge."], ["Sandbag Walking Lunge", "Sandbag Lunges"]],
  ["Burpee Broad Jump", ["Quadriceps", "Chest"], ["Glutes", "Shoulders", "Core"], [W], ["Lower your chest to the floor.", "Step or jump your feet up to your hands.", "Jump forward with both feet and land softly."], ["Burpee Broad Jumps"]],
  ["Sandbag Carry", CO, ["Back", "Forearms", "Glutes"], [S], ["Pick up the sandbag with a flat back and hug it to your chest.", "Walk tall with short steps.", "Put it down by bending your knees and hips."], ["Bear Hug Carry"]],
  ["Sandbag Clean", ["Glutes", "Back"], ["Quadriceps", "Trapezius", "Biceps"], [S], ["Stand over the sandbag and grip its sides with a flat back.", "Stand up fast and pull it close to your body.", "Catch it against your chest with soft knees."], ["Sandbag Cleans"], "intermediate"],
  ["Sandbag Squat", ["Quadriceps", "Glutes"], CO, [S], ["Hug the sandbag to your chest.", "Sit down between your hips with your whole foot on the floor.", "Stand up without letting the bag pull you forward."], ["Sandbag Front Squat", "Bear Hug Squat"]],
  ["Sandbag Over the Shoulder", ["Glutes", "Back"], ["Trapezius", "Biceps", "Core"], [S], ["Lift the sandbag to your lap, then stand up with it against your chest.", "Drive your hips forward and roll it over one shoulder.", "Let it drop behind you and switch sides."], ["Sandbag to Shoulder"], "intermediate"],
  // Calisthenics
  ["Scapular Pull-Up", ["Back", "Trapezius"], FO, [P], ["Hang from the bar with straight arms.", "Pull your shoulder blades down without bending your elbows.", "Hold for a second, then return to a full hang."], ["Scap Pull Up", "Scapula Pull-Up"]],
  ["Ring Support Hold", ["Triceps", "Shoulders"], ["Chest", "Core"], [R], ["Press up to straight arms on the rings with your hands beside your hips.", "Turn your palms slightly forward and keep the rings close.", "Hold without shrugging."], ["Ring Hold"]],
  ["Skin the Cat", ["Back", "Shoulders"], ["Core", "Chest"], [R, P], ["Hang from rings or a bar and tuck your knees.", "Roll backward through your arms until your feet point to the floor.", "Stop at a stretch your shoulders can control, then roll back."], ["German Hang Roll"], sledge],
  ["Planche Lean", ["Shoulders", "Chest"], ["Triceps", "Core"], [W], ["Start in a push-up position with straight arms and your fingers turned out.", "Lean forward until your shoulders are well past your hands.", "Hold with your upper back rounded."], [], "intermediate"],
  ...[["Tuck", "Pull your knees to your chest"], ["Advanced Tuck", "Keep your knees bent but open your hips so your back is flat"], ["Straddle", "Straighten your legs and spread them wide"], ["Full", "Straighten your legs and keep them together"]].flatMap(([k, legs]) => [
    [`${k} Front Lever Hold`, BA, ["Core", "Shoulders"], [P], ["Hang with straight arms and pull your shoulders down.", "Lean back until your body is level with the floor.", `${legs}.`, "Hold without bending your elbows."], [`${k} Front Lever`, ...(k === "Full" ? ["Front Lever"] : [])], sledge],
    [`${k} Planche Hold`, ["Shoulders", "Chest"], ["Triceps", "Core"], [W], ["Put your hands on the floor or parallettes with straight arms.", "Lean forward until your feet leave the floor.", `${legs}.`, "Hold with your upper back rounded."], [`${k} Planche`, ...(k === "Full" ? ["Planche"] : [])], sledge],
  ]),
  ["Back Lever Hold", ["Shoulders", "Back"], ["Core", "Biceps", "Chest"], [R, P], ["Hang upside down with straight arms.", "Lower your body behind you until it is level with the floor, facing down.", "Hold with straight elbows, or tuck your knees to make it easier."], ["Back Lever"], sledge],
  ["Human Flag Hold", CO, ["Shoulders", "Back"], [W], ["Hold a vertical pole with your hands wide apart, lower palm pushing and upper hand pulling.", "Kick up with both arms straight.", "Lower your body until it is level with the floor and hold."], ["Human Flag"], sledge],
  ["Archer Ring Row", BA, ["Biceps", "Shoulders"], [R], ["Lean back under the rings with straight arms and a straight body.", "Pull toward one hand while the other arm stays straight.", "Lower and switch sides."], [], "intermediate"],
];

/** Other names for exercises that come from elsewhere. Keyed by the name in the library. */
export const alsoCalled = {
  "Incline Treadmill Walk": ["12-3-30", "12 3 30 Walk"], "Single-Arm Kneeling Lat Pulldown": ["Kneeling Single Arm Pulldown"], "Supinated Grip Lat Pulldown": ["Underhand Lat Pulldown", "Reverse Grip Lat Pulldown"],
  "Underhand Seated Cable Row": ["Supinated Cable Row"], "Underhand Barbell Row": ["Underhand Row"], "Cuff Cable Lateral Raise": ["Cuffed Lateral Raise"],
};
