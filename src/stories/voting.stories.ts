import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { VotingComponent } from 'src/voting/voting.component';
import { GameState } from 'src/assets/game-state';
import {
  activePlayerSession,
  definingTraitsPhase,
  definingTraitSubmissions,
  encounterOutcomeDisplay,
  GAME_CODE,
  locationSubmissions,
  makeChoicePhase,
  makeChoiceSubmissions,
  makeOutcomeChoiceWinnerPhase,
  outcomeVotingPhase,
  player,
  votingSubmissions,
} from './fixtures';
import { GameServiceData, provideMockGameService } from './mocks';
import { clickInOrder } from './play-helpers';

const withData = (data: GameServiceData) => [applicationConfig({ providers: [provideMockGameService(data)] })];

const meta: Meta<VotingComponent> = {
  title: 'Player/Voting',
  component: VotingComponent,
  args: {
    gameCode: GAME_CODE,
    player,
    activePlayerSession: activePlayerSession(),
  },
};
export default meta;
type Story = StoryObj<VotingComponent>;

// ---------- Location voting (fork in the road) ----------

export const LocationChoice: Story = {
  args: { gameState: GameState.LOCATION_VOTING },
  decorators: withData({ votingSubmissions: locationSubmissions }),
};

/** A location is selected, so its description drawer is open. */
export const LocationSelected: Story = {
  ...LocationChoice,
  play: ({ canvasElement }) => clickInOrder(canvasElement, '.location-vote-card'),
};

export const LocationVoted: Story = {
  ...LocationChoice,
  play: ({ canvasElement }) => clickInOrder(canvasElement, '.location-vote-card', '.submit-button'),
};

// ---------- Ranked outcome voting ----------

export const RankOutcomes: Story = {
  args: { gameState: GameState.WHAT_HAPPENS_HERE_VOTING, phaseInfo: outcomeVotingPhase },
  decorators: withData({ votingSubmissions }),
};

/** Two submissions ranked, so the "Your Rankings" summary and rank badges show. */
export const RankOutcomesWithSelections: Story = {
  ...RankOutcomes,
  play: ({ canvasElement }) =>
    clickInOrder(
      canvasElement,
      { selector: '.submission-card:not(.common-root-card)', index: 1 },
      { selector: '.submission-card:not(.common-root-card)', index: 0 },
    ),
};

export const OutcomesVoted: Story = {
  ...RankOutcomes,
  play: ({ canvasElement }) =>
    clickInOrder(canvasElement, '.submission-card:not(.common-root-card)', '.submit-button'),
};

export const NoSubmissions: Story = {
  args: { gameState: GameState.WHAT_HAPPENS_HERE_VOTING, phaseInfo: outcomeVotingPhase },
  decorators: withData({ votingSubmissions: [] }),
};

/** MAKE_OUTCOME_CHOICE_VOTING with nothing to vote on: other players are choosing your fate. */
export const BranchingPath: Story = {
  args: { gameState: GameState.MAKE_OUTCOME_CHOICE_VOTING, phaseInfo: outcomeVotingPhase },
  decorators: withData({ votingSubmissions: [] }),
};

// ---------- Defining traits (one central story, the player's own traits) ----------

export const DefiningTraits: Story = {
  args: { gameState: GameState.DEFINING_TRAITS_VOTING, phaseInfo: definingTraitsPhase },
  decorators: withData({ votingSubmissions: definingTraitSubmissions }),
};

/** A trait is chosen, so its Defining | Price toggle has slid out. */
export const DefiningTraitExpanded: Story = {
  ...DefiningTraits,
  play: ({ canvasElement }) => clickInOrder(canvasElement, { selector: '.trait-option-button', index: 1 }),
};

/** The trait is marked as the Price paid, so the vote can be submitted. */
export const DefiningTraitPriceChosen: Story = {
  ...DefiningTraits,
  play: ({ canvasElement }) =>
    clickInOrder(
      canvasElement,
      { selector: '.trait-option-button', index: 1 },
      { selector: '.trait-option.expanded .trait-type-segment', index: 1 },
    ),
};

// ---------- Encounter choice (MAKE_CHOICE_VOTING, rendered by StoryComponent) ----------

/** The active player's turn: the encounter prompt and its options. */
export const EncounterChoice: Story = {
  args: { gameState: GameState.MAKE_CHOICE_VOTING, phaseInfo: makeChoicePhase },
  decorators: withData({ votingSubmissions: makeChoiceSubmissions }),
};

/** An option is picked, so the Submit button appears. */
export const EncounterOptionSelected: Story = {
  ...EncounterChoice,
  play: ({ canvasElement }) => clickInOrder(canvasElement, { selector: '.option-button', index: 1 }),
};

export const EncounterChoiceVoted: Story = {
  ...EncounterChoice,
  play: ({ canvasElement }) => clickInOrder(canvasElement, '.option-button', '.submit-button'),
};

/** Everyone else at MAKE_CHOICE_VOTING: the backend sends them nothing to vote on. */
export const EncounterNotYourTurn: Story = {
  args: { gameState: GameState.MAKE_CHOICE_VOTING, phaseInfo: makeChoicePhase },
  decorators: withData({ votingSubmissions: [] }),
};

/** MAKE_OUTCOME_CHOICE_WINNER: the chosen option, what happened, and the Continue button. */
export const EncounterOutcome: Story = {
  args: {
    gameState: GameState.MAKE_OUTCOME_CHOICE_WINNER,
    phaseInfo: makeOutcomeChoiceWinnerPhase,
    activePlayerSession: activePlayerSession({ outcomeDisplay: encounterOutcomeDisplay }),
  },
  decorators: withData({}),
};
