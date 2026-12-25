// Fictional teams and players used by the ball simulator.
// Names are generated deterministically so every team has 11 unique players.

const FIRST_NAMES = [
  "Arjun", "Kabir", "Rohan", "Vihaan", "Ishaan", "Dev", "Nikhil", "Aarav",
  "Samar", "Yash", "Tarun", "Varun", "Kunal", "Harsh", "Neel", "Rahul",
  "Omar", "Zayan", "Leo", "Mateo", "Jack", "Liam", "Noah",
];

const LAST_NAMES = [
  "Reddy", "Sharma", "Nair", "Menon", "Patel", "Khan", "Iyer", "Rao",
  "Bose", "Gill", "Kapoor", "Joshi", "Verma", "Das", "Singh", "Malik",
  "Chopra", "Pillai", "Naidu", "Thakur", "Sen", "Bhat", "Roy",
];

export const TEAM_NAMES = [
  "Deccan Dragons",
  "Coastal Kings",
  "Monsoon Mavericks",
  "Thunder Titans",
  "Desert Falcons",
  "Himalayan Hawks",
];

const buildRoster = (teamIndex) =>
  Array.from({ length: 11 }, (_, j) => {
    const first = FIRST_NAMES[(j * 2 + teamIndex) % FIRST_NAMES.length];
    const last = LAST_NAMES[(j * 3 + teamIndex * 5) % LAST_NAMES.length];
    return `${first} ${last}`;
  });

const ROSTERS = new Map(
  TEAM_NAMES.map((name, index) => [name, buildRoster(index)])
);

// Roster for any team name. Unknown teams (for example the seeded
// "real" matches) get a generic roster so manual simulation still works.
export const rosterFor = (teamName) => {
  const known = ROSTERS.get(teamName);
  if (known) return known;

  const label = String(teamName).slice(0, 80);
  return Array.from({ length: 11 }, (_, j) => `${label} Player ${j + 1}`);
};

// Batting order is the roster order. The last five players bowl.
export const battingOrderFor = (teamName) => rosterFor(teamName);

export const bowlersFor = (teamName) => rosterFor(teamName).slice(6, 11);

// Pair of different team names for a new simulated match.
export const pickTeams = (counter) => {
  const a = counter % TEAM_NAMES.length;
  const b = (a + 1 + (Math.floor(counter / TEAM_NAMES.length) % (TEAM_NAMES.length - 1))) % TEAM_NAMES.length;
  return [TEAM_NAMES[a], TEAM_NAMES[b]];
};
