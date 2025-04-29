import { CONFIG } from '../config/constants.js';

export class GameState {
    constructor() {
        this.reset();
    }

    reset() {
        this.turn = 1;
        this.isPlayerTurn = true; // Player goes first
        this.gameOver = false;
        this.winner = null; // null, 'player', 'opponent'
    }

    setGameOver(playerWon) {
        if (this.gameOver) return; // Prevent multiple triggers
        this.gameOver = true;
        this.isPlayerTurn = false; // Stop actions
        this.winner = playerWon ? 'player' : 'opponent';
        console.log(`Game Over! Winner: ${this.winner}`);
    }

    incrementTurn() {
        this.turn++;
    }

    setPlayerTurn(isPlayer) {
        this.isPlayerTurn = isPlayer;
    }

    isGameOver() {
        return this.gameOver;
    }

    getTurn() {
        return this.turn;
    }

    isPlayerCurrentTurn() {
        return this.isPlayerTurn;
    }
}

