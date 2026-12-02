// Stand-ins for the services the player-client screens call, so stories render from fixtures
// and never touch Firestore or the backend. Each story passes in the data it wants returned.
import { HttpClient } from '@angular/common/http';
import { Provider } from '@angular/core';
import { of } from 'rxjs';
import { ActivePlayerSession } from 'src/assets/active-player-session';
import { TextSubmission } from 'src/assets/collaborative-text-phase';
import { Ending } from 'src/assets/ending';
import { OutcomeType } from 'src/assets/outcome-type';
import { Player } from 'src/assets/player';
import { RepercussionTypeOption } from 'src/assets/repercussion-type-option';
import { Story } from 'src/assets/story';
import { ActivePlayerSessionService } from 'src/services/active-player-session.service';
import { GameService } from 'src/services/game-session.service';
import { activePlayerSession, playersById, stories as defaultStories } from './fixtures';

export interface GameServiceData {
  outcomeTypes?: OutcomeType[];
  playerOutcomeType?: OutcomeType | null;
  availableSubmissions?: TextSubmission[];
  votingSubmissions?: TextSubmission[];
  stories?: Record<string, Story>;
  players?: Record<string, Player>;
  repercussionTypes?: RepercussionTypeOption[];
}

const log = (name: string) => (...args: unknown[]) => console.log(`[mock GameService] ${name}`, ...args);

export function provideMockGameService(data: GameServiceData = {}): Provider {
  const stories = data.stories ?? defaultStories;
  const players = data.players ?? playersById;
  const mock = {
    getOutcomeTypes: () => of(data.outcomeTypes ?? []),
    getOutcomeTypeForPlayer: () => of(data.playerOutcomeType ?? null),
    getAvailableSubmissionsForPlayer: () => of(data.availableSubmissions ?? []),
    getVotingSubmissions: () => of(data.votingSubmissions ?? []),
    getStoryByStoryId: (_gameCode: string, storyId: string) =>
      of({ responseBody: stories[storyId] ? [stories[storyId]] : [] }),
    getPlayerByAuthorId: (_gameCode: string, authorId: string) => of(players[authorId] ?? new Player()),
    getPlayerRepercussionTypes: () => of(data.repercussionTypes ?? []),
    submitTextAddition: (...args: unknown[]) => { log('submitTextAddition')(...args); return of({}); },
    submitPlayerVotes: (...args: unknown[]) => { log('submitPlayerVotes')(...args); return of({}); },
    nextGamePhase: (...args: unknown[]) => { log('nextGamePhase')(...args); return of({}); },
  };
  return { provide: GameService, useValue: mock };
}

/** EndingComponent fetches its ending with HttpClient directly. */
export function provideMockEndingHttp(ending: Ending): Provider[] {
  return [
    { provide: HttpClient, useValue: { get: () => of(ending) } },
    {
      provide: ActivePlayerSessionService,
      useValue: {
        updateActivePlayerSession: (...args: unknown[]) => {
          console.log('[mock ActivePlayerSessionService] updateActivePlayerSession', ...args);
          return of(activePlayerSession());
        },
      },
    },
  ];
}
