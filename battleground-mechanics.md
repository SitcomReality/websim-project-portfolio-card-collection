// js/game/GameCard.js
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

        this.hasShield = false;
        this.isStealthed = false;
        this.canAttack = true;
        this.ability = project.gameAttributes?.ability || '';
    }

    calculateBasePower(category) {
        const baseStats = {
            Games: { attack: 1, health: 1 },
            Tools: { attack: 2, health: 1 },
            Motley: { attack: 1, health: 2 },
            Informational: { attack: 2, health: 2 }
        };

        return category ? baseStats[category]?.attack || 1 : 1;
    }

    calculateBaseHealth(category) {
        const baseStats = {
            Games: { attack: 1, health: 1 },
            Tools: { attack: 2, health: 1 },
            Motley: { attack: 1, health: 2 },
            Informational: { attack: 2, health: 2 }
        };

        return category ? baseStats[category]?.health || 1 : 1;
    }

    calculateCost(tags) {
        const defaultCost = 2;
        const tagCost = tags.length;

        return defaultCost + tagCost;
    }

    takeDamage(amount) {
        if (this.hasShield) {
            this.hasShield = false;
            return 0; // Card not destroyed, shield absorbed damage
        }

        this.health -= amount;
        return this.health <= 0; // Return true if card is destroyed
    }

    attack() {
        this.canAttack = false;
        this.isStealthed = false; // Lose stealth after attacking
    }

    buff(powerIncrease, healthIncrease) {
        this.power += powerIncrease;
        this.health += healthIncrease;
        this.maxHealth += healthIncrease;
    }

    resetTurn() {
        this.canAttack = true;
    }

    applyBuffs() {
        // Re-calculate stats based on auras
    }
}

// js/game/mechanics/abilities.js
export function applyOnPlayEffect(card, gameEngine) {
    const tags = card.tags || [];

    if (tags.includes('WIP')) {
        // Select random other friendly card on board, call its buff method
    }

    if (tags.includes('Recommended')) {
        // Iterate friendly board cards (excluding self), call their buff method
    }

    if (tags.includes('Updated')) {
        // Iterate friendly board cards (excluding self), call their buff method
    }

    if (tags.includes('Complete')) {
        card.hasShield = true;
    }

    if (tags.includes('Abandonware')) {
        card.isStealthed = true;
    }
}

export function applyOnDeathEffect(card, gameEngine) {
    if (card.tags.includes('Test')) {
        // Select random enemy card and deal damage
    }
}

export function applyAuraEffect(card, gameEngine) {
    if (card.tags.includes('Popular')) {
        // Calculate bonus based on other 'Popular' cards on the friendly board
    }
}

// js/game/mechanics/combat.js
export class CombatResolver {
    constructor(gameEngine, uiManager) {
        this.gameEngine = gameEngine;
        this.uiManager = uiManager;
    }

    async resolveCombat(playerBoard, opponentBoard) {
        let firstAttackerSide = playerBoard.length >= opponentBoard.length ? 'player' : opponentBoard.length > playerBoard.length ? 'opponent' : Math.random() < 0.5 ? 'player' : 'opponent';

        while (playerBoard.length > 0 && opponentBoard.length > 0) {
            let currentAttackerSide = firstAttackerSide;

            if (currentAttackerSide === 'player') {
                await this.performAttack(playerBoard, opponentBoard);
            } else {
                await this.performAttack(opponentBoard, playerBoard);
            }

            firstAttackerSide = firstAttackerSide === 'player' ? 'opponent' : 'player';
        }

        if (playerBoard.length > 0 && opponentBoard.length === 0) {
            await this.directAttack(playerBoard, false);
        } else if (opponentBoard.length > 0 && playerBoard.length === 0) {
            await this.directAttack(opponentBoard, true);
        }
    }

    async performAttack(attackerBoard, defenderBoard) {
        const validDefenders = defenderBoard.filter(card => !card.isStealthed);

        if (validDefenders.length === 0) {
            return; // No valid targets
        }

        const validAttackers = attackerBoard.filter(card => card.canAttack);
        if (validAttackers.length === 0) {
            return; // No cards can attack
        }

        const attacker = validAttackers[Math.floor(Math.random() * validAttackers.length)];
        const defender = validDefenders[Math.floor(Math.random() * validDefenders.length)];

        await this.uiManager.animateAttack(attacker, defender);

        const attackerDestroyed = defender.takeDamage(attacker.power);
        const defenderDestroyed = attacker.takeDamage(defender.power);

        attacker.attack();

        if (attackerDestroyed) {
            await this.handleDestroyedCard(defender, defenderBoard, attackerBoard);
        }

        if (defenderDestroyed) {
            await this.handleDestroyedCard(attacker, attackerBoard, defenderBoard);
        }

        await new Promise(resolve => setTimeout(resolve, 500));
    }

    async handleDestroyedCard(card, board, opponentBoard) {
        applyOnDeathEffect(card, this.gameEngine);

        const index = board.findIndex(c => c.id === card.id);
        if (index !== -1) {
            board.splice(index, 1);
        }

        await this.uiManager.animateCardDestroyed(card);

        // Re-calculate auras
    }

    async directAttack(board, attackingPlayer) {
        let totalDamage = board.reduce((sum, card) => sum + card.power, 0);

        await this.uiManager.animateDirectAttack(board, attackingPlayer);

        if (attackingPlayer) {
            this.gameEngine.takeDamage(totalDamage);
        } else {
            this.gameEngine.addScore(totalDamage);
        }
    }
}

// js/game/opponentAI.js
export class OpponentAI {
    constructor(gameEngine) {
        this.gameEngine = gameEngine;
    }

    async executeTurn() {
        const { opponentHand, opponentBoard, opponentPatience } = this.gameEngine;

        const playableCards = [...opponentHand]
            .filter(card => card.cost <= opponentPatience)
            .sort((a, b) => a.cost - b.cost);

        for (const card of playableCards) {
            if (card.cost <= this.gameEngine.opponentPatience && opponentBoard.length < this.gameEngine.MAX_BOARD_CARDS) {
                const index = opponentHand.findIndex(c => c.id === card.id);
                if (index !== -1) {
                    const playedCard = opponentHand.splice(index, 1)[0];

                    this.gameEngine.opponentPatience -= playedCard.cost;

                    opponentBoard.push(playedCard);

                    applyOnPlayEffect(playedCard, this.gameEngine);
                    // Re-calculate auras

                    await this.gameEngine.uiManager.animateOpponentPlayCard(playedCard);
                }
            }
        }

        if (opponentHand.length < this.gameEngine.MAX_HAND_CARDS) {
            this.gameEngine.drawOpponentCard();
        }
    }
}

// js/game/UIManager.js
export class UIManager {
    constructor() {
        this.playerBoardElement = document.getElementById('player-board');
        this.opponentBoardElement = document.getElementById('opponent-side');
        this.scoreElement = document.getElementById('score-value');
        this.sanityElement = document.getElementById('sanity-value');
    }

    getCardElement(card, isOpponent = false) {
        const container = isOpponent ? this.opponentBoardElement : this.playerBoardElement;
        return container.querySelector(`[data-card-id="${card.id}"]`);
    }

    async animateAttack(attacker, defender) {
        const attackerEl = this.getCardElement(attacker, false);
        const defenderEl = this.getCardElement(defender, true);

        if (!attackerEl || !defenderEl) return;

        attackerEl.classList.add('attacking');
        await this.delay(250);

        defenderEl.classList.add('hit');

        this.updateCardStats(attacker);
        this.updateCardStats(defender);

        await this.delay(500);

        attackerEl.classList.remove('attacking');
        defenderEl.classList.remove('hit');
    }

    async animateCardDestroyed(card) {
        const cardEl = this.getCardElement(card);
        if (!cardEl) return;

        cardEl.classList.add('destroyed');
        await this.delay(800);

        if (cardEl.parentNode) {
            cardEl.parentNode.removeChild(cardEl);
        }
    }

    async animateDirectAttack(board, attackingPlayer) {
        const boardEl = attackingPlayer ? this.opponentBoardElement : this.playerBoardElement;
        const cardElements = boardEl.querySelectorAll('.card');

        for (const el of cardElements) {
            el.classList.add('direct-attacking');
        }

        await this.delay(600);

        for (const el of cardElements) {
            el.classList.remove('direct-attacking');
        }

        if (attackingPlayer) {
            this.updateSanity();
        } else {
            this.updateScore();
        }
    }

    async animateOpponentPlayCard(card) {
        await this.delay(300);
    }

    updateCardStats(card) {
        const cardEl = this.getCardElement(card);
        if (!cardEl) return;

        const powerEl = cardEl.querySelector('.card-game-power');
        const healthEl = cardEl.querySelector('.card-game-health');

        if (powerEl) {
            powerEl.textContent = card.power;
            powerEl.classList.add('stat-changed');
            setTimeout(() => powerEl.classList.remove('stat-changed'), 500);
        }

        if (healthEl) {
            healthEl.textContent = card.health;
            healthEl.classList.add('stat-changed');
            setTimeout(() => healthEl.classList.remove('stat-changed'), 500);
        }
    }

    updateScore(score) {
        if (this.scoreElement) {
            this.scoreElement.textContent = score;
        }
    }

    updateSanity(sanity) {
        if (this.sanityElement) {
            this.sanityElement.textContent = sanity;
        }
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}