import { Component, Input, Output, EventEmitter, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Story } from '../assets/story';
import { GameState } from '../assets/game-state';
import { TextSubmission } from '../assets/collaborative-text-phase';
import { Option } from '../assets/option';
import { CollaborativeTextPhaseInfo, PhaseType } from '../assets/collaborative-text-phase-info';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { GameService } from '../services/game-session.service';
import { PlayerVote } from '../assets/player-vote';
import { ComponentType } from '../assets/component-type';
import { Header } from '../assets/outcome-type';

/**
 * One trait in DEFINING_TRAITS_VOTING. The backend writes a DEFINING and a PRICE submission per
 * trait, both sharing outcomeTypeWithLabel (id = traitId); they are shown as this single option.
 */
export interface DefiningTraitOption {
  traitId: string;
  label: string;
  headers: Header[];
  /** The trait-type header (e.g. "Curse"), shown as the label prefix and used as the button color. */
  typeHeader?: Header;
  definingSubmissionId?: string;
  priceSubmissionId?: string;
}

@Component({
  selector: 'app-story',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './story.component.html',
  styleUrl: './story.component.scss'
})
export class StoryComponent {
  @Input() phaseInfo: CollaborativeTextPhaseInfo | null = null;
  @Input() gameCode: string = '';
  @Input() player: any = null;
  @Input() gameState: any = null;
  @Input() submissions: TextSubmission[] = [];
  @Input() outcomeDisplay: string[] = [];
  @Input() areVotingSubmissionsLoading: boolean = false;
  @Output() playerDone = new EventEmitter<ComponentType>();

  selectedOptionId: string | null = null;
  isLoading = false;
  hasVoted = false;
  isPlayerTurn: boolean = false;

  // DEFINING_TRAITS_VOTING: the player's traits, and the one whose Defining | Price toggle is open
  traitOptions: DefiningTraitOption[] = [];
  expandedTraitId: string | null = null;

  constructor(private gameService: GameService) {}

  ngOnChanges(changes: SimpleChanges) {
    if (this.isDefiningTraitsVotingPhase() && (changes['submissions'] || changes['gameState'])) {
      this.traitOptions = StoryComponent.groupTraitOptions(this.submissions);
      if (!this.traitOptions.some(option => option.traitId === this.expandedTraitId)) {
        this.expandedTraitId = null;
      }
    }

    if (this.isPartnerChoiceVotingPhase() || this.isAcceptPartnerChoiceVotingPhase()) {
      if (changes['submissions'] || changes['gameState']) {
        this.isPlayerTurn = this.submissions.length > 0;
      }
    } else if (this.phaseInfo?.phaseType === PhaseType.VOTING && changes['submissions']) {
      this.isPlayerTurn = this.submissions.length > 0;
    }

    if (this.phaseInfo?.phaseType === PhaseType.WINNING && changes['phaseInfo']) {
      this.isPlayerTurn = this.phaseInfo?.storyToIterateOn?.playerIds?.includes(this.player?.authorId) || this.phaseInfo?.storyToIterateOn?.partnerIds?.includes(this.player?.authorId) 
      || false;
    }
  }

  getEncounterHeader(): string {
    if (this.isDefiningTraitsVotingPhase()) {
      return 'Your journey nears its end';
    }
    const names = this.phaseInfo?.activePlayers?.map(p => p.displayName) || [];
    if (names.length === 0) return "You've encountered";
    if (names.length === 1) return `${names[0]} has encountered`;
    if (names.length === 2) return `${names[0]} and ${names[1]} have encountered`;
    return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]} have encountered`;
  }


  nextGamePhase() {
    this.isLoading = true;
    this.gameService.nextGamePhase(this.gameCode).subscribe({
      next: () => {
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
      }
    });
  }

  get story(): Story | undefined {
    return this.phaseInfo?.storyToIterateOn;
  }

  isLocationOptionChoicePhase(): boolean {
    return this.gameState === GameState.LOCATION_OPTION_MAKE_CHOICE_VOTING 
    || this.gameState === GameState.LOCATION_OPTION_MAKE_CHOICE_WINNER;
  }

  isPartnerChoiceVotingPhase(): boolean {
    return this.gameState === GameState.MAKE_PARTNER_CHOICE_VOTING;
  }

  isAcceptPartnerChoiceVotingPhase(): boolean {
    return this.gameState === GameState.ACCEPT_PARTNER_CHOICE_VOTING;
  }

  isDefiningTraitsVotingPhase(): boolean {
    return this.gameState === GameState.DEFINING_TRAITS_VOTING;
  }

  static groupTraitOptions(submissions: TextSubmission[]): DefiningTraitOption[] {
    const byTraitId = new Map<string, DefiningTraitOption>();
    for (const submission of submissions) {
      const trait = submission.outcomeTypeWithLabel;
      if (!trait?.id) continue;
      let option = byTraitId.get(trait.id);
      if (!option) {
        option = { traitId: trait.id, label: trait.label, headers: trait.headers ?? [] };
        byTraitId.set(trait.id, option);
      }
      // Either submission of the pair may carry the colored trait-type header
      if (!option.typeHeader?.color) {
        option.typeHeader = StoryComponent.findTraitTypeHeader(trait.headers) ?? option.typeHeader;
      }
      if (submission.outcomeType === 'PRICE') {
        option.priceSubmissionId = submission.submissionId;
      } else {
        option.definingSubmissionId = submission.submissionId;
      }
    }
    return [...byTraitId.values()];
  }

  /**
   * The backend (buildTraitOutcomeTypes) may add a "from location: X" header first and always
   * appends the trait-type header (type name + type color) last.
   */
  private static findTraitTypeHeader(headers: Header[] | undefined): Header | undefined {
    const typeHeaders = (headers ?? []).filter(header => !header.label?.startsWith('from location:'));
    return typeHeaders[typeHeaders.length - 1];
  }

  /** Opens the trait's Defining | Price toggle; the vote is only chosen once a side is picked. */
  selectTrait(traitId: string) {
    if (this.hasVoted || this.isLoading || this.expandedTraitId === traitId) return;
    this.expandedTraitId = traitId;
    this.selectedOptionId = null;
  }

  isPartnerChoicePhase(): boolean {
    return this.gameState === GameState.MAKE_PARTNER_CHOICE_VOTING
      || this.gameState === GameState.MAKE_PARTNER_CHOICE_WINNER
      || this.gameState === GameState.ACCEPT_PARTNER_CHOICE_VOTING
      || this.gameState === GameState.ACCEPT_PARTNER_CHOICE_WINNER;
  }

  getOptions(): Option[] {
    return this.story?.options || [];
  }

  getEffectiveOptions(): Option[] {
    if (this.isLocationOptionChoicePhase()) {
      return this.story?.location?.options || [];
    }
    return this.getOptions();
  }

  getEffectiveSelectedOptionId(): string | undefined {
    if (this.isLocationOptionChoicePhase()) {
      return this.story?.location?.selectedOptionId || undefined;
    }
    return this.story?.selectedOptionId || undefined;
  }

  getEffectiveSelectedOption(): Option | undefined {
    const selectedId = this.getEffectiveSelectedOptionId();
    if (!selectedId) return undefined;
    return this.getEffectiveOptions().find(o => o.optionId === selectedId);
  }

  getEffectiveDisplayText(): string | undefined {
    const option = this.getEffectiveSelectedOption();
    if (!option) return undefined;
    const text = this.isLocationOptionChoicePhase() ? option.attemptText : option.successText;
    return text || undefined;
  }

  isEffectiveOptionSelected(option: Option): boolean {
    const selectedId = this.getEffectiveSelectedOptionId();
    return !!selectedId && selectedId === option.optionId;
  }

  selectOption(option: Option) {
    if (this.hasVoted || this.isLoading) return;
    this.selectedOptionId = option.optionId;
  }

  selectOptionById(id: string) {
    if (this.hasVoted || this.isLoading) return;
    this.selectedOptionId = id;
  }

  submitPartnerChoice() {
    if (this.selectedOptionId === '__skip__') {
      this.nextGamePhase();
    } else {
      this.submitVote();
    }
  }

  submitAcceptChoice() {
    if (this.selectedOptionId === '__skip__') {
      this.nextGamePhase();
    } else {
      this.submitVote();
    }
  }

  getSelectedOption(): Option | undefined {
    return this.getEffectiveSelectedOption();
  }

  isOptionSelected(option: Option): boolean {
    return this.isEffectiveOptionSelected(option);
  }

  submitVote() {
    if (!this.selectedOptionId || !this.player || this.hasVoted || this.isLoading) {
      return;
    }

    this.isLoading = true;

    const playerVote = new PlayerVote(this.player.authorId, this.selectedOptionId, 1);

    this.gameService.submitPlayerVotes(this.gameCode, [playerVote]).subscribe({
      next: () => {
        this.hasVoted = true;
        this.isLoading = false;
        this.playerDone.emit(ComponentType.VOTING);
        console.log('Vote submitted successfully');
      },
      error: (error) => {
        console.error('Error submitting vote:', error);
        this.isLoading = false;
      }
    });
  }

  isSelected(option: Option): boolean {
    return this.selectedOptionId === option.optionId;
  }
}

