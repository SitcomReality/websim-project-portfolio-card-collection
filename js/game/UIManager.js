export class UIManager {
    constructor() {
        // Get references to DOM elements
        this.playerBoardElement = document.getElementById('player-board');
        this.opponentBoardElement = document.getElementById('opponent-side');
        this.playerHandElement = document.getElementById('player-hand');
        this.sanityElement = document.getElementById('sanity-value');
        this.patienceElement = document.getElementById('patience-value');
        this.patienceMaxElement = document.getElementById('patience-max');
        
        // Find score element if present
        const scoreElement = document.getElementById('score-value');
        if (!scoreElement) {
            console.warn("Score element not found - creating a placeholder");
            this.scoreElement = { textContent: '' }; // Dummy to prevent errors
        } else {
            this.scoreElement = scoreElement;
        }

        this.cardElements = new Map(); // Map card ID to its DOM element
    }

    // --- UTILITY ---
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    getCardElement(card) {
        return this.cardElements.get(card.id);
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

    updateBoard(board) {
        // Implementation will depend on the UI structure
        console.log("Board updated:", board.length, "cards");
    }

    // --- ANIMATION METHODS ---
    async animateAttack(attacker, defender) {
        const attackerEl = this.getCardElement(attacker);
        const defenderEl = this.getCardElement(defender);
        if (!attackerEl || !defenderEl) return;

        console.log(`ANIMATION: ${attacker.project.title} attacks ${defender.project.title}`);
        attackerEl.classList.add('attacking');
        await this.delay(300);
        
        defenderEl.classList.add('hit');
        await this.delay(300);
        
        this.updateCardStats(attacker);
        this.updateCardStats(defender);

        attackerEl.classList.remove('attacking');
        defenderEl.classList.remove('hit');
    }

    async animateCardDestroyed(card) {
        const cardEl = this.getCardElement(card);
        if (!cardEl) return;

        console.log(`ANIMATION: ${card.project.title} destroyed`);
        cardEl.classList.add('destroyed');
        await this.delay(800);
        // Removal handled by unregisterCardElement
    }

    async animateDirectAttack(attackingCards, isOpponentAttacking) {
        console.log(`ANIMATION: Direct attack by ${isOpponentAttacking ? 'Opponent' : 'Player'}`);
        const targetElement = isOpponentAttacking ? 
            this.sanityElement.closest('.stat') : this.scoreElement.closest('.stat');

        if (targetElement) targetElement.classList.add('direct-hit');

        for (const card of attackingCards) {
            const cardEl = this.getCardElement(card);
            if (cardEl) cardEl.classList.add('direct-attacking');
        }

        await this.delay(600);
        
        if (targetElement) targetElement.classList.remove('direct-hit');
        for (const card of attackingCards) {
            const cardEl = this.getCardElement(card);
            if (cardEl) cardEl.classList.remove('direct-attacking');
        }
    }

    async animateOpponentPlayCard(card) {
        console.log(`ANIMATION: Opponent plays ${card.project.title}`);
        await this.delay(500); // Placeholder for actual animation
    }

    animateCardCannotPlay(cardId) {
        const cardEl = this.cardElements.get(cardId);
        if (!cardEl) return;
        
        cardEl.classList.add('cannot-play');
        setTimeout(() => {
            cardEl.classList.remove('cannot-play');
        }, 500);
    }

    showToast(message) {
        console.log(`TOAST: ${message}`);
        // Implementation would create a toast notification
    }

    showCombatStart() {
        console.log("UI: Combat Begins!");
    }
    
    showCombatEnd() {
        console.log("UI: Combat Ends!");
    }

    updateCardStats(card) {
        const cardEl = this.getCardElement(card);
        if (!cardEl) return;
        
        const powerEl = cardEl.querySelector('.card-power');
        const healthEl = cardEl.querySelector('.card-health');
        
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
        
        // Update effects indicators
        cardEl.classList.toggle('has-shield', card.hasShield);
        cardEl.classList.toggle('is-stealthed', card.isStealthed);
    }
}