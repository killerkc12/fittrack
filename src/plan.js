// Kiran's 7-day body-part split. Seeded into WorkoutDay / PlannedExercise.
// howTo and formCheck are arrays of lines; the seed joins them with "\n".

export const plan = [
  {
    order: 1,
    name: 'Chest & Triceps',
    kind: 'WORKOUT',
    exercises: [
      {
        name: 'Warm-up: Indian club swings', sets: '1', reps: '2–3 min', rest: null, isWarmup: true,
        notes: 'Light jodi. Front swings and arm circles to loosen the shoulders.',
        howTo: [
          'Hold a light club in each hand, knob at the bottom, feet shoulder-width apart.',
          'Start with the clubs upright in front of your shoulders.',
          'Let one club drop behind your shoulder, circle it around your head and bring it back to the front.',
          'Alternate arms slowly, 10 per side.',
          'Finish with 10 front pendulum swings.',
        ],
        formCheck: [
          'Movement is smooth, not jerky',
          'Elbows stay close to your head',
          'A light stretch is fine; no pain in the shoulder',
          'Grip is relaxed but secure',
        ],
      },
      {
        name: 'Flat barbell bench press', sets: '4', reps: '6–10', rest: '2 min',
        notes: 'Main lift. Add weight when you hit 10 reps on all sets.',
        howTo: [
          'Lie on the bench with your eyes under the bar and feet flat on the floor.',
          'Grip slightly wider than shoulder-width. Squeeze your shoulder blades together and down.',
          'Unrack and hold the bar over your shoulders with straight arms.',
          'Lower slowly to mid-chest (nipple line), elbows about 45–60° from your body.',
          'Press up and slightly back to the start. Breathe in on the way down, out on the way up.',
        ],
        formCheck: [
          'Bar touches your chest lightly, no bouncing',
          'Butt and shoulders stay on the bench',
          'Wrists straight, stacked over elbows',
          'Elbows not flared out to 90°',
          'Use a spotter or safety arms on heavy sets',
        ],
      },
      {
        name: 'Incline dumbbell press', sets: '3', reps: '8–12', rest: '2 min',
        notes: 'Upper chest. Bench at 30–45°.',
        howTo: [
          'Set the bench to 30–45°.',
          'Sit with dumbbells on your thighs and kick them up as you lie back.',
          'Hold them over your upper chest, palms forward, shoulder blades pinched.',
          'Lower until the dumbbells are beside your upper chest and you feel a stretch.',
          'Press up, bringing them slightly together at the top.',
        ],
        formCheck: [
          'You feel it in the upper chest, not mainly the front shoulders',
          'Dumbbells move under control both ways',
          'Back stays on the bench',
          "Dumbbells don't clang together at the top",
        ],
      },
      {
        name: 'Cable fly or pec deck', sets: '3', reps: '12–15', rest: '60 sec',
        notes: 'Slow stretch, squeeze at the middle.',
        howTo: [
          'Cable: set pulleys at shoulder height, take a handle in each hand and step forward into a split stance.',
          'Keep a slight bend in your elbows with arms open wide.',
          'Bring your hands together in front of your chest in a hugging arc.',
          'Squeeze 1 sec, then open slowly until you feel a chest stretch.',
          'Pec deck: same arc, seated with your back flat on the pad.',
        ],
        formCheck: [
          "Elbow bend stays the same throughout (it's not a press)",
          'Stretch across the chest when arms are open',
          'Shoulders down, not shrugged',
          'Weight light enough to control',
        ],
      },
      {
        name: 'Close-grip bench press', sets: '3', reps: '8–10', rest: '90 sec',
        notes: 'Hands shoulder-width, elbows tucked. Alternative: bench dips with feet on the floor.',
        howTo: [
          'Lie on the bench as for a bench press.',
          'Grip the bar shoulder-width apart.',
          'Lower the bar to your lower chest with elbows tucked close to your body.',
          'Press up by straightening your arms, focusing on the triceps.',
        ],
        formCheck: [
          'Elbows stay close to your sides, not flared',
          'Wrists straight, not bent back',
          'Triceps work harder than the chest',
          'Grip not too narrow (that strains the wrists)',
        ],
      },
      {
        name: 'Triceps rope pushdown', sets: '3', reps: '10–15', rest: '60 sec',
        notes: 'Keep elbows pinned to your sides.',
        howTo: [
          'Attach a rope to the high pulley, stand close with a slight forward lean.',
          'Hold the rope with palms facing each other, elbows at your sides bent to 90°.',
          'Push down until your arms are straight, spreading the rope ends apart at the bottom.',
          'Return slowly to 90°.',
        ],
        formCheck: [
          'Only your forearms move; elbows stay glued to your sides',
          'No swinging your body',
          'Full lockout at the bottom',
          'Shoulders stay down',
        ],
      },
      {
        name: 'Overhead triceps extension', sets: '3', reps: '10–12', rest: '60 sec',
        notes: 'Cable or dumbbell. Full stretch behind the head.',
        howTo: [
          'Dumbbell: sit on a bench with back support, holding one dumbbell overhead with both hands.',
          'Keep elbows pointing forward, close to your head.',
          'Lower the dumbbell behind your head until you feel a triceps stretch.',
          'Straighten your arms back up.',
          'Cable: face away from a low pulley with the rope over your head and do the same movement.',
        ],
        formCheck: [
          "Elbows don't flare out wide",
          'Upper arms stay still',
          'Core braced, lower back not arching',
          'Deep stretch at the bottom',
        ],
      },
    ],
  },
  {
    order: 2,
    name: 'Back & Biceps',
    kind: 'WORKOUT',
    exercises: [
      {
        name: 'Warm-up: Indian club swings', sets: '1', reps: '2–3 min', rest: null, isWarmup: true,
        notes: 'Loosen shoulders and upper back.',
        howTo: [
          'Hold a light club in each hand, knob at the bottom.',
          'Start with the clubs upright in front of your shoulders.',
          'Circle one club behind your shoulder and around your head, then back to the front.',
          'Alternate arms, 10 per side, then 10 front pendulum swings.',
        ],
        formCheck: [
          'Smooth, controlled circles',
          'Elbows close to your head',
          'Shoulders and upper back feel loose afterwards',
        ],
      },
      {
        name: 'Pull-ups (or assisted)', sets: '3', reps: '6–10', rest: '2 min',
        notes: 'Use the assisted machine or a band if needed.',
        howTo: [
          'Grip the bar slightly wider than shoulder-width, palms facing away.',
          'Hang with straight arms and pull your shoulders down away from your ears.',
          'Pull up by driving your elbows down to your sides until your chin is over the bar.',
          'Lower slowly to a full hang.',
          'Assisted: kneel on the machine pad, or loop a band under your feet.',
        ],
        formCheck: [
          'Full range: straight arms at the bottom, chin over the bar at the top',
          'No kicking or swinging',
          'Chest moves toward the bar',
          'You feel the lats (sides of your back)',
        ],
      },
      {
        name: 'T-bar row', sets: '4', reps: '8–10', rest: '2 min',
        notes: 'Flat back, chest up. Pull to lower chest.',
        howTo: [
          'Load the plates and stand on the foot plates, knees slightly bent.',
          'Hinge at the hips until your torso is about 45°, back flat, chest up.',
          'Grab the handles (neutral grip, or wide for upper back).',
          'Pull toward your lower chest, leading with your elbows, and squeeze your shoulder blades.',
          'Lower slowly until your arms are straight.',
        ],
        formCheck: [
          'Back flat, never rounded',
          'Torso angle stays the same; no jerking up',
          'Squeeze felt between the shoulder blades',
          'Neck neutral, looking at the floor ahead',
        ],
      },
      {
        name: 'Lat pulldown', sets: '3', reps: '10–12', rest: '90 sec',
        notes: 'Pull to upper chest, elbows down and back.',
        howTo: [
          'Sit with your thighs under the pad and grab the bar slightly wider than shoulder-width.',
          'Lean back slightly (10–15°), chest up.',
          'Pull the bar to your upper chest, driving your elbows down and back.',
          'Return slowly until your arms are fully straight.',
        ],
        formCheck: [
          'Bar comes to the front (upper chest), never behind the neck',
          'No big rocking back',
          'Shoulders pulled down at the start of each rep',
          'You feel the lats more than the biceps',
        ],
      },
      {
        name: 'Seated cable row', sets: '3', reps: '10–12', rest: '90 sec',
        notes: 'Squeeze shoulder blades together.',
        howTo: [
          'Sit with feet on the platform and knees slightly bent.',
          'Grab the handle and sit tall with straight arms.',
          'Pull the handle to your belly button, elbows close, and squeeze your shoulder blades.',
          'Extend your arms slowly, letting your shoulders reach forward a little without rounding your lower back.',
        ],
        formCheck: [
          'Torso stays mostly upright; no rocking back and forth',
          'Chest up at the end of the pull',
          "Shoulders don't shrug toward your ears",
          'Controlled return',
        ],
      },
      {
        name: 'Barbell curl', sets: '3', reps: '8–12', rest: '60 sec',
        notes: 'No swinging. Control the way down.',
        howTo: [
          'Stand with feet hip-width apart, holding the bar shoulder-width with palms up.',
          'Keep your elbows at your sides.',
          'Curl the bar toward your shoulders by bending only at the elbows.',
          'Squeeze your biceps at the top, then lower slowly to straight arms.',
        ],
        formCheck: [
          'No swinging hips or leaning back',
          'Elbows stay at your sides, not drifting forward',
          'Arms fully straight at the bottom',
          'Wrists neutral',
        ],
      },
      {
        name: 'Hammer curl', sets: '3', reps: '10–12', rest: '60 sec',
        notes: 'Works forearms too.',
        howTo: [
          'Stand holding dumbbells at your sides, palms facing your body.',
          'Keeping palms facing in, curl the dumbbells toward your shoulders.',
          'Lower slowly. Alternate arms or do both together.',
        ],
        formCheck: [
          'Thumbs point up the whole time',
          'Elbows fixed at your sides',
          'No swinging',
          'You feel the forearms and outer biceps',
        ],
      },
    ],
  },
  {
    order: 3,
    name: 'Legs',
    kind: 'WORKOUT',
    exercises: [
      {
        name: 'Warm-up: cycle + bodyweight squats', sets: '1', reps: '5 min', rest: null, isWarmup: true,
        notes: 'Then 2 light sets of squats before working sets.',
        howTo: [
          'Cycle easy for 5 min.',
          'Do 15 bodyweight squats, 10 glute bridges and 10 leg swings per side.',
          'Then 2 light squat sets: empty bar, then about half your working weight.',
        ],
        formCheck: ['Body feels warm, light sweat', 'Hips and knees move freely'],
      },
      {
        name: 'Barbell back squat', sets: '4', reps: '6–10', rest: '2–3 min',
        notes: 'Main leg lift. Go to at least parallel if mobility allows.',
        howTo: [
          'Set the bar on your upper back (traps), not your neck. Grip just outside your shoulders.',
          'Feet shoulder-width, toes turned slightly out.',
          'Take a breath, brace your core and sit your hips back and down.',
          'Go down until your thighs are at least parallel, knees tracking over your toes.',
          'Push through your whole foot to stand back up.',
        ],
        formCheck: [
          'Heels stay down',
          "Knees don't cave inward",
          'Chest up, back neutral',
          "Use the rack's safety bars or pins",
        ],
      },
      {
        name: 'Romanian deadlift', sets: '3', reps: '8–10', rest: '2 min',
        notes: 'Hamstrings and glutes. Hinge at hips, slight knee bend.',
        howTo: [
          'Hold a barbell or dumbbells at your thighs, feet hip-width apart.',
          'Keep a soft bend in your knees.',
          'Push your hips back and slide the weight down your legs with a flat back.',
          'Lower to mid-shin, or until your hamstrings are fully stretched.',
          'Drive your hips forward to stand and squeeze your glutes.',
        ],
        formCheck: [
          'Weight stays close to your legs',
          'Back never rounds',
          'Strong stretch in the hamstrings',
          "Knees bend only slightly; it's a hip hinge, not a squat",
        ],
      },
      {
        name: 'Leg press', sets: '3', reps: '10–12', rest: '90 sec',
        notes: "Don't lock knees at the top.",
        howTo: [
          'Sit with your back flat on the pad, feet shoulder-width in the middle of the platform.',
          'Release the safety handles.',
          'Lower the platform until your knees are at about 90°.',
          'Press back up through your heels and mid-foot without locking your knees.',
          'Re-engage the safeties when done.',
        ],
        formCheck: [
          "Lower back and hips stay on the pad (don't curl up)",
          'Knees in line with your toes',
          'No locking knees at the top',
          'Controlled depth',
        ],
      },
      {
        name: 'Lying leg curl', sets: '3', reps: '10–12', rest: '60 sec',
        notes: 'Slow on the way down.',
        howTo: [
          'Lie face down with the pad just above your heels and knees just past the bench edge.',
          'Hold the handles and press your hips down.',
          'Curl your heels toward your glutes.',
          'Squeeze, then lower slowly over 2–3 sec.',
        ],
        formCheck: ["Hips don't lift off the pad", 'No jerking', 'Full range of motion'],
      },
      {
        name: 'Leg extension', sets: '3', reps: '12–15', rest: '60 sec',
        notes: 'Pause 1 sec at the top.',
        howTo: [
          "Sit with your back against the pad, knees lined up with the machine's pivot, pad on your lower shins.",
          'Hold the handles.',
          'Straighten your legs fully and pause 1 sec.',
          'Lower slowly.',
        ],
        formCheck: ['Butt stays on the seat', 'Toes point up', 'No kicking with momentum', 'No sharp knee pain'],
      },
      {
        name: 'Standing calf raise', sets: '4', reps: '12–15', rest: '60 sec',
        notes: 'Pause 1 sec at top and bottom.',
        howTo: [
          'Stand with the balls of your feet on a step or the machine, heels hanging off.',
          'Lower your heels below the step for a stretch.',
          'Rise as high as you can onto your toes.',
          'Pause 1 sec at the top and bottom.',
        ],
        formCheck: ['Full stretch and full rise on every rep', 'Knees straight but not locked', 'No bouncing'],
      },
    ],
  },
  {
    order: 4,
    name: 'Rest',
    kind: 'REST',
    exercises: [],
  },
  {
    order: 5,
    name: 'Shoulders & Core',
    kind: 'WORKOUT',
    exercises: [
      {
        name: 'Warm-up: Indian club or mudgar swings', sets: '1', reps: '2–3 min', rest: null, isWarmup: true,
        notes: 'Great for shoulder mobility before pressing.',
        howTo: [
          'Light jodi: 10 circles per side, as on Day 1.',
          'Or mudgar: hold the handle with both hands, swing it behind one shoulder, around behind your head and up over the other shoulder.',
          '5–10 per side, slowly.',
        ],
        formCheck: ['Start very light', 'Elbows close to your head', 'Core tight, no back arching', 'Clear space around you'],
      },
      {
        name: 'Overhead press', sets: '4', reps: '6–10', rest: '2 min',
        notes: "Barbell or dumbbell. Squeeze glutes so the lower back doesn't arch.",
        howTo: [
          'Stand with feet hip-width, bar at the front of your shoulders, grip just outside your shoulders.',
          'Squeeze your glutes and brace your core.',
          'Press the bar straight up, tilting your head back slightly so it passes your face, then bring your head forward under the bar.',
          'Lock out overhead, then lower to your shoulders.',
          'Dumbbells: sit with back support and press from shoulder height.',
        ],
        formCheck: [
          'Lower back not arching',
          'Bar finishes over mid-foot, arms beside your ears',
          'Wrists stacked over elbows',
          'No help from your legs',
        ],
      },
      {
        name: 'Dumbbell lateral raise', sets: '3', reps: '12–15', rest: '60 sec',
        notes: 'Light weight, controlled. Side delts.',
        howTo: [
          'Stand holding light dumbbells at your sides with a slight bend in your elbows.',
          'Raise your arms out to the sides up to shoulder height.',
          'Lead with your elbows; keep your hands level with or just below them.',
          'Lower slowly over 2–3 sec.',
        ],
        formCheck: ['Stop at shoulder height', 'No shrugging or swinging', 'You feel the side of the shoulder', 'Light weight'],
      },
      {
        name: 'Face pull', sets: '3', reps: '15', rest: '60 sec',
        notes: 'Rear delts and posture. Pull rope to forehead.',
        howTo: [
          'Set a rope on the cable at upper chest or face height.',
          'Grab it with thumbs pointing back and step back.',
          'Pull the rope toward your forehead, splitting the ends apart, elbows high and out.',
          'Squeeze your rear shoulders, then return slowly.',
        ],
        formCheck: [
          'Elbows at or above shoulder height',
          'Hands finish beside your ears',
          'Squeeze between the shoulder blades',
          'No leaning back',
        ],
      },
      {
        name: 'Reverse pec deck', sets: '3', reps: '12–15', rest: '60 sec',
        notes: 'Rear delt fly. Arms slightly bent, squeeze at the back.',
        howTo: [
          'Sit facing the machine with your chest against the pad.',
          'Grab the handles with arms straight out in front.',
          'Open your arms out wide in an arc until they\'re in line with your body.',
          'Return slowly.',
        ],
        formCheck: ['Arms nearly straight, slight bend', 'Shoulders down', 'You feel the back of the shoulders', 'Chest stays on the pad'],
      },
      {
        name: 'Dumbbell shrug', sets: '3', reps: '10–15', rest: '60 sec',
        notes: 'Hold 1 sec at the top.',
        howTo: [
          'Stand holding heavy dumbbells at your sides.',
          'Lift your shoulders straight up toward your ears.',
          'Hold 1 sec at the top.',
          'Lower slowly.',
        ],
        formCheck: ['Straight up and down, no rolling', 'Arms stay straight', 'Neck relaxed'],
      },
      {
        name: 'Hanging knee raise', sets: '3', reps: '10–15', rest: '45 sec',
        notes: 'No swinging.',
        howTo: [
          "Hang from a pull-up bar (or use a captain's chair).",
          'Brace your core and bring your knees up toward your chest, curling your pelvis up.',
          'Lower slowly.',
        ],
        formCheck: ['No swinging', 'Hips curl up, not just the legs', 'Controlled on the way down'],
      },
      {
        name: 'Cable crunch', sets: '3', reps: '12–15', rest: '45 sec',
        notes: "Curl the spine down, don't just bend at hips.",
        howTo: [
          'Set a rope on the high pulley and kneel facing the machine, holding the rope beside your head.',
          'Keep your hips still.',
          'Crunch down, bringing your elbows toward your thighs by rounding your spine.',
          'Return slowly.',
        ],
        formCheck: ["Hips don't move back and forth", 'Abs do the work, not your arms', 'Breathe out as you crunch'],
      },
      {
        name: 'Plank', sets: '3', reps: '30–45 sec', rest: '45 sec',
        notes: null,
        howTo: [
          'Forearms on the floor, elbows under your shoulders.',
          'Legs straight, up on your toes.',
          'Keep your body straight from head to heels; squeeze glutes and abs.',
          'Hold for the time.',
        ],
        formCheck: ['Hips not sagging or piking up', 'Neck neutral', 'Breathing steady'],
      },
    ],
  },
  {
    order: 6,
    name: 'Cardio',
    kind: 'CARDIO',
    exercises: [
      {
        name: 'Cycling or incline treadmill walk', sets: '1', reps: '20–30 min', rest: null,
        notes: 'Moderate pace, able to talk. Optional: rest instead.',
        howTo: [
          'Cycle, or walk on a treadmill at 8–12% incline, for 20–30 min.',
          'Keep a moderate effort the whole time.',
        ],
        formCheck: [
          'You can talk in short sentences',
          'Light sweat, heart rate up but not gasping',
          "Don't hold the treadmill handrails",
        ],
      },
    ],
  },
  {
    order: 7,
    name: 'Rest',
    kind: 'REST',
    exercises: [],
  },
];
