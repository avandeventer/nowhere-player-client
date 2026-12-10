// Sample game data for Storybook stories. Shapes mirror what the backend returns
// (see nowhere_java/src/docs/.OUTCOMES.md); the text is made up for layout work.
import { ActiveGameStateSession } from 'src/assets/active-game-state-session';
import { ActivePlayerSession } from 'src/assets/active-player-session';
import { TextSubmission } from 'src/assets/collaborative-text-phase';
import { CollaborativeMode, CollaborativeTextPhaseInfo, PhaseType } from 'src/assets/collaborative-text-phase-info';
import { Ending } from 'src/assets/ending';
import { GameState } from 'src/assets/game-state';
import { Location } from 'src/assets/location';
import { Option } from 'src/assets/option';
import { OutcomeType } from 'src/assets/outcome-type';
import { Player } from 'src/assets/player';
import { RepercussionTypeOption } from 'src/assets/repercussion-type-option';
import { Story } from 'src/assets/story';
import { Trait } from 'src/assets/trait';

export const GAME_CODE = 'DEMO';

// ---------- Players ----------

// Fixtures passed as story args must be plain objects, not class instances. Storybook's channel
// serializer (telejson) tags class instances in place with a `_constructor-name_` field; because
// these fixtures are shared module-level objects, the tag leaks into the next story's inferred
// argTypes and the manager fails to parse them, leaving the Controls panel empty after switching
// stories. structuredClone keeps every value but drops prototypes all the way down (the model
// constructors create nested class instances, so a shallow spread is not enough).
const plain = <T>(value: T): T => structuredClone(value);

function makePlayer(authorId: string, userName: string, displayName: string, extra: Partial<Player> = {}): Player {
  return plain(Object.assign(new Player(), { authorId, userName, displayName }, extra));
}

function makeTrait(traitId: string, traitLabel: string, name: string, color: string): Trait {
  return plain(Object.assign(new Trait(), { traitId, traitLabel, traitType: { name, color } }));
}

export const player = makePlayer('p1', 'mira', 'Mira the Wanderer', {
  playerClass: {
    name: 'Scribe',
    description: 'Records histories and adds traits to other players',
    repercussionTypes: ['TRAIT'],
  },
  traits: [makeTrait('t1', 'Keeper of the Lantern', 'Trait', '#0288d1')],
});

export const otherPlayer = makePlayer('p2', 'osric', 'Osric, Herald of Ash', {
  traits: [
    makeTrait('t2', 'Return the crown to the hollow king', 'Destiny', '#6d4c41'),
    makeTrait('t3', 'Fearless', 'Trait', '#0288d1'),
  ],
});

// ---------- Repercussions ----------

export const repercussionTypes: RepercussionTypeOption[] = [
  {
    name: 'TRAIT',
    label: 'Trait',
    instruction: 'Name a trait the players at this encounter will carry',
    description: 'Gives a named trait to players at the story\'s encounter',
    color: '#0288d1',
  },
];

// ---------- Stories (looked up by OutcomeType.clarifier) ----------

export const prequelStory: Story = Object.assign(new Story(), {
  storyId: 'story-chapel',
  prompt: 'Water pours through the chapel roof, and something beneath the pews is singing.',
  encounterLabel: { encounterId: 'enc-chapel', encounterLabel: 'the Drowned Chapel', textSubmission: null as unknown as TextSubmission },
  selectedOptionId: 'opt-1',
  options: [
    Object.assign(new Option(), {
      optionId: 'opt-1',
      optionText: 'Sing back',
      successText: 'The voice falls silent, then answers with your name.',
    }),
  ],
  repercussions: [{ repercussionType: 'TRAIT', repercussionSubmission: 'Tide-touched', color: '#0288d1' }],
});

export const stories: Record<string, Story> = {
  [prequelStory.storyId]: prequelStory,
};

// ---------- Phase info ----------

function phaseInfo(overrides: Partial<CollaborativeTextPhaseInfo>): CollaborativeTextPhaseInfo {
  return {
    phaseId: GameState.WHAT_HAPPENS_HERE,
    phaseQuestion: 'What happens here?',
    phaseInstructions: 'Describe what the party finds at this encounter.',
    collaborativeMode: CollaborativeMode.SHARE_TEXT,
    collaborativeModeInstructions:
      'Write your idea, then build on what your friends wrote. <b>Don\'t overthink it!</b>',
    phaseType: PhaseType.SUBMISSION,
    collaborativePhaseTypeInstructions: {
      phaseModeInstructions: 'Write your idea, then add to others.',
      contributionPhaseInstructions: 'Time to build on your friends\' ideas! Pick one and add a line.',
      wordLimit: 30,
    },
    ...overrides,
  };
}

export const whatHappensHerePhase = phaseInfo({});

export const rapidFirePhase = phaseInfo({
  phaseId: GameState.WHAT_HAPPENS_HERE,
  phaseQuestion: 'What happens here?',
  phaseInstructions: 'Read the encounter title and add any description of it that you feel applies!',
  collaborativeMode: CollaborativeMode.RAPID_FIRE,
  collaborativeModeInstructions: 'Submit as many ideas as you can from your device!',
  collaborativePhaseTypeInstructions: {
    phaseModeInstructions: 'Rapid fire',
    contributionPhaseInstructions: '',
    wordLimit: 6,
  },
});

/** The synthetic central story the backend builds for DEFINING_TRAITS_VOTING. */
export const definingTraitsStory: Story = Object.assign(new Story(), {
  storyId: GameState.DEFINING_TRAITS_VOTING,
  prompt: 'The hollow king stirs beneath the marsh. As our journey nears its end, look back on who you have become.',
  playerIds: ['p1', 'p2'],
});

export const definingTraitsPhase = phaseInfo({
  phaseId: GameState.DEFINING_TRAITS_VOTING,
  phaseQuestion: 'What defines you?',
  phaseInstructions: 'Look to your device. Choose one of your traits and decide whether it defined your journey, or was the price you paid along the way.',
  collaborativeModeInstructions: '',
  phaseType: PhaseType.VOTING,
  storyToIterateOn: definingTraitsStory,
});

export const writeEpiloguesPhase = phaseInfo({
  phaseId: GameState.WRITE_EPILOGUES,
  phaseQuestion: 'How does their story end?',
  phaseInstructions: 'Write the epilogue for your assigned player.',
  collaborativeModeInstructions: 'Write their ending, then help shape the others.',
  collaborativePhaseTypeInstructions: {
    phaseModeInstructions: 'Epilogues',
    contributionPhaseInstructions: 'Add a line to another player\'s epilogue.',
    wordLimit: 50,
  },
});

export const outcomeVotingPhase = phaseInfo({
  phaseId: GameState.WHAT_HAPPENS_HERE_VOTING,
  phaseType: PhaseType.VOTING,
});

// ---------- Encounter choice (MAKE_CHOICE_VOTING) ----------

/** The encounter at the party's coordinates (phaseInfo.storyToIterateOn); Mira is playing it. */
function ferryEncounter(extra: Partial<Story> = {}): Story {
  return plain(Object.assign(new Story(), {
    storyId: 'story-ferry',
    gameCode: GAME_CODE,
    playerId: player.authorId,
    playerIds: [player.authorId],
    location: Object.assign(new Location(), {
      id: 'loc-marsh',
      label: 'The Whispering Marsh',
      iconDirectory: 'assets/images/Tree.png',
    }),
    encounterLabel: { encounterId: 'enc-ferry', encounterLabel: 'The ferryman who takes no coin', textSubmission: null as unknown as TextSubmission },
    prompt: 'A ferryman waits at the shore, his pole carved from a single bone. He holds out a hand, palm up, and does not look at you.',
    options: [
      Object.assign(new Option(), {
        optionId: 'opt-1',
        optionText: 'Give him the lantern',
        successText: 'You hand over the lantern. The water parts, and the far shore is suddenly close.',
      }),
      Object.assign(new Option(), {
        optionId: 'opt-2',
        optionText: 'Refuse and take the boat',
        successText: 'You shove off alone. Halfway across, the boat begins to sink.',
      }),
    ],
  }, extra));
}

// Backend text (CollaborativeTextPhaseInfoHelper): VOTING/WINNING phases send no mode instructions,
// and the read-aloud line names the first of the encounter's activePlayers.
const noModeInstructions = {
  collaborativeModeInstructions: '',
  collaborativePhaseTypeInstructions: { phaseModeInstructions: '', contributionPhaseInstructions: '', wordLimit: 0 },
};

/** MAKE_CHOICE_VOTING: the encounter's options, before anything is chosen. */
export const makeChoicePhase = phaseInfo({
  phaseId: GameState.MAKE_CHOICE_VOTING,
  phaseQuestion: 'What do we choose?',
  phaseInstructions: `Your time has come. ${player.displayName} should read the text below out loud and then choose the action they wish to take from their device.`,
  phaseType: PhaseType.VOTING,
  ...noModeInstructions,
  storyToIterateOn: ferryEncounter(),
  activePlayers: [player],
});

/**
 * What the active player votes on in MAKE_CHOICE_VOTING: one submission per option of the current
 * encounter (submissionId = optionId; the vote sets Story.selectedOptionId). Players not at the
 * encounter get an empty list, which StoryComponent shows as "Not Your Turn!".
 */
export const makeChoiceSubmissions: TextSubmission[] = makeChoicePhase.storyToIterateOn!.options.map(option =>
  submission(option.optionId, otherPlayer.authorId, '', option.optionText),
);

/**
 * MAKE_OUTCOME_CHOICE_WINNER: the chosen option and its result, with the Continue button. This is
 * where the "selected option + success text" part of the story card actually shows on phones:
 * MAKE_CHOICE_WINNER would render the same, but the backend advances past it without saving it.
 */
export const makeOutcomeChoiceWinnerPhase = phaseInfo({
  phaseId: GameState.MAKE_OUTCOME_CHOICE_VOTING,
  phaseQuestion: 'Our path is set',
  phaseInstructions: `${player.displayName} should read the description on screen out loud!`,
  phaseType: PhaseType.WINNING,
  ...noModeInstructions,
  storyToIterateOn: ferryEncounter({ selectedOptionId: 'opt-1' }),
  activePlayers: [player],
});

/** Lines the backend adds under the success text once the outcome resolves (repercussions etc.). */
export const encounterOutcomeDisplay: string[] = ['Mira gains the trait Tide-touched.', 'Osric gains the title the Unpaid.'];

// ---------- Outcome types (what the player picks to write about) ----------

/** WHAT_HAPPENS_HERE, locationVoting flag ON: one location wrapper with encounter subTypes. */
export const whatHappensHereOutcomeTypes: OutcomeType[] = [
  {
    id: 'loc-marsh',
    label: 'The Whispering Marsh',
    headers: [{ label: 'Your location', color: '#558b2f' }],
    subTypes: [
      { id: 'enc-chapel', label: 'Return to the Drowned Chapel', clarifier: prequelStory.storyId },
      { id: 'enc-ferry', label: 'The ferryman who takes no coin' },
      { id: 'enc-reeds', label: 'Lanterns moving in the reeds' },
    ],
  },
];

/** WRITE_EPILOGUES: the assigned player, headed by their own pick and destiny; subTypes are the
 * traits the author can pick as the complementary type. */
export const writeEpilogueOutcomeTypes: OutcomeType[] = [
  {
    id: otherPlayer.authorId,
    label: otherPlayer.displayName,
    assignedPlayerId: otherPlayer.authorId,
    headers: [
      { label: 'Price: Lost the crown to the marsh', color: '#0288d1' },
      { label: 'Return the crown to the hollow king', color: '#FFD700' },
    ],
    subTypes: [
      { id: 't3', label: 'Defining: Fearless', headers: [{ label: 'Trait', color: '#0288d1' }] },
      { id: 't4', label: 'Defining: Tide-touched', headers: [{ label: 'Trait', color: '#0288d1' }], clarifier: prequelStory.storyId },
    ],
  },
];

export const playersById: Record<string, Player> = {
  [player.authorId]: player,
  [otherPlayer.authorId]: otherPlayer,
};

// ---------- Submissions ----------

function submission(id: string, authorId: string, originalText: string, currentText: string, extra: Partial<TextSubmission> = {}): TextSubmission {
  return {
    submissionId: id,
    authorId,
    originalText,
    currentText,
    additions: [],
    createdAt: '2026-11-21T00:00:00Z',
    lastModified: '2026-11-21T00:00:00Z',
    isFinalized: false,
    totalVotes: 0,
    averageRanking: 0,
    ...extra,
  };
}

const ferryOutcome: OutcomeType = {
  id: 'loc-marsh',
  label: 'The Whispering Marsh',
  headers: [{ label: 'The ferryman who takes no coin', color: '#558b2f' }],
  subTypes: [{ id: 'enc-ferry', label: 'The ferryman who takes no coin' }],
};

/** Other players' submissions this player can add to (collaborative / SHARE_TEXT mode). */
export const availableSubmissions: TextSubmission[] = [
  submission('s1', 'p2', 'A ferryman waits at the shore,', 'A ferryman waits at the shore, his pole carved from a single bone.', {
    outcomeType: 'enc-ferry',
    outcomeTypeWithLabel: ferryOutcome,
    additions: [
      { additionId: 'a1', authorId: 'p3', addedText: 'his pole carved from a single bone.', submissionId: 's1' },
    ],
  }),
  submission('s2', 'p3', 'Lanterns drift between the reeds.', 'Lanterns drift between the reeds. Each one holds a moth that will not die.', {
    additions: [
      {
        additionId: 'a2',
        authorId: 'p2',
        addedText: 'Each one holds a moth that will not die.',
        submissionId: 's2',
        repercussion: { repercussionType: 'TRAIT', repercussionSubmission: 'Moth-marked', color: '#0288d1' },
      },
    ],
  }),
];

/** Outcome voting: forks sharing a common original text. */
const commonText = 'The ferryman holds out his hand.';
export const votingSubmissions: TextSubmission[] = [
  submission('v1', 'p2', commonText, `${commonText} Mira gives him the lantern, and the water parts.`, { outcomeTypeWithLabel: ferryOutcome }),
  submission('v2', 'p3', commonText, `${commonText} Osric refuses, and the boat begins to sink.`, {
    outcomeTypeWithLabel: ferryOutcome,
    additions: [
      {
        additionId: 'a3',
        authorId: 'p3',
        addedText: 'and the boat begins to sink.',
        submissionId: 'v2',
        repercussion: { repercussionType: 'TITLE', repercussionSubmission: 'the Unpaid', color: '#7b1fa2' },
      },
    ],
  }),
  submission('v3', 'p1', commonText, `${commonText} We pay in stories instead of coin.`, { outcomeTypeWithLabel: ferryOutcome }),
];

/** Location voting: outcomeType holds the image path, originalText the description. */
export const locationSubmissions: TextSubmission[] = [
  submission('l1', 'p2', 'A tree older than the kingdom, hung with the names of the lost.', 'The Hanging Tree', {
    outcomeType: 'assets/images/Tree.png',
  }),
  submission('l2', 'p3', 'A parlor where the dead argue politics over cold tea.', 'The Discussion Parlor', {
    outcomeType: 'assets/images/DiscussionParlor.png',
  }),
  submission('l3', 'p1', 'A pyre that has burned for a hundred years without fuel.', 'The Eternal Pyre', {
    outcomeType: 'assets/images/pyre.gif',
  }),
];

// ---------- Sessions ----------

export function activePlayerSession(overrides: Partial<ActivePlayerSession> = {}): ActivePlayerSession {
  return plain(Object.assign(new ActivePlayerSession(), { gameCode: GAME_CODE, startTimer: true }, overrides));
}

/** Marks `authorId` as having already submitted in `phaseId` round `round`. */
export function submittedSession(phaseId: string, round: number, authorId = player.authorId): ActiveGameStateSession {
  return { gameCode: GAME_CODE, submittedPlayers: { [`${phaseId}:${round}`]: [authorId] } };
}

// ---------- Ending ----------

export const playerEnding: Ending = Object.assign(new Ending(), {
  playerId: player.authorId,
  playerUsername: player.userName,
  endingBody:
    'Mira walked out of the marsh at dawn, the lantern dark at last. She never spoke of the chapel again, ' +
    'but on quiet nights the reeds outside her window still hum the song she sang back.',
});

/** DEFINING_TRAITS_VOTING: a DEFINING and a PRICE submission per own trait, sharing outcomeTypeWithLabel. */
const definingTraitOutcomes: OutcomeType[] = [
  { id: 't1', label: 'Keeper of the Lantern', headers: [{ label: 'Trait', color: '#0288d1' }] },
  { id: 't5', label: 'Tide-touched', headers: [{ label: 'from location: The Whispering Marsh', color: '#8ecd90' }, { label: 'Trait', color: '#0288d1' }] },
  { id: 't6', label: 'Friend of the Ferryman', headers: [{ label: 'Companion', color: '#E60000' }] },
  // No type header: the button falls back to the default option colors and the bare label
  { id: 't7', label: 'Quietly Stubborn', headers: [] },
];
export const definingTraitSubmissions: TextSubmission[] = definingTraitOutcomes.flatMap(trait =>
  ['DEFINING', 'PRICE'].map(type =>
    submission(`p1_${trait.id}_${type}`, 'p1', '', trait.label, { outcomeType: type, outcomeTypeWithLabel: trait })),
);
