import { CONFIG } from '../config/constants.js';
import { applyOnDamagedEffects } from './mechanics/abilities.js'; // Import the new trigger

export class GameCard {
    constructor(project) {
        this.project = project;
        this.id = project.id;
        this.tags = project.tags || [];
        this.category = project.category;

        // Use gameAttributes from project if available, otherwise calculate defaults
        const gameAttrs = project.gameAttributes;
        this.basePower = gameAttrs?.power ?? this.calculateBasePower(this.category);
        this.baseHealth = gameAttrs?.health ?? this.calculateBaseHealth(this.category);
        this.cost = gameAttrs?.cost ?? this.calculateCost(this.tags);

        this.power = this.basePower;
        this.health = this.baseHealth;
        this.maxHealth = this.baseHealth;

        this.auraPowerBonus = 0;
        this.auraHealthBonus = 0;
        this.hasShield = false;
        this.isStealthed = false;
        this.canAttack = false;
        // Store ability text directly for easier access
        this.abilityText = gameAttrs?.ability || "";
    }

    // Default calculation functions (used if gameAttributes are missing)
    calculateBasePower(category) {
        const baseStats = {
            Games: 3, // Made games slightly punchier
            Tools: 2,
            Motley: 1,
            Informational: 1 // Reduced info power
        };
        return baseStats[category] || 1;
    }

    calculateBaseHealth(category) {
        const baseStats = {
            Games: 3, // Made games slightly punchier
            Tools: 4, // Increased tools health
            Motley: 5, // Increased motley health
            Informational: 3
        };
        return baseStats[category] || 1;
    }

    calculateCost(tags) {
        // Simpler cost: Start at 2, +1 for each tag.
        const baseCost = 2;
        const tagCost = Array.isArray(tags) ? tags.length : 0;
        // Let's cap cost based on power/health as well
        const statCost = Math.floor((this.basePower + this.baseHealth) / 2.5); // Rough heuristic
        return Math.max(1, Math.min(CONFIG.CARD.MAX_COST, baseCost + tagCost + statCost)); // Ensure cost is reasonable
    }

    /**
     * Reduces health, handles shield, triggers OnDamaged effects, and returns true if destroyed.
     * @param {number} amount - The amount of damage to take.
     * @param {GameEngine} gameEngine - The game engine instance (needed for triggers).
     * @returns {boolean} True if the card was destroyed, false otherwise.
     */
    takeDamage(amount, gameEngine) { // Added gameEngine parameter
        if (amount <= 0) return false;

        if (this.hasShield) {
            console.log(`${this.project.title} Shield absorbed ${amount} damage.`);
            this.loseShield();
            // Need access to UIManager, maybe pass it? Or rely on caller to update UI.
            // Let's rely on the caller (CombatResolver, Effects) to update UI after calling takeDamage.
            return false;
        }

        this.health -= amount;
        console.log(`${this.project.title} took ${amount} damage. Health: ${this.health}/${this.maxHealth}`);

        if (this.isDestroyed()) {
             console.log(`${this.project.title} was destroyed.`);
            return true; // Destroyed
        } else {
            // Survived damage, trigger OnDamaged effects
            console.log(`${this.project.title} was damaged but survived.`);
            if (gameEngine?.uiManager) { // Check if engine and uiManager are available
                 applyOnDamagedEffects(this, gameEngine, gameEngine.uiManager);
            } else {
                console.warn("Cannot trigger OnDamaged effects: GameEngine or UIManager not provided to takeDamage.");
            }
            return false; // Not destroyed
        }
    }

    heal(amount) {
        if (amount <= 0) return;
        this.health = Math.min(this.health + amount, this.maxHealth);
        console.log(`${this.project.title} healed for ${amount}. Health: ${this.health}/${this.maxHealth}`);
    }

    buff(powerIncrease, healthIncrease) {
        this.basePower += powerIncrease;
        this.baseHealth += healthIncrease;
        // Increase current health only if buffing health, don't heal past maxHealth implicitly
        this.health += healthIncrease; // Apply health increase to current health as well
        // Max health increases are handled by recalculateStats
        this.recalculateStats();
        console.log(`${this.project.title} buffed by +${powerIncrease}/+${healthIncrease}. Base: ${this.basePower}/${this.baseHealth}, Current: ${this.power}/${this.health}/${this.maxHealth}`);
    }

    applyAuraBuffs(powerBonus, healthBonus) {
        const healthChange = healthBonus - this.auraHealthBonus;
        this.auraPowerBonus = powerBonus;
        this.auraHealthBonus = healthBonus;

        // Adjust current health based on aura health change, clamping between 1 and new maxHealth
        const oldMaxHealth = this.maxHealth;
        const newMaxHealth = Math.max(1, this.baseHealth + this.auraHealthBonus);
        // If the aura is removed (healthChange < 0), reduce current health proportionally, but not below 1
        if (healthChange < 0) {
             this.health = Math.max(1, this.health + healthChange);
        }
         // If the aura is added (healthChange > 0), current health might already be full from other sources, so don't just add.
         // Clamp health to the new max health ceiling.
         this.health = Math.min(this.health, newMaxHealth);

        this.recalculateStats();
    }


    recalculateStats() {
        this.power = Math.max(0, this.basePower + this.auraPowerBonus);
        this.maxHealth = Math.max(1, this.baseHealth + this.auraHealthBonus);
        // Ensure current health never exceeds max health after recalculation
        this.health = Math.min(this.health, this.maxHealth);
        // Also ensure health doesn't somehow drop below 1 unless it's already <= 0
        if (this.health > 0) {
             this.health = Math.max(1, this.health);
        }


        // console.log(`${this.project.title} recalculated stats. Power: ${this.power}, Max Health: ${this.maxHealth}, Health: ${this.health}`);
    }

    attack() {
        if (this.isStealthed) {
            console.log(`${this.project.title} lost Stealth by attacking.`);
            this.loseStealth();
        }
        this.canAttack = false;
    }

    gainShield() {
        if (!this.hasShield) {
            this.hasShield = true;
            console.log(`${this.project.title} gained Shield.`);
        }
    }

    loseShield() {
        if (this.hasShield) {
            this.hasShield = false;
            console.log(`${this.project.title} lost Shield.`);
        }
    }

    gainStealth() {
        if (!this.isStealthed) {
            this.isStealthed = true;
            console.log(`${this.project.title} gained Stealth.`);
        }
    }

    loseStealth() {
        if (this.isStealthed) {
            this.isStealthed = false;
            console.log(`${this.project.title} lost Stealth.`);
        }
    }

    resetTurn() {
        this.canAttack = true;
    }

    isDestroyed() {
        return this.health <= 0;
    }

    canBePlayed(currentPatience) {
        return this.cost <= currentPatience;
    }

    clone() {
        const clone = new GameCard(this.project);
        clone.basePower = this.basePower;
        clone.baseHealth = this.baseHealth;
        clone.cost = this.cost;
        clone.power = this.power;
        clone.health = this.health;
        clone.maxHealth = this.maxHealth;
        clone.auraPowerBonus = this.auraPowerBonus;
        clone.auraHealthBonus = this.auraHealthBonus;
        clone.hasShield = this.hasShield;
        clone.isStealthed = this.isStealthed;
        clone.canAttack = this.canAttack;
        clone.abilityText = this.abilityText; // Clone ability text too
        return clone;
    }
}