# Battleground Mechanics Implementation Guide

This document outlines the core mechanics for the Portfolio Battleground game mode.

**Status Key:**
*   ✅ = Implemented & Integrated
*   🟡 = Partially Implemented / Needs Refinement / Needs Integration
*   ⏳ = Planned / Not Yet Implemented
*   ❌ = Deprecated / Removed

## 1. GameCard (`js/game/GameCard.js`) ✅

Represents a project card when used in the game.

**Properties:**

*   ✅ `project`: Original project data

*   **Action:** Define AI logic.
        *   `function opponentTurn(opponentHand, opponentBoard, opponentPatience, gameEngine)`:
            *   Simple Logic: Find the first card in `opponentHand` that costs `<= opponentPatience`.
         
* **Action:**
  *   Add `opponentPatience`, `opponentMaxPatience` properties, initialized like the player's (3/3).
        *   Modify game loop (likely at the *start* of `endTurn` or in a dedicated `processOpponentTurn` phase):
            *   Call `opponentTurn(this.opponentHand, this.opponentBoard, this.opponentPatience, this)`.
            *   Update opponent's patience based on AI actions.
        *   The opponent needs a deck and to draw cards similar to the player. Implement opponent deck creation, shuffling, and drawing in `startGame` and potentially at the start of their turn.