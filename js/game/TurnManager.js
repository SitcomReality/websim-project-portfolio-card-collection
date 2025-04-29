import { GameState } from './GameState.js';
// Placeholder for actual combat resolver
// import { CombatResolver } from './mechanics/combat.js';

// Placeholder combat resolver
class CombatResolverPlaceholder {
    constructor(gameState, player, opponent, uiManager) {
        this.gameState = gameState;
        this.player = player;
        this.opponent = opponent;
        this.uiManager = uiManager;
    }
    async resolveCombat() {
        console.log("--- Combat Phase Start (Placeholder) ---");
        await this.uiManager?.delay(500);
        // Simulate some basic interaction or direct damage if applicable
         if (this.opponent.getBoard().length > 0 && this.player.getBoard().length === 0) {
            let damage = this.opponent.getBoard().reduce((sum, card) => sum + card.power, 0);
            console.log(`SIMULATED: Opponent direct attack for ${damage}`);
            if (this.player.takeDamage(damage)) {
                 this.gameState.setGameOver(false); // Player lost
            }
        } else if (this.player.getBoard().length > 0 && this.opponent.getBoard().length === 0) {
            let score = this.player.getBoard().reduce((sum, card) => sum + card.power, 0);
             console.log(`SIMULATED: Player direct attack for ${score}`);
            this.player.addScore(score);
             // Add win condition here if needed
        } else if (this.player.getBoard().length > 0 && this.opponent.getBoard().length > 0) {
            console.log("SIMULATED: Board vs Board clash (no detailed resolution yet)");
            // Basic: first card attacks first card
             const playerCard = this.player.getBoard()[0];
             const opponentCard = this.opponent.getBoard()[0];
             opponentCard.takeDamage(playerCard.power);
             playerCard.takeDamage(opponentCard.power);
             // Need cleanup logic here
        }

        console.log("--- Combat Phase End (Placeholder) ---");
        await this.uiManager?.delay(500);
    }
}


export class TurnManager {
    constructor(gameState, player, opponent, uiManager) {
        this.gameState = gameState;
        this.player = player;
        this.opponent = opponent;
        this.uiManager = uiManager;
        // Replace placeholder when CombatResolver is ready
        this.combatResolver = new CombatResolverPlaceholder(gameState, player, opponent, uiManager);
    }

    startGame() {
        console.log("TurnManager: Starting game flow.");
        this.gameState.reset();
        // Player and Opponent should have been initialized by GameEngine before this
        // UI update should be triggered by GameEngine after initialization
        console.log(`--- Player Turn ${this.gameState.getTurn()} Start ---`);
        this.player.startTurn(); // Initial turn setup (patience, draw, reset)
        // TODO: Initial UI update needed here or after GameEngine calls startGame
    }

    playerEndTurn() {
        if (!this.gameState.isPlayerCurrentTurn() || this.gameState.isGameOver()) return;
        console.log("--- Player Ends Turn ---");
        this.gameState.setPlayerTurn(false);

        // Player turn end cleanup (if any needed)

        this.startOpponentTurn();
    }

    async startOpponentTurn() {
        if (this.gameState.isGameOver()) return;
        console.log(`--- Opponent Turn ${this.gameState.getTurn()} Start ---`);
        this.opponent.startTurn();
        // TODO: Update UI for opponent resources/draw (if visible)

        // Opponent AI plays cards
        await this.opponent.performTurnActions(this.gameState, this.player, this.combatResolver);

        // Check game over BEFORE combat (e.g., effects that win the game)
        if (this.gameState.isGameOver()) {
            this.handleGameOver();
            return;
        }

        // After opponent actions, start combat phase
        await this.startCombatPhase();
    }


    async startCombatPhase() {
        if (this.gameState.isGameOver()) return;
        // Resolve combat using the combat resolver
        await this.combatResolver.resolveCombat();

        // Check for game over AFTER combat resolves damage
        this.checkGameOverConditions();

        // After combat simulation:
        this.endCombatPhase();
    }

    endCombatPhase() {
         if (this.gameState.isGameOver()) {
             this.handleGameOver();
             return;
         };
         console.log("--- Combat Phase End ---");

         // Start Player's next turn
         this.startNextPlayerTurn();
    }


    startNextPlayerTurn() {
        if (this.gameState.isGameOver()) return;
        this.gameState.incrementTurn();
        this.gameState.setPlayerTurn(true);
        console.log(`--- Player Turn ${this.gameState.getTurn()} Start ---`);

        this.player.startTurn();

        // TODO: UI Update needed for resources, hand, board states
    }

    checkGameOverConditions() {
        if (this.player.getSanity() <= 0) {
            this.gameState.setGameOver(false); // Player lost
        }
        // Add opponent win/loss conditions if they have sanity/HP
        // Add turn limit win/loss conditions?
    }

    handleGameOver() {
        // This function might be better placed in GameEngine or handled via events
        console.log("TurnManager detected game over.");
        const winner = this.gameState.winner;
        const score = this.player.getScore();
        const turns = this.gameState.getTurn();
        // TODO: Trigger Game Over UI update via UIManager
        // this.uiManager?.showGameOver(winner, score, turns);
         alert(`Game Over! ${winner === 'player' ? 'You Won!' : 'You Lost.'} Score: ${score}. Turns: ${turns}.`);
    }
}