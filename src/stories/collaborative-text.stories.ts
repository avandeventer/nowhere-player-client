import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { CollaborativeTextComponent } from 'src/collaborative-text/collaborative-text.component';
import { GameState } from 'src/assets/game-state';
import {
  activePlayerSession,
  availableSubmissions,
  GAME_CODE,
  player,
  playersById,
  rapidFirePhase,
  repercussionTypes,
  submittedSession,
  whatHappensHereOutcomeTypes,
  whatHappensHerePhase,
  writeEpilogueOutcomeTypes,
  writeEpiloguesPhase,
} from './fixtures';
import { GameServiceData, provideMockGameService } from './mocks';
import { clickInOrder } from './play-helpers';

const ROUND = 1;

const withData = (data: GameServiceData) => [applicationConfig({ providers: [provideMockGameService(data)] })];

const meta: Meta<CollaborativeTextComponent> = {
  title: 'Player/Collaborative Text',
  component: CollaborativeTextComponent,
  args: {
    gameCode: GAME_CODE,
    player,
    roundNumber: ROUND,
    gameState: GameState.WHAT_HAPPENS_HERE,
    phaseInfo: whatHappensHerePhase,
    // startTimer must be true here: with startTimer and contributionPhaseActive both false,
    // the component's first ngOnChanges reads previousSession.contributionPhaseActive while
    // previousSession is still undefined, and throws.
    activePlayerSession: activePlayerSession(),
    activeGameStateSession: null,
  },
};
export default meta;
type Story = StoryObj<CollaborativeTextComponent>;

/** Shared-text writing: pick an encounter at your location and write your idea. */
export const WriteYourIdea: Story = {
  decorators: withData({ outcomeTypes: whatHappensHereOutcomeTypes }),
};

/** The contribution phase has started but this player hasn't submitted yet: banner shows. */
export const ContributionPhaseBanner: Story = {
  args: { activePlayerSession: activePlayerSession({ contributionPhaseActive: true }) },
  decorators: withData({ outcomeTypes: whatHappensHereOutcomeTypes, availableSubmissions }),
};

/** After submitting: build on other players' ideas. */
export const AddToOthers: Story = {
  args: { activeGameStateSession: submittedSession(GameState.WHAT_HAPPENS_HERE, ROUND) },
  decorators: withData({ outcomeTypes: whatHappensHereOutcomeTypes, availableSubmissions }),
};

/** A submission is selected, showing the addition box and the class repercussion toggle. */
export const AddToOthersWithRepercussion: Story = {
  args: { activeGameStateSession: submittedSession(GameState.WHAT_HAPPENS_HERE, ROUND) },
  decorators: withData({ outcomeTypes: whatHappensHereOutcomeTypes, availableSubmissions, repercussionTypes }),
  play: ({ canvasElement }) => clickInOrder(canvasElement, '.submissions-grid .submission-item'),
};

/** Submitted, but nobody else has submitted yet. */
export const WaitingForOthers: Story = {
  args: { activeGameStateSession: submittedSession(GameState.WHAT_HAPPENS_HERE, ROUND) },
  decorators: withData({ outcomeTypes: whatHappensHereOutcomeTypes, availableSubmissions: [] }),
};

/** RAPID_FIRE mode: short phrases, no outcome-type picker. */
export const RapidFire: Story = {
  args: { gameState: GameState.WHAT_DO_WE_FEAR, phaseInfo: rapidFirePhase },
  decorators: withData({}),
};

/** WRITE_EPILOGUES: the assigned player's own pick and destiny as headers; the author picks the
 * complementary trait (nothing is pre-selected), plus the destiny toggle. */
export const WriteEpilogues: Story = {
  args: { gameState: GameState.WRITE_EPILOGUES, phaseInfo: writeEpiloguesPhase },
  decorators: withData({ outcomeTypes: writeEpilogueOutcomeTypes, players: playersById }),
};

/** WRITE_EPILOGUES with the complementary trait picked. */
export const WriteEpiloguesTraitPicked: Story = {
  ...WriteEpilogues,
  play: ({ canvasElement }) => clickInOrder(canvasElement, '.subtype-item'),
};
