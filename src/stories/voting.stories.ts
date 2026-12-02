import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { VotingComponent } from 'src/voting/voting.component';
import { GameState } from 'src/assets/game-state';
import {
  activePlayerSession,
  GAME_CODE,
  locationSubmissions,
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
