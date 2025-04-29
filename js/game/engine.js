import { CONFIG } from '../config/constants.js';
import { GameCard } from './GameCard.js';
// Import ability handlers
import { applyOnPlayEffects, applyAuraEffects, applyOnDeathEffects } from './mechanics/abilities.js'; 
// import { CombatResolver } from './mechanics/combat.js'; // Will be used later
// import { OpponentAI } from './opponentAI.js'; // Will be used later

export class GameEngine {
    constructor(projects, uiManager = null) { // Inject UIManager later
        this.allProjects = projects.filter(p => p.category); // Require category for stats
        this.uiManager = uiManager; // Store UIManager reference

        // Player State
        this.deck = [];
        this.hand = [];
        this.board = [];
        this.discardPile = [];
        this.sanity = CONFIG.GAME.STARTING_SANITY;
        this.patience = CONFIG.GAME.STARTING_PATIENCE;
        this.maxPatience = CONFIG.GAME.STARTING_PATIENCE; // Starts at 1, increases
        this.score = 0;

        // Opponent State
        this.opponentDeck = [];
        this.opponentHand = [];
        this.opponentBoard = [];
        this.opponentDiscardPile = [];
        this.opponentPatience = CONFIG.GAME.STARTING_PATIENCE;
        this.opponentMaxPatience = CONFIG.GAME.STARTING_PATIENCE;
        // this.opponentAI = new OpponentAI(this); // Initialize AI later

        // Game State
        this.turn = 1;
        this.isPlayerTurn = true;
        this.gameOver = false;
        // this.combatResolver = new CombatResolver(this, this.uiManager); // Initialize later
    }

    startGame() {
        console.log("Starting new game...");
        // Reset Player State
        this.sanity = CONFIG.GAME.STARTING_SANITY;
        this.patience = CONFIG.GAME.STARTING_PATIENCE;
        this.maxPatience = CONFIG.GAME.STARTING_PATIENCE;
        this.score = 0;
        this.hand = [];
        this.board = [];
        this.discardPile = [];
        this.createDeck();
        this.shuffleDeck(this.deck);
        this.drawStartingHand();

        // Reset Opponent State
        this.opponentPatience = CONFIG.GAME.STARTING_PATIENCE;
        this.opponentMaxPatience = CONFIG.GAME.STARTING_PATIENCE;
        this.opponentHand = [];
        this.opponentBoard = [];
        this.opponentDiscardPile = [];
        this.createOpponentDeck(); // Use separate method for potential different deck logic
        this.shuffleDeck(this.opponentDeck);
        this.drawOpponentStartingHand();

        // Reset Game State
        this.turn = 1;
        this.isPlayerTurn = true; // Player goes first
        this.gameOver = false;

        console.log("Game Ready. Player Turn 1.");
        // Initial UI Update (will be called from Gameplay.js)
    }

    createDeck() {
        this.deck = [];
        const deckSize = CONFIG.GAME.STARTING_DECK_SIZE;
        const availableProjects = [...this.allProjects]; // Use filtered projects

        if (availableProjects.length === 0) {
            console.error("No valid projects with categories found to create a deck!");
            return;
        }

        // Fill the deck, repeating projects if necessary
        while (this.deck.length < deckSize) {
            const project = availableProjects[this.deck.length % availableProjects.length];
            // Create a *new* GameCard instance for each card in the deck
            this.deck.push(new GameCard(project));
        }
        console.log(`Player deck created with ${this.deck.length} cards.`);
    }

    // Opponent might have a different deck strategy later
    createOpponentDeck() {
        this.opponentDeck = [];
        const deckSize = CONFIG.GAME.STARTING_DECK_SIZE;
        const availableProjects = [...this.allProjects]; // For now, use the same pool

        if (availableProjects.length === 0) {
            console.error("No valid projects with categories found to create opponent deck!");
            return;
        }

        while (this.opponentDeck.length < deckSize) {
            const project = availableProjects[this.opponentDeck.length % availableProjects.length];
             // Create a *new* GameCard instance for each card in the deck
            this.opponentDeck.push(new GameCard(project));
        }
         console.log(`Opponent deck created with ${this.opponentDeck.length} cards.`);
    }


    shuffleDeck(deck) {
        // Fisher-Yates shuffle
        for (let i = deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [deck[i], deck[j]] = [deck[j], deck[i]];
        }
    }

    drawStartingHand() {
        // Draw starting hand (e.g., 3 cards)
        for (let i = 0; i < 3; i++) {
            this.drawCard(this.hand, this.deck, this.discardPile);
        }
        console.log(`Player starting hand drawn: ${this.hand.length} cards.`);
    }

     drawOpponentStartingHand() {
        for (let i = 0; i < 3; i++) {
            this.drawCard(this.opponentHand, this.opponentDeck, this.opponentDiscardPile);
        }
        console.log(`Opponent starting hand drawn: ${this.opponentHand.length} cards.`);
    }

    // Generic draw card function
    drawCard(hand, deck, discard) {
        if (hand.length >= CONFIG.GAME.MAX_HAND_CARDS) {
            // Hand is full, discard the drawn card (if deck not empty)
            if (deck.length > 0) {
                const discardedCard = deck.pop();
                discard.push(discardedCard);
                console.log("Hand full, card discarded.");
                // Add fatigue damage if drawing from empty deck? Maybe later.
                return null; // Indicate no card added to hand
            }
            return null; // Hand full, deck empty
        }

        if (deck.length === 0) {
            // Deck empty, maybe shuffle discard pile into deck later? For now, just can't draw.
             console.log("Deck empty, cannot draw.");
            // Fatigue damage could be implemented here: this.takeDamage(1);
            return null; // Indicate no card drawn
        }

        const card = deck.pop();
        hand.push(card);
        return card; // Return the drawn card
    }

    // Player action
    playerDrawCard() {
        if (!this.isPlayerTurn || this.gameOver) return false;
        const drawnCard = this.drawCard(this.hand, this.deck, this.discardPile);
        if (drawnCard) {
             console.log(`Player drew: ${drawnCard.project.title}`);
             // UI Update needed via Gameplay.js
             return true;
        }
        return false;
    }

    // Player action
    playCard(cardId) {
        if (!this.isPlayerTurn || this.gameOver) return false;

        const cardIndex = this.hand.findIndex(c => c.id === cardId);
        if (cardIndex === -1) {
            console.error(`Card with ID ${cardId} not found in hand.`);
            return false;
        }

        const cardToPlay = this.hand[cardIndex];

        // Use the GameCard's own check
        if (!cardToPlay.canBePlayed(this.patience)) {
            console.log(`Cannot play ${cardToPlay.project.title}, costs ${cardToPlay.cost}, have ${this.patience} Patience.`);
            // TODO: UI feedback (shake card?) in Gameplay.js
            return false;
        }

        if (this.board.length >= CONFIG.GAME.MAX_BOARD_CARDS) {
             console.log("Board is full, cannot play more cards.");
             // TODO: UI feedback in Gameplay.js
             return false;
        }


        // Remove card from hand
        const playedCard = this.hand.splice(cardIndex, 1)[0];

        // Spend patience
        this.patience -= playedCard.cost;
        console.log(`Player played ${playedCard.project.title}. Patience left: ${this.patience}`);

        // Place card on board
        this.board.push(playedCard);
        // Cards generally cannot attack the turn they are played.
        playedCard.canAttack = false;

        // Apply on-play effects AFTER placing on board
        applyOnPlayEffects(playedCard, this.board, this);

        // Recalculate auras for the entire board after effects resolve
        applyAuraEffects(this.board);
        // If opponent auras exist, they might need updating too
        // applyAuraEffects(this.opponentBoard);

        // UI Update needed for hand, board, patience (handled by Gameplay.js calling updateUI)
        return true;
    }

    // Player action
    endTurn() {
        if (!this.isPlayerTurn || this.gameOver) return;
        console.log("--- Player Ends Turn ---");
        this.isPlayerTurn = false;

        // Player turn end cleanup (if any needed, e.g., "at end of turn" effects)

        // Start Opponent's Turn
        this.startOpponentTurn();
    }

    startOpponentTurn() {
        if (this.gameOver) return;
        console.log(`--- Opponent Turn ${this.turn} Start ---`);

        // 1. Opponent gains patience
        this.opponentMaxPatience = Math.min(this.opponentMaxPatience + CONFIG.GAME.PATIENCE_PER_TURN, CONFIG.GAME.MAX_PATIENCE);
        this.opponentPatience = this.opponentMaxPatience;
        console.log(`Opponent Patience: ${this.opponentPatience}/${this.opponentMaxPatience}`);

        // 2. Opponent draws a card
        const drawnCard = this.drawCard(this.opponentHand, this.opponentDeck, this.opponentDiscardPile);
        if(drawnCard) console.log(`Opponent drew a card.`);
        // TODO: Update Opponent UI if hand is visible

        // 3. Reset opponent's board cards (allow them to attack)
        this.opponentBoard.forEach(card => card.resetTurn());

        // 4. Opponent AI plays cards (Placeholder for now)
        console.log("Opponent AI thinking...");
        // await this.opponentAI.executeTurn(); // Use await when AI is implemented
        // --- Placeholder AI Action ---
        // Simple logic: Play the first playable card if possible
        const playableCardIndex = this.opponentHand.findIndex(card =>
            card.canBePlayed(this.opponentPatience) && this.opponentBoard.length < CONFIG.GAME.MAX_BOARD_CARDS
        );
        if (playableCardIndex !== -1) {
            const cardToPlay = this.opponentHand[playableCardIndex];
            const playedCard = this.opponentHand.splice(playableCardIndex, 1)[0];
            this.opponentPatience -= playedCard.cost;
            this.opponentBoard.push(playedCard);
            playedCard.canAttack = false; // Can't attack same turn
            console.log(`Opponent played ${playedCard.project.title}`);
            applyOnPlayEffects(playedCard, this.opponentBoard, this);
            applyAuraEffects(this.opponentBoard);
            // TODO: Update opponent UI
        } else {
            console.log("Opponent has no playable cards or board is full.");
        }
         // --- End Placeholder AI Action ---


        // 5. Opponent turn ends -> Combat Phase
        this.startCombatPhase();
    }


    startCombatPhase() {
        if (this.gameOver) return;
        console.log("--- Combat Phase Start ---");
        // Placeholder: Log combat would happen, then start player turn
        console.log("Combat simulation needed here...");
        // TODO: Implement CombatResolver and call it:
        // await this.combatResolver.resolveCombat(); // Use await when implemented

        // --- Placeholder Combat Resolution ---
        // Simulate simple attack if both boards have cards
        if (this.board.length > 0 && this.opponentBoard.length > 0) {
             const playerAttacker = this.board[0]; // Simplistic: first card attacks
             const opponentDefender = this.opponentBoard[0]; // Simplistic: first card defends
             if (playerAttacker.canAttack && !opponentDefender.isStealthed) {
                 console.log(`SIMULATED: ${playerAttacker.project.title} attacks ${opponentDefender.project.title}`);
                 const damageToDefender = playerAttacker.power;
                 const damageToAttacker = opponentDefender.power; // Retaliation
                 opponentDefender.takeDamage(damageToDefender);
                 playerAttacker.takeDamage(damageToAttacker);
                 playerAttacker.attack(); // Mark as attacked

                 // Check for death (very basic cleanup)
                 if (opponentDefender.isDestroyed()) {
                     console.log(`SIMULATED: ${opponentDefender.project.title} destroyed`);
                     applyOnDeathEffects(opponentDefender, this.board, this); // Trigger death effect vs player board
                     this.opponentBoard.shift(); // Remove from board
                     applyAuraEffects(this.opponentBoard); // Update remaining opponent auras
                 }
                 if (playerAttacker.isDestroyed()) {
                     console.log(`SIMULATED: ${playerAttacker.project.title} destroyed`);
                     applyOnDeathEffects(playerAttacker, this.opponentBoard, this); // Trigger death effect vs opponent board
                     this.board.shift(); // Remove from board
                     applyAuraEffects(this.board); // Update remaining player auras
                 }
             }
        }
        // Simulate direct attacks if one side is empty (basic)
        if (this.board.length > 0 && this.opponentBoard.length === 0) {
            let directDamage = this.board.reduce((sum, card) => sum + card.power, 0);
            if (directDamage > 0) {
                 console.log(`SIMULATED: Player direct attack for ${directDamage} score.`);
                 this.addScore(directDamage);
            }
        } else if (this.opponentBoard.length > 0 && this.board.length === 0) {
             let directDamage = this.opponentBoard.reduce((sum, card) => sum + card.power, 0);
             if (directDamage > 0) {
                 console.log(`SIMULATED: Opponent direct attack for ${directDamage} sanity damage.`);
                 this.takeDamage(directDamage);
             }
        }
        // --- End Placeholder Combat Resolution ---


        // After combat simulation:
        this.endCombatPhase();
    }

    endCombatPhase() {
         if (this.gameOver) return;
         console.log("--- Combat Phase End ---");
         // Check for game over AFTER combat resolves damage
         if (this.sanity <= 0) {
             this.handleGameOver(false); // Player lost
             return;
         }
         // Add win condition check if opponent has sanity/HP later

         // Start Player's next turn
         this.startPlayerTurn();
    }


    startPlayerTurn() {
        if (this.gameOver) return;
        this.turn++;
        console.log(`--- Player Turn ${this.turn} Start ---`);


        // 1. Gain patience
        this.maxPatience = Math.min(this.maxPatience + CONFIG.GAME.PATIENCE_PER_TURN, CONFIG.GAME.MAX_PATIENCE);
        this.patience = this.maxPatience;
        console.log(`Player Patience: ${this.patience}/${this.maxPatience}`);

        // 2. Draw a card
        this.playerDrawCard(); // Already logs inside

        // 3. Reset board cards (allow them to attack)
        this.board.forEach(card => card.resetTurn());

        // UI Update needed for resources, hand, board states
    }

    takeDamage(amount) {
        if (this.gameOver) return;
        this.sanity -= amount;
        console.log(`Player took ${amount} damage. Sanity left: ${this.sanity}`);
        // UI Update needed

        if (this.sanity <= 0) {
            this.handleGameOver(false); // Player lost
        }
    }

    healSanity(amount) {
        if (this.gameOver) return;
        this.sanity = Math.min(this.sanity + amount, CONFIG.GAME.STARTING_SANITY);
         console.log(`Player healed ${amount} sanity. Sanity: ${this.sanity}`);
        // UI Update needed
    }

    addScore(amount) {
        if (this.gameOver) return;
        this.score += amount;
         console.log(`Player scored ${amount} points. Total score: ${this.score}`);
        // UI Update needed
    }

    handleGameOver(playerWon) {
        if (this.gameOver) return; // Prevent multiple triggers
        this.gameOver = true;
        this.isPlayerTurn = false; // Stop player actions

        if (playerWon) {
            console.log(`Game Over! Player Wins! Final Score: ${this.score}`);
            alert(`You Won! Final Score: ${this.score}`);
        } else {
            console.log(`Game Over! Player Lost. Final Score: ${this.score}. Survived ${this.turn} turns.`);
            alert(`Game Over! You lost. Final Score: ${this.score}. Survived ${this.turn} turns.`);
        }
        // Potential: Automatically call startGame() or wait for user input?
        // For now, just stop the game flow. Restart button will call startGame().
    }

    // --- Getters for UI ---
    getBoardCards() {
        return [...this.board];
    }

    getHandCards() {
        return [...this.hand];
    }

    getSanity() {
        return this.sanity;
    }

    getPatience() {
        return this.patience;
    }

    getMaxPatience() {
        return this.maxPatience;
    }

     getScore() {
        return this.score;
    }

    getTurn() {
        return this.turn;
    }

    isGameOver() {
        return this.gameOver;
    }
}