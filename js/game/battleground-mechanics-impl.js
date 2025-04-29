// Note: This file contains JS snippets previously embedded in battleground-mechanics.md
// They represent illustrative code for the implementation phases.

// --- From Phase 1 ---
// js/game/GameCard.js (Illustrative Constructor Modification)
export class GameCard {
    constructor(project) {
        this.project = project;
        this.id = project.id;
        this.tags = project.tags || [];
        this.category = project.category;

        this.basePower = this.calculateBasePower(this.category);
        this.baseHealth = this.calculateBaseHealth(this.category);
        this.power = this.basePower;
        this.health = this.baseHealth;
        this.maxHealth = this.baseHealth;
        this.cost = this.calculateCost(this.tags);

        // Default values, will be updated by effects
        this.hasShield = false;
        this.isStealthed = false;
        this.canAttack = true; // Assuming cards can attack the turn they are played for now
        this.ability = project.gameAttributes?.ability || ''; // Keep ability text if present
    }

    calculateBasePower(category) {
        // Logic based on category...
        const baseStats = {
            Games: 1, Tools: 2, Motley: 1, Informational: 2
        };
        return baseStats[category] || 1;
    }

    calculateBaseHealth(category) {
        // Logic based on category...
        const baseStats = {
            Games: 1, Tools: 1, Motley: 2, Informational: 2
        };
        return baseStats[category] || 1;
    }

    calculateCost(tags) {
        const defaultCost = 2;
        const tagCost = tags.length;
        return defaultCost + tagCost;
    }

    // ... other methods (takeDamage, attack, buff, resetTurn) will be added/modified in later phases ...
}

// --- From Phase 2 ---
// js/game/mechanics/abilities.js (Illustrative Functions)
export function applyOnPlayEffects(card, friendlyBoard, gameEngine) {
    const tags = card.tags || [];

    // WIP: +1/+1 to random friendly
    if (tags.includes('WIP')) {
        const otherFriendlyCards = friendlyBoard.filter(c => c.id !== card.id);
        if (otherFriendlyCards.length > 0) {
            const target = otherFriendlyCards[Math.floor(Math.random() * otherFriendlyCards.length)];
            target.buff(1, 1);
            // TODO: Need UI update for the target card
        }
    }

    // Complete: Gain Shield
    if (tags.includes('Complete')) {
        card.gainShield(); // Add gainShield method to GameCard
        // TODO: Trigger UI update (add shield indicator)
    }

    // Abandonware: Gain Stealth
    if (tags.includes('Abandonware')) {
        card.gainStealth(); // Add gainStealth method to GameCard
        // TODO: Trigger UI update (add stealth indicator)
    }

    // Recommended: +1 ATK to other friendlies
    if (tags.includes('Recommended')) {
        friendlyBoard.forEach(c => {
            if (c.id !== card.id) {
                c.buff(1, 0);
                // TODO: Need UI update for buffed cards
            }
        });
    }

    // Updated: +1 HP to other friendlies
    if (tags.includes('Updated')) {
         friendlyBoard.forEach(c => {
            if (c.id !== card.id) {
                c.buff(0, 1);
                // TODO: Need UI update for buffed cards
            }
        });
    }

    // Trigger aura updates after playing a card
    applyAuraEffects(friendlyBoard);
    // If opponent auras exist, they might need updating too
    // applyAuraEffects(gameEngine.opponentBoard);
}

export function applyOnDeathEffects(card, enemyBoard, gameEngine) {
    const tags = card.tags || [];

    // Test: Deal damage to random enemy
    if (tags.includes('Test')) {
        const validTargets = enemyBoard.filter(c => !c.isStealthed); // Can't target stealthed
        if (validTargets.length > 0) {
            const target = validTargets[Math.floor(Math.random() * validTargets.length)];
            const damageDealt = card.power; // Use the card's power at time of death
            const targetDestroyed = target.takeDamage(damageDealt);
            // TODO: Need UI update for damage/destruction
            console.log(`${card.project.title} (Test) dealt ${damageDealt} to ${target.project.title}`);
            if (targetDestroyed) {
                 // Handle nested death effects if necessary
                 // Remove target from board visually/logically
            }
        }
    }
}

export function applyAuraEffects(board) {
    // Popular: +1/+1 for each other Popular card
    const popularCards = board.filter(c => c.tags.includes('Popular'));
    const numOtherPopular = popularCards.length -1; // -1 for self

    board.forEach(card => {
        let auraPowerBonus = 0;
        let auraHealthBonus = 0;

        if (card.tags.includes('Popular') && numOtherPopular > 0) {
            auraPowerBonus += numOtherPopular;
            auraHealthBonus += numOtherPopular;
        }

        // Apply other auras here if any

        card.applyAuraBuffs(auraPowerBonus, auraHealthBonus); // Add method to GameCard
        // TODO: Trigger UI update for potentially changed power/health/maxHealth
    });
}

// js/game/GameCard.js (Illustrative Additions for Phase 2)
export class GameCard {
    // ... existing constructor ...
    constructor(project) {
        // ... previous code ...
        this.basePower = this.calculateBasePower(this.category);
        this.baseHealth = this.calculateBaseHealth(this.category);
        this.power = this.basePower;
        this.health = this.baseHealth;
        this.maxHealth = this.baseHealth;
        this.cost = this.calculateCost(this.tags);

        this.auraPowerBonus = 0;
        this.auraHealthBonus = 0;

        this.hasShield = false;
        this.isStealthed = false;
        this.canAttack = true;
        this.ability = project.gameAttributes?.ability || '';
    }
    // ... existing calculation methods ...

    takeDamage(amount) {
        if (this.hasShield) {
            console.log(`${this.project.title} Shield absorbed ${amount} damage.`);
            this.loseShield(); // Shield is consumed
            return false; // Card not destroyed
        }
        if (amount <= 0) return false; // No damage taken

        this.health -= amount;
        console.log(`${this.project.title} took ${amount} damage. Health: ${this.health}`);
        // TODO: Trigger UI update for health change
        return this.health <= 0; // Return true if destroyed
    }

    attack() {
        // Called when this card performs an attack during combat
        if (this.isStealthed) {
            console.log(`${this.project.title} lost Stealth.`);
            this.loseStealth();
        }
        this.canAttack = false; // Mark as having attacked this turn (relevant if combat allows multiple attacks per card)
    }

    buff(powerIncrease, healthIncrease) {
        // Direct, permanent buffs (like from WIP)
        this.basePower += powerIncrease;
        this.baseHealth += healthIncrease;
        this.health += healthIncrease; // Increase current health too
        this.maxHealth += healthIncrease; // Increase max health
        this.recalculateStats(); // Update effective power/health
        console.log(`${this.project.title} buffed to ${this.power}/${this.health}`);
        // TODO: Trigger UI update
    }

    applyAuraBuffs(powerBonus, healthBonus) {
        // Store aura bonuses separately from base stats
        const healthChange = healthBonus - this.auraHealthBonus;
        this.auraPowerBonus = powerBonus;
        this.auraHealthBonus = healthBonus;
        this.health += healthChange; // Adjust current health based on aura change
        this.maxHealth = this.baseHealth + this.auraHealthBonus; // Max health depends on base + aura
        if (this.health > this.maxHealth) this.health = this.maxHealth; // Don't overheal from losing negative aura
        this.recalculateStats();
    }

    recalculateStats() {
        // Effective stats are base + aura
        this.power = this.basePower + this.auraPowerBonus;
        // Health is already adjusted, but ensure it doesn't exceed max
        this.health = Math.min(this.health, this.maxHealth);
        if (this.power < 0) this.power = 0; // Power can't be negative
         // TODO: Trigger UI update for potentially changed power/health/maxHealth
    }

    gainShield() {
        this.hasShield = true;
        // TODO: Trigger UI update (add shield indicator)
    }

    loseShield() {
        this.hasShield = false;
        // TODO: Trigger UI update (remove shield indicator)
    }

    gainStealth() {
        this.isStealthed = true;
         // TODO: Trigger UI update (add stealth indicator)
    }

    loseStealth() {
        this.isStealthed = false;
         // TODO: Trigger UI update (remove stealth indicator)
    }

    resetTurn() {
        // Called at the start of the owner's turn
        this.canAttack = true;
        // Potentially reset other temporary effects here
    }
}

// --- From Phase 4 ---
// js/game/mechanics/combat.js (Illustrative Structure)
import { applyOnDeathEffects, applyAuraEffects } from './abilities.js'; // Assuming abilities are in a separate file

export class CombatResolver {
    constructor(gameEngine, uiManager) {
        this.gameEngine = gameEngine;
        this.uiManager = uiManager; // UIManager handles animations and DOM updates
    }

    async resolveCombat() {
        const playerBoard = this.gameEngine.board;
        const opponentBoard = this.gameEngine.opponentBoard;

        console.log("Starting Combat Phase");
        await this.uiManager.showCombatStart(); // Optional UI cue

        // 1. Determine who attacks first
        let currentPlayerAttacks = playerBoard.length >= opponentBoard.length;
        if (playerBoard.length === opponentBoard.length && playerBoard.length > 0) {
            currentPlayerAttacks = Math.random() < 0.5;
        }
        console.log(`Combat starts. ${currentPlayerAttacks ? 'Player' : 'Opponent'} attacks first.`);

        // 2. Attack Loop
        let combatRound = 1;
        while (playerBoard.length > 0 && opponentBoard.length > 0) {
            console.log(`--- Combat Round ${combatRound} ---`);
            const attackingBoard = currentPlayerAttacks ? playerBoard : opponentBoard;
            const defendingBoard = currentPlayerAttacks ? opponentBoard : playerBoard;
            const attackerName = currentPlayerAttacks ? 'Player' : 'Opponent';

            await this.performAttackTurn(attackingBoard, defendingBoard, attackerName);

            // Check for destroyed cards immediately after an attack resolves
            await this.cleanupBoard(playerBoard, opponentBoard); // Check both boards
            await this.cleanupBoard(opponentBoard, playerBoard);

            // Swap attacker for next turn if combat continues
            if (playerBoard.length > 0 && opponentBoard.length > 0) {
                currentPlayerAttacks = !currentPlayerAttacks;
                combatRound++;
            } else {
                break; // Exit loop if one side is wiped out
            }
             await this.uiManager.delay(500); // Pause between attacks
        }

        console.log("Main combat loop finished.");

        // 3. Direct Attack Phase
        if (playerBoard.length > 0 && opponentBoard.length === 0) {
            console.log("Player performs direct attack.");
            await this.performDirectAttack(playerBoard, false); // Player attacks opponent (score)
        } else if (opponentBoard.length > 0 && playerBoard.length === 0) {
            console.log("Opponent performs direct attack.");
            await this.performDirectAttack(opponentBoard, true); // Opponent attacks player (sanity)
        }

        console.log("Combat Phase Ended");
        await this.uiManager.showCombatEnd(); // Optional UI cue
    }

    async performAttackTurn(attackingBoard, defendingBoard, attackerName) {
        // Select attacker (must be able to attack)
        const possibleAttackers = attackingBoard.filter(c => c.canAttack);
        if (possibleAttackers.length === 0) {
            console.log(`${attackerName} has no cards ready to attack.`);
            return; // Skip turn if no attackers available
        }
        const attacker = possibleAttackers[Math.floor(Math.random() * possibleAttackers.length)];

        // Select defender (cannot be stealthed)
        const possibleDefenders = defendingBoard.filter(c => !c.isStealthed);
        if (possibleDefenders.length === 0) {
            console.log(`${attackerName}'s opponent has no valid targets (all stealthed?).`);
             // In a real game, might attack player directly here, but sticking to spec
            attacker.attack(); // Still consumes the attack action even if no target
            return;
        }
        const defender = possibleDefenders[Math.floor(Math.random() * possibleDefenders.length)];

        console.log(`${attackerName}'s ${attacker.project.title} (${attacker.power}/${attacker.health}) attacks ${defender.project.title} (${defender.power}/${defender.health})`);

        await this.uiManager.animateAttack(attacker, defender); // Visual animation

        // Calculate damage
        const damageToDefender = attacker.power;
        const damageToAttacker = defender.power; // Retaliation damage

        // Apply damage (takeDamage returns true if destroyed)
        defender.takeDamage(damageToDefender);
        attacker.takeDamage(damageToAttacker); // Attacker also takes damage

        // Mark attacker as having acted
        attacker.attack(); // Loses stealth if applicable, marked as cannot attack again this turn if relevant

        // Update UI for stats changes (UIManager handles this internally after animateAttack potentially)
        this.uiManager.updateCardStats(attacker);
        this.uiManager.updateCardStats(defender);
    }

     async cleanupBoard(boardToCheck, opponentBoard) {
        const destroyedCards = [];
        for (let i = boardToCheck.length - 1; i >= 0; i--) {
            const card = boardToCheck[i];
            if (card.health <= 0) {
                console.log(`${card.project.title} was destroyed.`);
                await this.uiManager.animateCardDestroyed(card); // Visual removal
                const destroyedCard = boardToCheck.splice(i, 1)[0]; // Remove from logical board
                destroyedCards.push(destroyedCard);
                this.uiManager.unregisterCardElement(destroyedCard.id); // Remove from UI Manager map
            }
        }

        // Trigger death effects AFTER removing all destroyed cards in this pass
        for (const deadCard of destroyedCards) {
             applyOnDeathEffects(deadCard, opponentBoard, this.gameEngine);
             await this.uiManager.delay(300); // Small delay for effect clarity
        }

        // Re-apply auras if board state changed
        if (destroyedCards.length > 0) {
            applyAuraEffects(boardToCheck); // Update remaining cards on this board
            applyAuraEffects(opponentBoard); // Opponent auras might be affected too
            this.uiManager.updateBoard(boardToCheck); // Refresh UI for stat changes
            this.uiManager.updateBoard(opponentBoard);
        }
    }


    async performDirectAttack(attackingBoard, isOpponentAttacking) {
        let totalDamage = 0;
        attackingBoard.forEach(card => {
            totalDamage += card.power;
        });

        if (totalDamage <= 0) return; // No damage to deal

        await this.uiManager.animateDirectAttack(attackingBoard, isOpponentAttacking);

        if (isOpponentAttacking) {
            console.log(`Opponent deals ${totalDamage} direct damage to Player.`);
            this.gameEngine.takeDamage(totalDamage); // Damage player sanity
            this.uiManager.updateSanity(this.gameEngine.sanity); // Update UI
        } else {
            console.log(`Player deals ${totalDamage} direct damage to Opponent.`);
            this.gameEngine.addScore(totalDamage); // Add to player score
            this.uiManager.updateScore(this.gameEngine.score); // Update UI
        }
    }
}

// --- From Phase 5 ---
// js/game/opponentAI.js (Illustrative Structure)
import { applyOnPlayEffects, applyAuraEffects } from './mechanics/abilities.js';

export class OpponentAI {
    constructor(gameEngine, uiManager) {
        this.gameEngine = gameEngine;
        this.uiManager = uiManager;
    }

    async executeTurn() {
        console.log("--- Opponent Turn Start ---");
        const hand = this.gameEngine.opponentHand;
        const board = this.gameEngine.opponentBoard;
        let patience = this.gameEngine.opponentPatience;
        const maxBoardSize = this.gameEngine.MAX_BOARD_CARDS; // Assuming constant defined in engine

        // Simple AI: Play cheapest playable cards first
        let playedCardThisTurn = false;
        let potentialPlays = hand
            .filter(card => card.cost <= patience && board.length < maxBoardSize)
            .sort((a, b) => a.cost - b.cost); // Sort by cost ascending

        while (potentialPlays.length > 0) {
            const cardToPlay = potentialPlays[0]; // Get the cheapest

            if (cardToPlay.cost <= patience && board.length < maxBoardSize) {
                console.log(`Opponent plays ${cardToPlay.project.title} (Cost: ${cardToPlay.cost})`);

                // Move card from hand to board
                const cardIndex = hand.findIndex(c => c.id === cardToPlay.id);
                const playedCard = hand.splice(cardIndex, 1)[0];
                board.push(playedCard);

                // Deduct cost
                patience -= playedCard.cost;
                this.gameEngine.opponentPatience = patience; // Update engine state

                // Trigger UI update/animation
                await this.uiManager.animateOpponentPlayCard(playedCard); // Requires implementation in UIManager

                // Apply play effects
                applyOnPlayEffects(playedCard, board, this.gameEngine); // Apply effects relative to opponent's board

                 // Update UI after effects
                 this.uiManager.updateBoard(board); // Requires implementation in UIManager
                 this.uiManager.updateOpponentPatience(patience); // Requires implementation in UIManager


                playedCardThisTurn = true;

                // Re-evaluate potential plays as board/patience changed
                potentialPlays = hand
                    .filter(card => card.cost <= patience && board.length < maxBoardSize)
                    .sort((a, b) => a.cost - b.cost);

                await this.uiManager.delay(500); // Pause between plays

            } else {
                break; // Cannot afford or board full
            }
        }

        if (!playedCardThisTurn) {
            console.log("Opponent couldn't play any cards.");
        }

        // Opponent draws a card at start of turn (handled in GameEngine)

        console.log("--- Opponent Turn End (AI Actions Complete) ---");
        // Combat phase will follow
    }
}

// --- From Phase 6 ---
// js/components/UIManager.js (Illustrative Structure - needs creation and implementation)
import { Card } from './Card.js'; // Visual card component

export class UIManager {
    constructor() {
        // Get references to DOM elements
        this.playerBoardElement = document.getElementById('player-board');
        this.opponentBoardElement = document.getElementById('opponent-side');
        this.playerHandElement = document.getElementById('player-hand');
        // Add opponent hand element if visible: this.opponentHandElement = ...
        this.sanityElement = document.getElementById('sanity-value');
        this.patienceElement = document.getElementById('patience-value');
        this.patienceMaxElement = document.getElementById('patience-max');
        this.scoreElement = document.getElementById('score-value');
        // Add opponent patience elements if needed

        this.cardElements = new Map(); // Map card ID to its DOM element for quick lookup
    }

    // --- UTILITY ---
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    getCardElement(cardId) {
        return this.cardElements.get(cardId);
    }

    registerCardElement(cardId, element) {
         element.dataset.cardId = cardId; // Ensure element has the ID
         this.cardElements.set(cardId, element);
    }

    unregisterCardElement(cardId) {
        const element = this.cardElements.get(cardId);
        if(element && element.parentNode) {
             element.parentNode.removeChild(element);
        }
        this.cardElements.delete(cardId);
    }

    // --- UI UPDATE METHODS ---
    updatePlayerResources(sanity, patience, maxPatience, score) {
        this.sanityElement.textContent = sanity;
        this.patienceElement.textContent = patience;
        this.patienceMaxElement.textContent = maxPatience;
        this.scoreElement.textContent = score;
    }

    updatePlayerBoard(boardCards) {
        this.updateBoard(this.playerBoardElement, boardCards, false);
    }

    updateOpponentBoard(boardCards) {
        this.updateBoard(this.opponentBoardElement, boardCards, true);
    }

    updatePlayerHand(handCards) {
        this.playerHandElement.innerHTML = ''; // Clear existing hand
        handCards.forEach(gameCard => {
            const cardElement = this.createCardElement(gameCard, false, false); // isOpponent=false, isOnBoard=false
            cardElement.classList.add('hand-card');

             cardElement.addEventListener('click', () => {
                // Handle play card interaction
             });

            this.playerHandElement.appendChild(cardElement);
            this.registerCardElement(gameCard.id, cardElement);
        });
    }

    updateBoard(boardElement, boardCards, isOpponent) {
         const existingCardIds = new Set(Array.from(boardElement.querySelectorAll('.card')).map(el => el.dataset.cardId));
         const newCardIds = new Set(boardCards.map(c => c.id));

         existingCardIds.forEach(cardId => {
             if (!newCardIds.has(cardId)) {
                 this.unregisterCardElement(cardId);
             }
         });

         boardCards.forEach(gameCard => {
            let cardElement = this.getCardElement(gameCard.id);
            if (!cardElement) {
                cardElement = this.createCardElement(gameCard, isOpponent, true); // isOpponent, isOnBoard=true
                boardElement.appendChild(cardElement);
                this.registerCardElement(gameCard.id, cardElement);
            }
            this.updateCardElement(cardElement, gameCard);
         });
    }

    createCardElement(gameCard, isOpponent, isOnBoard) {
        const cardComponent = new Card(gameCard.project, true); // Use visual Card component
        const cardElement = cardComponent.createCardElement();
        cardElement.classList.add('card-small', 'game-card-active'); 
        cardElement.dataset.cardId = gameCard.id;

        if (isOnBoard) {
             cardElement.classList.add('board-card');
        }
        if (isOpponent) {
            cardElement.classList.add('opponent-card'); 
        }

        return cardElement;
    }

    updateCardElement(cardElement, gameCard) {
        const powerEl = cardElement.querySelector('.card-power');
        const healthEl = cardElement.querySelector('.card-health');
        const costEl = cardElement.querySelector('.card-cost');

        if (powerEl) powerEl.textContent = gameCard.power;
        if (healthEl) healthEl.textContent = gameCard.health;
        if (costEl) costEl.textContent = gameCard.cost; 

        cardElement.classList.toggle('has-shield', gameCard.hasShield);
        cardElement.classList.toggle('is-stealthed', gameCard.isStealthed);

        cardElement.classList.toggle('can-attack', gameCard.canAttack);
    }

    animateAttack(attackerCard, defenderCard) {
        const attackerEl = this.getCardElement(attackerCard.id);
        const defenderEl = this.getCardElement(defenderCard.id);
        if (!attackerEl || !defenderEl) return;

        console.log(`ANIMATION: ${attackerCard.project.title} attacks ${defenderCard.project.title}`);
        attackerEl.classList.add('attacking');
        this.delay(300).then(() => {
            defenderEl.classList.add('hit');
            this.delay(300).then(() => {
                this.updateCardElement(attackerEl, attackerCard);
                this.updateCardElement(defenderEl, defenderCard);

                attackerEl.classList.remove('attacking');
                defenderEl.classList.remove('hit');
            });
        });
    }

    animateCardDestroyed(card) {
        const cardEl = this.getCardElement(card.id);
        if (!cardEl) return;

        console.log(`ANIMATION: ${card.project.title} destroyed`);
        cardEl.classList.add('destroyed');
        this.delay(800).then(() => {
            // Removal from DOM is handled by unregisterCardElement or board update logic
        });
    }

    animateDirectAttack(attackingBoardCards, isOpponentAttacking) {
        console.log(`ANIMATION: Direct attack by ${isOpponentAttacking ? 'Opponent' : 'Player'}`);
        const targetElement = isOpponentAttacking ? this.sanityElement.closest('.stat') : this.scoreElement.closest('.stat'); 

        if (targetElement) targetElement.classList.add('direct-hit');

        attackingBoardCards.forEach(card => {
             const cardEl = this.getCardElement(card.id);
             if (cardEl) {
                 cardEl.classList.add('direct-attacking');
             }
        });

        this.delay(600).then(() => {
             if (targetElement) targetElement.classList.remove('direct-hit');
             attackingBoardCards.forEach(card => {
                const cardEl = this.getCardElement(card.id);
                 if(cardEl) cardEl.classList.remove('direct-attacking');
             });
        });
    }

    animateOpponentPlayCard(card) {
        console.log(`ANIMATION: Opponent plays ${card.project.title}`);
        this.delay(500).then(() => {
            // Animate from off-screen or opponent hand (if visible) to board
        });
    }

    showCombatStart() {
         console.log("UI: Combat Begins!");
    }
    showCombatEnd() {
         console.log("UI: Combat Ends!");
    }

    updateCardStats(card) { 
        const cardEl = this.getCardElement(card.id);
        if (!cardEl) return;
        this.updateCardElement(cardEl, card); 
    }
}
