import { Component, EventEmitter, Input, OnInit, OnChanges, OnDestroy, Output, SimpleChanges } from '@angular/core';
import { ActiveGameStateSession, hasSubmittedInPhase } from '../assets/active-game-state-session';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormControl, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { GameService } from '../services/game-session.service';
import { Player } from '../assets/player';
import { GameState } from '../assets/game-state';
import { TextSubmission, TextAddition } from '../assets/collaborative-text-phase';
import { CollaborativeTextPhaseInfo, CollaborativeMode, PhaseType } from '../assets/collaborative-text-phase-info';
import { Header, OutcomeType } from '../assets/outcome-type';
import { Story } from '../assets/story';
import { ActivePlayerSession } from 'src/assets/active-player-session';
import { ComponentType } from 'src/assets/component-type';
import { RepercussionTypeOption } from 'src/assets/repercussion-type-option';
import { Repercussion } from 'src/assets/repercussion';
import { RepercussionToggleComponent } from 'src/repercussion-toggle/repercussion-toggle.component';
import { RepercussionBadgesComponent } from 'src/repercussion-badges/repercussion-badges.component';
import { TraitBadgesComponent } from 'src/trait-badges/trait-badges.component';
import { Trait } from 'src/assets/trait';
@Component({
  selector: 'collaborative-text',
  templateUrl: './collaborative-text.component.html',
  styleUrls: ['./collaborative-text.component.scss'],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatChipsModule,
    MatChipsModule,
    MatIconModule,
    MatProgressSpinnerModule,
    RepercussionToggleComponent,
    RepercussionBadgesComponent,
    TraitBadgesComponent,
  ],
  standalone: true
})
export class CollaborativeTextComponent implements OnInit, OnChanges, OnDestroy {
  @Input() gameCode: string = '';
  @Input() gameState: GameState = GameState.INIT;
  @Input() player: Player = new Player();
  @Input() collaborativeTextPhases: any = null;
  @Input() phaseInfo: CollaborativeTextPhaseInfo | null = null;
  @Input() activePlayerSession: any = null;
  @Input() activeGameStateSession: ActiveGameStateSession | null = null;
  @Input() roundNumber = 0;
  @Output() playerDone = new EventEmitter<ComponentType>();
  // The player whose story/epilogue the current player is writing for (falls back to the current player)
  @Output() assignedPlayerLoaded = new EventEmitter<Player>();

  // Form controls
  newTextControl = new FormControl('', [Validators.required, Validators.minLength(1)]);
  additionTextControl = new FormControl('', [Validators.required, Validators.minLength(1)]);

  // Component state
  availableSubmissions: TextSubmission[] = [];
  selectedSubmission: TextSubmission | null = null;
  isLoading = false;
  isAutoSubmitting = false;
  // Seconds left before auto-submit after writeTimerDone; null when no countdown is running
  autoSubmitCountdown: number | null = null;
  private autoSubmitIntervalId: ReturnType<typeof setInterval> | null = null;
  private static readonly AUTO_SUBMIT_COUNTDOWN_SECONDS = 20;
  // Snapshotted when the countdown starts: true if that field already had text in it
  private countdownAllowsNewText = false;
  private countdownAllowsAddition = false;
  // Set once the player has been reported done during the countdown (nothing in progress, or they
  // submitted what they were finishing). Cleared when writeTimerDone resets or the phase changes.
  doneForCountdown = false;
  hasSubmitted = false;
  showNewSubmission = true;
  
  // Track the last known submissions to detect actual changes
  private lastKnownSubmissions: TextSubmission[] = [];
  maximumSubmissionsReached = false;
  // Phase-specific properties
  phaseQuestion = '';
  phaseInstructions = '';
  collaborativeMode: CollaborativeMode = CollaborativeMode.SHARE_TEXT;
  collaborativeModeInstructions = '';
  
  isSimpleMode = false;
  isCollaborativeMode = false;
  isChooseMode = false;
  
  // WHAT_WILL_BECOME_OF_US phase properties
  playerOutcomeType: OutcomeType | null = null;

  // Streamlined mode properties
  isStreamlinedMode = false;
  availableOutcomeTypes: OutcomeType[] = [];
  selectedOutcomeType: OutcomeType | null = null;
  selectedParentOutcomeType: OutcomeType | null = null;
  selectedStory: Story | null = null;
  storyCache: Map<string, Story> = new Map();

  contributionPhaseActive = false;

  // Repercussion properties
  playerRepercussionTypes: RepercussionTypeOption[] = [];
  activeRepercussion: Repercussion | null = null;
  repercussionToggleValid = true;
  repercussionTextOn = false;
  companionRepercussionOn = false;
  companionStory: Story | null = null;

  // WRITE_EPILOGUES phase properties
  epiloguePlayerCache: { [authorId: string]: Player } = {};
  destinyAchieved = false;

  // DEFINING_TRAITS_VOTING phase properties
  selectedDefiningTrait: OutcomeType | null = null;
  selectedPriceTrait: OutcomeType | null = null;
  focusedTrait: OutcomeType | null = null;

  constructor(private gameService: GameService) {}

  ngOnInit() {
    this.updatePhaseInfoFromInput();
    this.loadPlayerOutcomeType();
    // this.checkStreamlinedMode();
    this.syncSubmittedFromSession();
    this.loadPlayerRepercussionTypes();
    if (this.activePlayerSession?.contributionPhaseActive) {
      this.contributionPhaseActive = true;
    }
    if (this.isCountdownActive() || this.doneForCountdown) {
      this.applyInputGating();
    } else if (!this.activePlayerSession?.startTimer && !this.activePlayerSession?.contributionPhaseActive) {
      this.newTextControl.disable();
    }
  }

  ngOnChanges(changes: SimpleChanges) {
    // Reload outcome types when gameState changes (new phase)
    if (changes['gameState']) {
      // Reset selection when gameState changes (new phase)
      this.selectedOutcomeType = null;
      this.selectedStory = null;
      this.hasSubmitted = false;
      this.showNewSubmission = true;
      this.destinyAchieved = false;
      this.selectedDefiningTrait = null;
      this.selectedPriceTrait = null;
      this.focusedTrait = null;
      this.doneForCountdown = false;
      this.loadOutcomeTypes();
    }

    if (changes['activePlayerSession']) {
      const currentSession = changes['activePlayerSession'].currentValue as ActivePlayerSession;
      const previousSession = changes['activePlayerSession'].previousValue as ActivePlayerSession;

      if (currentSession?.writeTimerDone && (!previousSession || !previousSession.writeTimerDone)) {
        this.startAutoSubmitCountdown();
      }

      if (!currentSession?.writeTimerDone && previousSession?.writeTimerDone) {
        const wasGated = this.isCountdownActive() || this.doneForCountdown;
        this.clearAutoSubmitCountdown();
        this.doneForCountdown = false;
        this.isAutoSubmitting = false;
        if (wasGated) {
          this.applyInputGating();
        }
      }

      if (currentSession?.contributionPhaseActive && (!previousSession || !previousSession.contributionPhaseActive)) {
        this.contributionPhaseActive = true;
        if (!this.hasSubmitted) {
          this.updateAvailableSubmissions(false, true);
        }
      }

      if (!currentSession?.contributionPhaseActive && previousSession?.contributionPhaseActive) {
        this.contributionPhaseActive = false;
      }

      if (this.isCountdownActive() || this.doneForCountdown) {
        // The countdown (and being done during it) overrides startTimer/contributionPhaseActive gating
        this.applyInputGating();
      } else if ((currentSession?.startTimer && !previousSession?.startTimer)
        || (currentSession?.contributionPhaseActive && !previousSession?.contributionPhaseActive)) {
        this.newTextControl.enable();
      } else if ((!currentSession?.startTimer && previousSession?.startTimer)
        || (!currentSession?.contributionPhaseActive && previousSession?.contributionPhaseActive)
      ) {
        this.newTextControl.disable();
      }
    }
    
    // Update phase info when input changes
    if (this.phaseInfo) {
      this.updatePhaseInfoFromInput();
    }

    if (changes['activeGameStateSession'] || changes['roundNumber'] || changes['phaseInfo'] || changes['gameState']) {
      this.syncSubmittedFromSession();
    }
    
    // When collaborative text phases change, check if submissions actually changed
    if (this.collaborativeTextPhases
        && this.isGameInCollaborativeTextPhase()
        && (this.hasSubmitted || this.contributionPhaseActive)
        && !this.maximumSubmissionsReached
    ) {
      const phaseId: string = this.phaseInfo?.phaseId.toString() || '';
      if (!phaseId) return;
      
      const phase = this.collaborativeTextPhases[phaseId];
      if (!phase || !phase.submissions) return;
      
      // Check if submissions array has actually changed
      const currentSubmissions = phase.submissions;
      const submissionsChanged = this.hasSubmissionsChanged(currentSubmissions);
      
      if (submissionsChanged) {
        console.log('Submissions changed, updating available submissions');
        this.updateAvailableSubmissions(true); // true = use phases data
      } else {
        console.log('No submission changes detected, skipping update');
      }
    }
  }

  ngOnDestroy() {
    this.clearAutoSubmitCountdown();
  }

  /**
   * writeTimerDone gives the player a short local grace period before their in-progress text is
   * auto-submitted. The remaining seconds are shown on the submit / add buttons.
   */
  private startAutoSubmitCountdown() {
    if (this.autoSubmitIntervalId !== null) return;
    console.log(`writeTimerDone received, auto-submitting in ${CollaborativeTextComponent.AUTO_SUBMIT_COUNTDOWN_SECONDS}s`);
    this.autoSubmitCountdown = CollaborativeTextComponent.AUTO_SUBMIT_COUNTDOWN_SECONDS;
    // Only players who are mid-thought (text already in the field) may keep typing during the countdown
    this.countdownAllowsNewText = !!this.newTextControl.value?.trim();
    this.countdownAllowsAddition = !!this.additionTextControl.value?.trim()
      || (this.repercussionTextOn && !!this.selectedSubmission);
    this.applyInputGating();
    this.autoSubmitIntervalId = setInterval(() => {
      this.autoSubmitCountdown = (this.autoSubmitCountdown ?? 1) - 1;
      if (this.autoSubmitCountdown <= 0) {
        this.clearAutoSubmitCountdown();
        // Players already marked done have nothing left to send
        if (!this.doneForCountdown) {
          this.autoSubmit();
        }
      }
    }, 1000);

    // Players with nothing in progress are done right away; the others are "finishing up"
    if (!this.hasCountdownWorkPending()) {
      this.markDoneForCountdown();
    }
  }

  /**
   * True if the player still has something they're allowed to finish during the countdown: text in an
   * unlocked field, a repercussion in place of addition text, or (choose mode) a complete, unsubmitted
   * trait selection.
   */
  private hasCountdownWorkPending(): boolean {
    const pendingNewText = this.countdownAllowsNewText && !!this.newTextControl.value?.trim();
    const pendingAddition = this.countdownAllowsAddition
      && (!!this.additionTextControl.value?.trim() || (this.repercussionTextOn && !!this.selectedSubmission));
    const pendingChoice = this.isChooseMode && this.showNewSubmission && !this.hasSubmitted
      && !!this.selectedDefiningTrait && !!this.selectedPriceTrait;
    return pendingNewText || pendingAddition || pendingChoice;
  }

  /** Locks the player's inputs and reports them done to the backend for the rest of the countdown. */
  private markDoneForCountdown() {
    if (this.doneForCountdown) return;
    console.log('Player has nothing left to finish; marking done during auto-submit countdown');
    this.doneForCountdown = true;
    this.countdownAllowsNewText = false;
    this.countdownAllowsAddition = false;
    this.applyInputGating();
    this.playerDone.emit(ComponentType.COLLABORATIVE_SUBMIT_PHASE);
  }

  /** Called after a manual submit succeeds: once a finishing-up player has nothing left, they're done. */
  private checkDoneAfterCountdownSubmit() {
    if (this.isCountdownActive() && !this.doneForCountdown && !this.hasCountdownWorkPending()) {
      this.markDoneForCountdown();
    }
  }

  private clearAutoSubmitCountdown() {
    if (this.autoSubmitIntervalId !== null) {
      clearInterval(this.autoSubmitIntervalId);
      this.autoSubmitIntervalId = null;
    }
    this.autoSubmitCountdown = null;
    this.countdownAllowsNewText = false;
    this.countdownAllowsAddition = false;
  }

  isCountdownActive(): boolean {
    return this.autoSubmitCountdown !== null;
  }

  /**
   * Enables/disables the text inputs. During the auto-submit countdown, a field stays editable only
   * if the player already had text in it when the countdown began; otherwise the normal
   * startTimer/contributionPhaseActive gating applies.
   */
  private applyInputGating() {
    if (this.doneForCountdown) {
      this.setControlEnabled(this.newTextControl, false);
      this.setControlEnabled(this.additionTextControl, false);
      return;
    }
    if (this.isCountdownActive()) {
      this.setControlEnabled(this.newTextControl, this.countdownAllowsNewText);
      this.setControlEnabled(this.additionTextControl, this.countdownAllowsAddition);
      return;
    }
    this.setControlEnabled(
      this.newTextControl,
      !!(this.activePlayerSession?.startTimer || this.activePlayerSession?.contributionPhaseActive)
    );
    this.setControlEnabled(this.additionTextControl, true);
  }

  private setControlEnabled(control: FormControl, enabled: boolean) {
    if (enabled && control.disabled) {
      control.enable();
    } else if (!enabled && control.enabled) {
      control.disable();
    }
  }

  private autoSubmit() {
    console.log('Auto-submitting due to writeTimerDone countdown expiring');
    this.isAutoSubmitting = true;
    this.isLoading = true;
    let completedCount = 0;
    const checkDone = () => {
      completedCount++;
      if (completedCount === 2) {
        this.isLoading = false;
        this.playerDone.emit(ComponentType.COLLABORATIVE_SUBMIT_PHASE);
        console.log('Player done submitted after both submission and addition completed');
      }
    };
    this.onSubmitNewText(checkDone);
    this.onAddToSubmission(checkDone);
  }

  /**
   * Percent of the submit-button fill. Each tick targets the progress at the *end* of the current
   * second, and the CSS transition (1s linear) animates toward it, so the fill reaches 100% exactly
   * as the countdown expires.
   */
  getCountdownProgress(): number {
    if (this.autoSubmitCountdown === null) return 0;
    const total = CollaborativeTextComponent.AUTO_SUBMIT_COUNTDOWN_SECONDS;
    return Math.min(100, ((total - this.autoSubmitCountdown + 1) / total) * 100);
  }

  getCountdownSuffix(): string {
    return this.autoSubmitCountdown !== null ? ` (${this.autoSubmitCountdown}s)` : '';
  }

  howDoesThisResolve(): boolean {
    return this.gameState === GameState.HOW_DOES_THIS_RESOLVE || this.gameState === GameState.HOW_DOES_THIS_RESOLVE_AGAIN;
  }

  private loadOutcomeTypes() {
    this.gameService.getOutcomeTypes(this.gameCode, this.player.authorId).subscribe({
      next: (outcomeTypes) => {
        this.availableOutcomeTypes = outcomeTypes;
        this.loadAssignedPlayer(outcomeTypes[0]?.assignedPlayerId);

        // Load stories for all outcomeTypes that have clarifiers
        this.loadStoriesForOutcomeTypes(outcomeTypes);

        // For WRITE_EPILOGUES, load the player for each deep-nested outcomeType
        if (this.isWriteEpiloguesPhase()) {
          this.loadEpiloguePlayers(outcomeTypes);
        }
        
        // Auto-select first outcomeType or first subType if available (only if no selection exists)
        if (this.selectedOutcomeType === null && this.availableOutcomeTypes.length > 0) {
          const firstOutcomeType = this.availableOutcomeTypes[0];
          if (firstOutcomeType.subTypes && firstOutcomeType.subTypes.length > 0) {
            // If first outcomeType has subTypes, set selectedOutcomeType to parent with first subType
            this.selectedOutcomeType = {
              id: firstOutcomeType.id,
              label: firstOutcomeType.label,
              clarifier: firstOutcomeType.clarifier,
              subTypes: [firstOutcomeType.subTypes[0]],
              headers: firstOutcomeType?.headers
            };
            this.onSelectSubType(firstOutcomeType, firstOutcomeType.subTypes[0]);
          } else {
            // Otherwise select the outcomeType itself
            this.selectedOutcomeType = firstOutcomeType;
            this.onSelectOutcomeType(firstOutcomeType);
          }
          
          // Load story for auto-selected outcomeType if it has a clarifier
          // Prefer subType clarifier, fall back to parent clarifier
          const firstSubType = this.selectedOutcomeType.subTypes?.[0];
          const autoClarifier = firstSubType?.clarifier || this.selectedOutcomeType.clarifier || '';
          if (autoClarifier) {
            this.selectedStory = this.storyCache.get(autoClarifier) || null;
          }
        }
        console.log('Available outcome types:', outcomeTypes);
      },
      error: (error) => {
        console.error('Error loading outcome types:', error);
        this.availableOutcomeTypes = [];
      }
    });
  }

  private loadStoriesForOutcomeTypes(outcomeTypes: OutcomeType[]) {
    // Collect all unique story IDs from clarifiers
    const storyIds = new Set<string>();
    outcomeTypes.forEach(outcomeType => {
      if (outcomeType.clarifier) {
        storyIds.add(outcomeType.clarifier);
      }
      // Also check subTypes
      if (outcomeType.subTypes) {
        outcomeType.subTypes.forEach(subType => {
          if (subType.clarifier) {
            storyIds.add(subType.clarifier);
          }
        });
      }
    });
    
    // Load each story
    storyIds.forEach(storyId => {
      if (!this.storyCache.has(storyId)) {
        this.loadStoryForOutcomeType(storyId);
      }
    });
  }

  onSelectOutcomeType(outcomeType: OutcomeType) {
    // If outcomeType has subTypes, don't select the parent - subTypes will be selectable
    if (outcomeType.subTypes && outcomeType.subTypes.length > 0) {
      // Don't select parent when it has subTypes
      return;
    }
    this.selectedOutcomeType = outcomeType;
    
    // If outcomeType has a clarifier (storyId), get the story from cache
    this.selectClarifier(outcomeType);
  }

  private selectClarifier(outcomeType: OutcomeType) {
    if (outcomeType.clarifier) {
      const cached = this.storyCache.get(outcomeType.clarifier);
      this.selectedStory = cached || null;
      if (!cached) {
        this.loadStoryForOutcomeType(outcomeType.clarifier);
      }
    } else {
      this.selectedStory = null;
    }
  }

  private loadStoryForOutcomeType(storyId: string) {
    this.gameService.getStoryByStoryId(this.gameCode, storyId).subscribe({
      next: (response: any) => {
        if (response && response.responseBody && response.responseBody.length > 0) {
          const story = response.responseBody[0];
          this.storyCache.set(storyId, story);
          
          // Update selectedStory if this matches what is currently focused
          const activeClarifier = this.focusedTrait?.clarifier || this.selectedOutcomeType?.clarifier;
          if (activeClarifier === storyId) {
            this.selectedStory = story;
          }
        }
      },
      error: (error) => {
        console.error('Error loading story:', error);
      }
    });
  }

  onSelectSubType(parentOutcomeType: OutcomeType, subType: OutcomeType) {
    // Set selectedOutcomeType to the parent with a single subType array containing the selected subType
    const clarifier = subType.clarifier || parentOutcomeType.clarifier || '';
    this.selectedParentOutcomeType = parentOutcomeType; // Store the parent for reference
    this.selectedOutcomeType = {
      id: parentOutcomeType.id,
      label: parentOutcomeType.label,
      headers: parentOutcomeType.headers,
      clarifier: clarifier,
      subTypes: [subType]
    };
    if (clarifier) {
      this.selectedStory = this.storyCache.get(clarifier) || null;
    } else {
      this.selectedStory = null;
    }
  }

  onSelectEpilogueOutcomeType(outcomeType: OutcomeType, subType: OutcomeType) {
    this.selectedOutcomeType = {
      id: outcomeType.id,
      label: outcomeType.label,
      clarifier: subType.subTypes?.[0]?.id ?? '',
      subTypes: [subType]
    };
  }

  isWriteEpiloguesPhase(): boolean {
    return this.gameState === GameState.WRITE_EPILOGUES;
  }

  hasDeepSubTypes(outcomeType: OutcomeType): boolean {
    return !!(outcomeType.subTypes && outcomeType.subTypes.length > 0 &&
      outcomeType.subTypes[0] &&
      outcomeType.subTypes[0].subTypes && outcomeType.subTypes[0].subTypes.length > 0);
  }

  getEpiloguePlayer(outcomeTypeId: string): Player | null {
    return this.epiloguePlayerCache[outcomeTypeId] ?? null;
  }

  private loadAssignedPlayer(assignedPlayerId: string | undefined) {
    if (!assignedPlayerId || assignedPlayerId === this.player.authorId) {
      this.assignedPlayerLoaded.emit(this.player);
      return;
    }
    const cached = this.epiloguePlayerCache[assignedPlayerId];
    if (cached) {
      this.assignedPlayerLoaded.emit(cached);
      return;
    }
    const requestedGameState = this.gameState;
    this.gameService.getPlayerByAuthorId(this.gameCode, assignedPlayerId).subscribe({
      next: (assignedPlayer) => {
        this.epiloguePlayerCache = { ...this.epiloguePlayerCache, [assignedPlayerId]: assignedPlayer };
        if (this.gameState === requestedGameState) {
          this.assignedPlayerLoaded.emit(assignedPlayer);
        }
      },
      error: (error) => {
        console.error('Error loading assigned player:', error);
        this.assignedPlayerLoaded.emit(this.player);
      }
    });
  }

  private loadEpiloguePlayers(outcomeTypes: OutcomeType[]) {
    outcomeTypes.forEach(outcomeType => {
      if (!this.epiloguePlayerCache[outcomeType.id]) {
        this.gameService.getPlayerByAuthorId(this.gameCode, outcomeType.id).subscribe({
          next: (player) => { this.epiloguePlayerCache = { ...this.epiloguePlayerCache, [outcomeType.id]: player }; },
          error: (error) => { console.error('Error loading epilogue player:', error); }
        });
      }
    });
  }

  isDefiningTraitsPhase(): boolean {
    return this.gameState === GameState.DEFINING_TRAITS_VOTING;
  }

  getSelectedOutcomeLabel(): string {
    if (!this.selectedOutcomeType) return '';
    if (this.isWriteEpiloguesPhase()) {
      const parts: string[] = (this.selectedParentOutcomeType?.subTypes ?? [])
        .map(st => st.label)
        .filter(Boolean);
      const destinyTrait = this.getDestinyTraits(
        this.getEpiloguePlayer(this.availableOutcomeTypes[0]?.id ?? '')
      ).at(0);
      const destinyLabel = (this.destinyAchieved ? 'destiny achieved: ' : 'destiny not achieved: ')
        + (destinyTrait?.traitLabel ?? '');
      parts.push(destinyLabel);
      return parts.join(', ');
    }
    return this.selectedOutcomeType.subTypes && this.selectedOutcomeType.subTypes.length > 0
      ? this.selectedOutcomeType.subTypes[0].label
      : this.selectedOutcomeType.label;
  }

  getOutcomeTypesPanelTitle(): string {
    if (this.isWriteEpiloguesPhase()) {
      return 'Take everything into account';
    }

    if (this.isChooseMode) {
      return 'Choose from the options below';
    }

    return (this.availableOutcomeTypes.length === 1 
      && (!this.availableOutcomeTypes[0].subTypes 
      || this.availableOutcomeTypes[0].subTypes.length <= 1)
      ? 'Iterate on this prompt' : 'Select one to write about');
  }

  getOutcomeTypesPanelSubtitle(): string {
    if (this.isWriteEpiloguesPhase()) {
      return 'Select for more information';
    }

    if (this.isChooseMode) {
      return 'Make one of each selection';
    }

    return '';
  }

  getDestinyTraits(player: Player | null): Trait[] {
    return player?.traits?.filter(t => t.traitType?.name === 'Destiny') ?? [];
  }

  onSelectDefiningTrait(trait: OutcomeType) {
    this.focusedTrait = trait;
    this.selectedDefiningTrait = trait;
    if (this.selectedPriceTrait?.id === trait.id) {
      this.selectedPriceTrait = null;
    }
    this.updateDefiningTraitSelection();
  }

  onSelectPriceTrait(trait: OutcomeType) {
    this.focusedTrait = trait;
    this.selectedPriceTrait = trait;
    if (this.selectedDefiningTrait?.id === trait.id) {
      this.selectedDefiningTrait = null;
    }
    this.updateDefiningTraitSelection();
  }

  private updateDefiningTraitSelection() {
    if (this.selectedDefiningTrait) {
      this.selectedOutcomeType = {
        ...this.selectedDefiningTrait,
        subTypes: this.selectedPriceTrait ? [this.selectedPriceTrait] : []
      };
    }

    if (this.focusedTrait) {
      this.selectClarifier(this.focusedTrait);
    }
  }

  isStoryDisplayActive(outcomeType: OutcomeType): boolean {
    if (this.isDefiningTraitsPhase()) {
      return this.focusedTrait?.id === outcomeType.id;
    }
    return this.selectedOutcomeType?.id === outcomeType.id ||
      (!!outcomeType.subTypes && outcomeType.subTypes.length > 0 &&
       this.selectedOutcomeType?.id === outcomeType.subTypes[0]?.id);
  }

  private updatePhaseInfoFromInput() {
    if (!this.phaseInfo) {
      // Fallback to default values if phaseInfo is not provided
      this.phaseQuestion = 'Collaborative Writing';
      this.phaseInstructions = 'Work together to build your story!';
      this.collaborativeMode = CollaborativeMode.SHARE_TEXT;
      this.collaborativeModeInstructions = 'Look to your device and don\'t worry about thinking too hard about what you say. Your friends will help!';
      this.isSimpleMode = false;
      this.isCollaborativeMode = true;
      return;
    }
    
    this.phaseQuestion = this.phaseInfo.phaseQuestion;
    this.phaseInstructions = this.phaseInfo.phaseInstructions;
    this.collaborativeMode = this.phaseInfo.collaborativeMode;
    this.collaborativeModeInstructions = this.phaseInfo.collaborativeModeInstructions;
    
    // Set backward compatibility flags
    this.isSimpleMode = this.phaseInfo.collaborativeMode === CollaborativeMode.RAPID_FIRE;
    this.isCollaborativeMode = this.phaseInfo.collaborativeMode === CollaborativeMode.SHARE_TEXT;
    this.isChooseMode = this.phaseInfo.collaborativeMode === CollaborativeMode.CHOOSE;
  }

  getCollaborativeModeLabel(): string {
    if (this.collaborativeMode === CollaborativeMode.RAPID_FIRE) {
      return 'Rapid Fire';
    } else if (this.collaborativeMode === CollaborativeMode.SHARE_TEXT) {
      return 'Collaborative Mode';
    } else if (this.collaborativeMode === CollaborativeMode.CHOOSE) {
      return 'Choose';
    }
    return '';
  }

  isStoryWritingPhase(): boolean {
    return this.collaborativeMode === CollaborativeMode.SHARE_TEXT && !this.isWriteEpiloguesPhase();
  }

  /**
   * Picks up a submission this player already made in the current phase and round (e.g. before a
   * reload) from activeGameStateSession.submittedPlayers, which the backend records on submit.
   * A submission made from this screen sets hasSubmitted itself in onSubmitNewText.
   */
  private syncSubmittedFromSession() {
    const phaseId = this.phaseInfo?.phaseId?.toString();
    if (this.hasSubmitted || !phaseId || !this.player?.authorId) return;
    if (!hasSubmittedInPhase(this.activeGameStateSession, phaseId, this.roundNumber, this.player.authorId)) return;

    this.hasSubmitted = true;
    this.showNewSubmission = false;
    // In collaborative mode the player moves on to adding to others' submissions; a submit from this
    // screen (isLoading) loads those itself
    if (!this.isSimpleMode && !this.isLoading) {
      this.updateAvailableSubmissions();
    }
  }

  // usePhasesData: called because the Firestore listener saw this phase's submissions change
  private updateAvailableSubmissions(usePhasesData: boolean = false, showNewSubmissions: boolean = false) {
    if (usePhasesData) {
      const phaseId = this.phaseInfo?.phaseId?.toString();
      const phase = phaseId ? this.collaborativeTextPhases?.[phaseId] : null;
      if (!phase || !phase.submissions) return;

      if (!this.hasSubmitted && !this.contributionPhaseActive) {
        return;
      }
    }

    // Calculate how many submissions we need (2 - current count)
    const currentCount = this.availableSubmissions.length;
    const requestedCount = Math.max(0, 2 - currentCount);
    
    // Get submissions available to this player (with distribution logic)
    this.gameService.getAvailableSubmissionsForPlayer(this.gameCode, this.player.authorId, requestedCount, showNewSubmissions).subscribe({
      next: (submissions) => {
        this.mergeNewSubmissions(submissions);
        if (this.activeRepercussion != null) {
          this.onRepercussionChange(this.activeRepercussion); // Trigger update to check if companion repercussion should be shown for the newly selected submission
        }
      },
      error: (error) => {
        console.error('Error getting available submissions:', error);
      }
    });
  }



  private mergeNewSubmissions(newSubmissions: TextSubmission[]) {
    // Create a map of existing submissions by ID for quick lookup
    const existingSubmissionsMap = new Map(
      this.availableSubmissions.map(submission => [submission.submissionId, submission])
    );
    
    // Find submissions that are not already in our list
    const newSubmissionsToAdd = newSubmissions.filter(submission => 
      !existingSubmissionsMap.has(submission.submissionId)
    );
    
    // Add new submissions to the existing list
    this.availableSubmissions = [...this.availableSubmissions, ...newSubmissionsToAdd];
    
    // Limit to 2 submissions maximum
    if (this.availableSubmissions.length >= 2) {
      this.availableSubmissions = this.availableSubmissions.slice(0, 2);
      this.maximumSubmissionsReached = true;
      console.log('Maximum submissions reached', this.maximumSubmissionsReached);
    }
    
    console.log(`Added ${newSubmissionsToAdd.length} new submissions. Showing ${this.availableSubmissions.length} total submissions (limited to 2)`);
  }

  private loadPlayerOutcomeType() {
    this.gameService.getOutcomeTypeForPlayer(this.gameCode, this.player.authorId).subscribe({
      next: (outcomeType) => {
        this.playerOutcomeType = outcomeType;
        console.log('Player outcome type:', outcomeType);
      },
      error: (error) => {
        console.error('Error loading player outcome type:', error);
      }
    });
  }

  private loadPlayerRepercussionTypes() {
    if (!this.player.authorId) return;
    this.gameService.getPlayerRepercussionTypes(this.gameCode, this.player.authorId).subscribe({
      next: (types) => { this.playerRepercussionTypes = types; },
      error: (error) => { console.error('Error loading repercussion types:', error); }
    });
  }

  onRepercussionChange(repercussion: Repercussion | null) {
    this.activeRepercussion = repercussion;
    this.companionRepercussionOn = this.player.playerClass?.repercussionTypes?.some((repercussionType) => repercussionType === 'COMPANION') || false;
    if (this.companionRepercussionOn && this.activeRepercussion != null && this.selectedSubmission) {
      const storyId = this.gameState === GameState.WHAT_HAPPENS_HERE
        ? this.selectedSubmission.outcomeTypeWithLabel?.subTypes?.[0]?.clarifier
        : this.selectedSubmission.outcomeTypeWithLabel?.id;
      if (storyId) {
        if (this.storyCache.has(storyId)) {
          this.companionStory = this.storyCache.get(storyId) ?? null;
        } else {
          this.gameService.getStoryByStoryId(this.gameCode, storyId).subscribe({
            next: (storyResponseBody: any) => {
              const story = (storyResponseBody?.responseBody?.[0] ?? storyResponseBody?.story ?? storyResponseBody) as Story;
              this.storyCache.set(storyId, story);
              this.companionStory = story;
            }
          });
        }
        if (this.activeRepercussion && this.companionStory?.encounterLabel?.encounterLabel) {
          this.activeRepercussion.repercussionSubmission = this.companionStory.encounterLabel.encounterLabel;
        }
      }
    } else {
      this.companionStory = null;
      if (this.companionRepercussionOn && this.activeRepercussion) {
        this.activeRepercussion.repercussionSubmission = '';
      }
    }
  }

  onRepercussionValidityChange(isValid: boolean) {
    this.repercussionToggleValid = isValid;
  }

  onRepercussionReplacesAdditionText(repercussionTextOn: boolean) {
    this.repercussionTextOn = repercussionTextOn;
  }

  isWhatAreWeCapableOfPhase(): boolean {
    return this.gameState === GameState.WHAT_ARE_WE_CAPABLE_OF;
  }

  private isGameInCollaborativeTextPhase(): boolean {
    return this.phaseInfo?.phaseType === PhaseType.SUBMISSION;
  }

  getWordLimit(): number {
    return this.phaseInfo?.collaborativePhaseTypeInstructions?.wordLimit
      ?? (this.isSimpleMode ? 6 : 30);
  }

  getWordCount(text: string | null | undefined): number {
    const trimmed = text?.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }

  /**
   * Hard-caps a text input at the phase's word limit (the word-count equivalent of maxlength):
   * anything past the last allowed word, including pasted text, is dropped as the player types.
   */
  enforceWordLimit(control: FormControl<string | null>) {
    const value = control.value ?? '';
    const limit = this.getWordLimit();
    if (limit < 1 || this.getWordCount(value) <= limit) return;
    const withinLimit = value.match(new RegExp(`^\\s*(?:\\S+\\s+){${limit - 1}}\\S+`));
    control.setValue(withinLimit ? withinLimit[0] : value);
  }

  // Helper methods for simple mode
  getSimpleModeLabel(): string {
    switch (this.gameState) {
      case GameState.WHAT_DO_WE_FEAR:
        return 'Your fear (short phrase)';
      case GameState.WHAT_ARE_WE_CAPABLE_OF:
        return 'Your capability (short phrase)';
      default:
        return 'Your submission';
    }
  }

  getSimpleModePlaceholder(): string {
    switch (this.gameState) {
      case GameState.WHAT_DO_WE_FEAR:
        return 'e.g., The Shadow King, The Corporate Overlords, The AI...';
      case GameState.WHAT_ARE_WE_CAPABLE_OF:
        return 'e.g., Stealth, Leadership, Magic, Technology...';
      default:
        return 'Enter your submission...';
    }
  }

  getSubmitButtonText(): string {
    if (this.doneForCountdown) {
      return 'Others are finishing up!';
    }
    if (!this.isCountdownActive()
      && !this.activePlayerSession?.startTimer && !this.activePlayerSession?.contributionPhaseActive) {
      return 'Start Timer to Begin';
    }
    const suffix = this.getCountdownSuffix();
    switch (this.gameState) {
      case GameState.WHAT_DO_WE_FEAR:
        return 'Submit Fear' + suffix;
      case GameState.WHAT_ARE_WE_CAPABLE_OF:
        return 'Submit Capability' + suffix;
      default:
        return 'Submit' + suffix;
    }
  }

  getSimpleModeSubmittedTitle(): string {
    switch (this.gameState) {
      case GameState.WHAT_DO_WE_FEAR:
        return 'Your fear has been submitted!';
      case GameState.WHAT_ARE_WE_CAPABLE_OF:
        return 'Your capability has been submitted!';
      default:
        return 'Your submission has been submitted!';
    }
  }

  getSimpleModeSubmittedMessage(): string {
    switch (this.gameState) {
      case GameState.WHAT_DO_WE_FEAR:
        return 'Wait for other players to submit their ideas, then we\'ll vote on them.';
      case GameState.WHAT_ARE_WE_CAPABLE_OF:
        return 'Wait for other players to submit their capabilities, then we\'ll vote on them.';
      default:
        return 'Wait for other players to submit their ideas, then we\'ll vote on them.';
    }
  }

  private hasSubmissionsChanged(currentSubmissions: TextSubmission[]): boolean {
    // If we don't have previous submissions, this is a change
    if (this.lastKnownSubmissions.length === 0) {
      this.lastKnownSubmissions = [...currentSubmissions];
      return currentSubmissions.length > 0;
    }
    
    // Check if the number of submissions changed
    if (this.lastKnownSubmissions.length !== currentSubmissions.length) {
      this.lastKnownSubmissions = [...currentSubmissions];
      return true;
    }
    
    // Check if any submission IDs have changed (new submissions added)
    const currentIds = currentSubmissions.map(s => s.submissionId).sort();
    const lastIds = this.lastKnownSubmissions.map(s => s.submissionId).sort();
    
    const hasNewSubmissions = !currentIds.every((id, index) => id === lastIds[index]);
    
    if (hasNewSubmissions) {
      this.lastKnownSubmissions = [...currentSubmissions];
      return true;
    }
    
    // No changes detected
    return false;
  }

  onSubmitNewText(onComplete?: () => void) {
    // DEFINING_TRAITS_VOTING: bypass textarea, require both trait selections
    if (this.isDefiningTraitsPhase()) {
      if (!this.selectedDefiningTrait || !this.selectedPriceTrait) {
        onComplete?.();
        return;
      }
      this.newTextControl.setValue(this.selectedDefiningTrait.label || 'selected');
    }

    if (this.newTextControl.invalid || !this.newTextControl.value) {
      onComplete?.();
      return;
    }

    // In streamlined mode, require outcomeType selection if available
    if (this.availableOutcomeTypes.length > 0 && !this.selectedOutcomeType) {
      onComplete?.();
      return;
    }

    // In streamlined mode, use selected outcomeType if available
    const outcomeType: OutcomeType | null = this.selectedOutcomeType
      ? this.selectedOutcomeType
      : null;

    // If selectedOutcomeType has subTypes, use the first subType's id as the outcomeType
    // but keep the full parent structure in outcomeTypeWithLabel
    const outcomeTypeId = outcomeType?.subTypes && outcomeType.subTypes.length > 0
      ? outcomeType.subTypes[0].id
      : outcomeType?.id;

      if (this.isWriteEpiloguesPhase()) {
        
      }

    const textAddition: TextAddition = this.buildTextAddition(outcomeTypeId);

    this.isLoading = true;
    this.gameService.submitTextAddition(this.gameCode, textAddition).subscribe({
      next: () => {
        this.hasSubmitted = true;
        this.showNewSubmission = false;
        this.newTextControl.reset();
        this.selectedOutcomeType = this.isSimpleMode ? this.selectedOutcomeType : null; // Clear selection after submission in collaborative mode
        this.availableSubmissions = [];
        this.maximumSubmissionsReached = false;
        this.updateAvailableSubmissions(false, true); // true = show new submissions immediately
        this.isLoading = false;
        // if (this.isSimpleMode) {
        //   this.loadOutcomeTypes();
        // }
        this.checkDoneAfterCountdownSubmit();
        onComplete?.();
      },
      error: (error) => {
        console.error('Error submitting new text:', error);
        this.isLoading = false;
        onComplete?.();
      }
    });
  }

  private buildTextAddition(outcomeTypeId: string | undefined): TextAddition {

    if (this.isWriteEpiloguesPhase()) {
      if (this.selectedOutcomeType && this.selectedOutcomeType.subTypes && this.selectedOutcomeType.subTypes.length > 0) {
        this.selectedOutcomeType = this.buildEpilogueSelectedOutcomeType(this.selectedOutcomeType);
      }
    }

    return {
      additionId: '',
      authorId: this.player.authorId,
      addedText: this.newTextControl.value?.trim() ?? '',
      submissionId: null, // This indicates a new submission
      outcomeType: outcomeTypeId,
      outcomeTypeWithLabel: this.selectedOutcomeType ? this.selectedOutcomeType : undefined
    };
  }

  private buildEpilogueSelectedOutcomeType(selectedOutcomeType: OutcomeType): OutcomeType {
    if (!selectedOutcomeType.headers) {
      selectedOutcomeType.headers = [];
    }

    // set outcomeTypeWithLabel subTypes to the headers on outcomeTypeWithLabel in a for loop, if subTypes exist
    if (this.selectedParentOutcomeType?.subTypes) {
      for (let i = 0; i < this.selectedParentOutcomeType.subTypes.length; i++) {
        const header: Header = {
          label: this.selectedParentOutcomeType.subTypes[i].label || '',
          color: '#0288d1'
        };

        selectedOutcomeType.headers[i] = header;
      }
    }

    const destinyOutcomeLabel = this.destinyAchieved ? 'destiny achieved: ' : 'destiny not achieved: ';
    const destinyTrait: Trait | undefined = this.getDestinyTraits(this.getEpiloguePlayer(this.availableOutcomeTypes[0].id)).at(0);

    selectedOutcomeType.headers.push(
      {
        label: destinyOutcomeLabel + (destinyTrait?.traitLabel || ''),
        color: destinyTrait?.traitType.color || ''
      }
    );
    selectedOutcomeType.subTypes = [];

    return selectedOutcomeType;
  }

  onSelectSubmission(submission: TextSubmission) {
    this.selectedSubmission = submission;
    if (this.activeRepercussion != null) {
      this.onRepercussionChange(this.activeRepercussion); // Trigger update to check if companion repercussion should be shown for the newly selected submission
    }
  }

  onAddToSubmission(onComplete?: () => void) {
    if (!this.selectedSubmission) {
      onComplete?.();
      return;
    }

    let addedText: string;
    if (this.repercussionTextOn) {
      addedText = '';
    } else {
      if (this.additionTextControl.invalid || !this.additionTextControl.value) {
        onComplete?.();
        return;
      }
      addedText = this.additionTextControl.value.trim();
    }

    const textAddition: TextAddition = {
      additionId: '',
      authorId: this.player.authorId,
      addedText,
      submissionId: this.selectedSubmission.submissionId,
      repercussion: this.activeRepercussion ?? undefined,
    };

    this.isLoading = true;
    this.gameService.submitTextAddition(this.gameCode, textAddition).subscribe({
      next: () => {
        this.maximumSubmissionsReached = false;
        this.additionTextControl.reset();
        this.selectedSubmission = null;
        this.availableSubmissions = [];
        this.repercussionTextOn = false;  

        this.updateAvailableSubmissions(false, true); // true = show new submissions immediately
        this.isLoading = false;
        this.checkDoneAfterCountdownSubmit();
        onComplete?.();
      },
      error: (error) => {
        console.error('Error adding to submission:', error);
        this.isLoading = false;
        onComplete?.();
      }
    });
  }

  getSubmissionPreview(submission: TextSubmission): string {
    return submission.currentText;
  }

  getSubmissionAuthor(submission: TextSubmission): string {
    // In a real app, you might want to look up the actual player name
    return `Player ${submission.authorId}`;
  }

  // Helper methods for WHAT_WILL_BECOME_OF_US phase
  isWhatWillBecomeOfUsPhase(): boolean {
    return this.gameState === GameState.WHAT_WILL_BECOME_OF_US;
  }

  isPlayerSubmission(submission: TextSubmission): boolean {
    return submission.authorId === this.player.authorId;
  }

  getOutcomeTypeLabel(submission: TextSubmission): string {
    const entityName = 'the Entity';
    if (!submission.outcomeType || !submission.outcomeTypeWithLabel) return '';
    switch (submission.outcomeType) {
      case 'success':
        return `IMPRESSED ${entityName} ending`;
      case 'neutral':
        return `FAILED ${entityName} ending`;
      case 'failure':
        return `DESTROYED ${entityName} ending`;
      default:
        // If subTypes are present, return the first subType.label
        if (submission.outcomeTypeWithLabel?.subTypes && submission.outcomeTypeWithLabel.subTypes.length > 0) {
          return submission.outcomeTypeWithLabel.subTypes[0].label || '';
        }
        // Otherwise, return outcomeTypeWithLabel.label if present
        return submission.outcomeTypeWithLabel?.label !== undefined ? submission.outcomeTypeWithLabel.label : 
          submission.outcomeType === this.playerOutcomeType?.id ? this.playerOutcomeType?.label : '';
    }
  }

  getOutcomeTypeMessage(outcomeType: string | undefined): string {
    if (!outcomeType) return '';
    const entityName = 'the Entity';
    switch (outcomeType) {
      case 'success':
        return `IMPRESSED ${entityName}`;
      case 'neutral':
        return `FAILED ${entityName}`;
      case 'failure':
        return `DESTROYED ${entityName}`;
      default:
        return outcomeType;
    }
  }

  getRepercussionsForOutcomeType(outcomeType: OutcomeType): Repercussion[] {
    if (!outcomeType.clarifier) return [];
    const story = this.storyCache.get(outcomeType.clarifier);
    return story?.repercussions ?? [];
  }

  getSubmissionRepercussions(submission: TextSubmission): Repercussion[] {
    return submission.additions
      .filter(a => a.repercussion != null)
      .map(a => a.repercussion!);
  }

getOutcomeTypeClass(outcomeType: string | undefined): string {
    if (!outcomeType) return '';

    if (outcomeType !== 'success' && outcomeType !== 'neutral' && outcomeType !== 'failure') {
      return 'outcome-success';
    }

    return `outcome-${outcomeType}`;
  }
}

