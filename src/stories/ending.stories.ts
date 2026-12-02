import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { EndingComponent } from 'src/ending/ending.component';
import { GameState } from 'src/assets/game-state';
import { activePlayerSession, GAME_CODE, otherPlayer, player, playerEnding } from './fixtures';
import { provideMockEndingHttp } from './mocks';

const meta: Meta<EndingComponent> = {
  title: 'Player/Ending',
  component: EndingComponent,
  decorators: [applicationConfig({ providers: provideMockEndingHttp(playerEnding) })],
  args: {
    gameCode: GAME_CODE,
    gameState: GameState.ENDING,
    player,
  },
};
export default meta;
type Story = StoryObj<EndingComponent>;

/** It's this player's turn: their ending is shown with a Continue button. */
export const YourEnding: Story = {
  args: { activePlayerSession: activePlayerSession({ playerId: player.authorId }) },
};

/** Another player's ending is being read on the TV. */
export const SomeoneElsesEnding: Story = {
  args: { activePlayerSession: activePlayerSession({ playerId: otherPlayer.authorId }) },
};
