import { CONFIG } from '../config/constants.js';
import { applyOnDamagedEffects } from './mechanics/abilities.js'; // Import the new trigger

export class GameCard {
    constructor(project) {
        this.project = project;
        this.projectId = project.id; // Keep original project ID for reference (use projectId consistently)
        this.instanceId = crypto.randomUUID(); // Unique ID for this specific card instance in the game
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
        this.canAttack = false; // Card cannot attack the turn it is played unless it has Charge/Rush
        // Store ability text directly for easier access
        this.abilityText = gameAttrs?.ability || "";

        // --- Edge-case tracking ---
        this._deathrattleTriggered = false; // Prevent multiple deathrattle triggers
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
     * @param {GameEngine} gameEngine - The game engine instance (needed for triggers and UI).
     * @returns {boolean} True if the card was destroyed, false otherwise.
     */
    takeDamage(amount, gameEngine) { // Added gameEngine parameter
        if (amount <= 0) return false;

        const effectiveDamage = amount; // Store original damage for floating text

        if (this.hasShield) {
            console.log(`${this.project.title} (${this.instanceId}) Shield absorbed ${amount} damage.`);
            this.loseShield();
            // Optionally show a "Shielded!" floating text
            gameEngine?.uiManager?.showFloatingText?.(this.instanceId, "Shield!", "info");
            return false; // Not destroyed, shield absorbed.
        }

        const healthBeforeDamage = this.health;
        this.health -= amount;
        console.log(`${this.project.title} (${this.instanceId}) took ${amount} damage. Health: ${this.health}/${this.maxHealth} (was ${healthBeforeDamage})`);

        // Show floating damage text
        gameEngine?.uiManager?.showFloatingText?.(this.instanceId, `-${effectiveDamage}`, "damage");

        if (this.isDestroyed() && !this._deathrattleTriggered) {
             console.log(`${this.project.title} (${this.instanceId}) was destroyed by damage.`);
             return true; // Destroyed, and will handle deathrattle/cleanup
        } else if (this.isDestroyed() && this._deathrattleTriggered) {
            // Already processed death, don't trigger again
            return true;
        } else {
            // Survived damage, trigger OnDamaged effects if health actually decreased
            if (this.health < healthBeforeDamage) {
                console.log(`${this.project.title} (${this.instanceId}) was damaged but survived.`);
                if (gameEngine?.uiManager && typeof applyOnDamagedEffects === 'function') { // Check if engine, uiManager, and function exist
                     // Use Promise.resolve to handle async effect without blocking takeDamage return
                     Promise.resolve(applyOnDamagedEffects(this, gameEngine, gameEngine.uiManager))
                        .catch(err => console.error(`Error in applyOnDamagedEffects for ${this.instanceId}:`, err)); // Add error handling
                } else {
                    console.warn(`Cannot trigger OnDamaged effects for ${this.instanceId}: Missing GameEngine, UIManager, or applyOnDamagedEffects function.`);
                }
            } else {
                 console.log(`${this.project.title} (${this.instanceId}) took 0 effective damage (e.g., already at min health or damage was 0). No OnDamaged trigger.`);
            }
            return false; // Not destroyed
        }
    }

    heal(amount, gameEngine) { // Added gameEngine parameter
        if (amount <= 0 || this.isDestroyed()) return; // Cannot heal if destroyed
        const healthBeforeHeal = this.health;
        this.health = Math.min(this.health + amount, this.maxHealth);
        const healedAmount = this.health - healthBeforeHeal;

        if (healedAmount > 0) {
            console.log(`${this.project.title} (${this.instanceId}) healed for ${healedAmount}. Health: ${this.health}/${this.maxHealth}`);
            // Show floating heal text
            gameEngine?.uiManager?.showFloatingText?.(this.instanceId, `+${healedAmount}`, "heal");
        }
    }

    buff(powerIncrease, healthIncrease, gameEngine) { // Added gameEngine parameter
        const powerBefore = this.basePower;
        const healthBefore = this.baseHealth;
        const currentHealthBefore = this.health;

        // Buffs affect base stats, which then affect current stats via recalculateStats
        this.basePower = Math.max(0, this.basePower + powerIncrease); // Prevent negative base power
        this.baseHealth += healthIncrease; // Base health can increase indefinitely

        // Calculate actual changes
        const actualPowerIncrease = this.basePower - powerBefore;
        const actualBaseHealthIncrease = this.baseHealth - healthBefore;

        // Only increase current health by the amount of the *base* health buff, don't overheal
        if (actualBaseHealthIncrease > 0) {
             this.health += actualBaseHealthIncrease;
        }

        // Recalculate current power and max health based on new base stats + auras
        this.recalculateStats();

        const actualCurrentHealthIncrease = this.health - currentHealthBefore;

        console.log(`${this.project.title} (${this.instanceId}) buffed by +${powerIncrease}/+${healthIncrease}. Base: ${this.basePower}/${this.baseHealth}, Current: ${this.power}/${this.health}/${this.maxHealth}`);

        // Show floating text for buffs
        if (actualPowerIncrease > 0) {
            gameEngine?.uiManager?.showFloatingText?.(this.instanceId, `+${actualPowerIncrease} ATK`, "buff");
        }
        // Show health buff if either base or current health increased positively
        if (actualBaseHealthIncrease > 0 || actualCurrentHealthIncrease > 0) {
             // Show the larger of the two increases, prioritizing base increase if tied
            const healthBuffToShow = Math.max(actualBaseHealthIncrease, actualCurrentHealthIncrease);
            if(healthBuffToShow > 0) {
                gameEngine?.uiManager?.showFloatingText?.(this.instanceId, `+${healthBuffToShow} HP`, "buff");
            }
        }
    }

    applyAuraBuffs(powerBonus, healthBonus, gameEngine) { // Added gameEngine parameter
        const powerBefore = this.power;
        const healthBefore = this.health;

        const healthChange = healthBonus - this.auraHealthBonus;
        this.auraPowerBonus = powerBonus;
        this.auraHealthBonus = healthBonus;

        // Recalculate stats based on new aura values
        this.recalculateStats();

        // Adjust current health based on aura health change *after* max health is updated
        // If the aura is removed (healthChange < 0), reduce current health proportionally, but not below 1
        // If the aura is added (healthChange > 0), current health stays same unless it exceeds new max
        if (healthChange < 0) {
             this.health = Math.max(1, this.health + healthChange); // Ensure health doesn't drop below 1 from aura removal unless already 0
        }
        // Clamp health to the recalculated max health ceiling
        this.health = Math.min(this.health, this.maxHealth);

        // Ensure health is 0 if it should be
        if (this.baseHealth <= 0 && this.auraHealthBonus <= 0) {
            this.health = 0;
        }

        // Optionally show floating text for aura changes if significant?
        // This might be too noisy, leaving it out for now.
        // const powerChange = this.power - powerBefore;
        // const currentHealthChange = this.health - healthBefore;
        // if (powerChange !== 0) gameEngine?.uiManager?.showFloatingText?.(...)
        // if (currentHealthChange !== 0) gameEngine?.uiManager?.showFloatingText?.(...)
    }

    recalculateStats() {
        // Recalculate max health first
        this.maxHealth = Math.max(1, this.baseHealth + this.auraHealthBonus); // Max health cannot be less than 1

        // Recalculate power
        this.power = Math.max(0, this.basePower + this.auraPowerBonus); // Power can be 0

        // Ensure current health never exceeds max health after recalculation
        this.health = Math.min(this.health, this.maxHealth);

        // Ensure health is not negative, unless it was already 0 or less
        if (this.health > 0) {
             this.health = Math.max(1, this.health); // If it was positive, ensure it's at least 1
        } else {
            this.health = 0; // If it was zero or negative, clamp to 0
        }
    }

    // Called when the card performs an attack action during combat
    attack() {
        if (this.isStealthed) {
            console.log(`${this.project.title} (${this.instanceId}) lost Stealth by attacking.`);
            this.loseStealth();
        }
        // This card cannot attack again this combat phase
        // It will be reset by resetTurn() at the *start* of the owner's next turn.
        this.canAttack = false;
    }

    gainShield() {
        if (!this.hasShield) {
            this.hasShield = true;
            console.log(`${this.project.title} (${this.instanceId}) gained Shield.`);
        }
    }

    loseShield() {
        if (this.hasShield) {
            this.hasShield = false;
            console.log(`${this.project.title} (${this.instanceId}) lost Shield.`);
        }
    }

    gainStealth() {
        if (!this.isStealthed) {
            this.isStealthed = true;
            console.log(`${this.project.title} (${this.instanceId}) gained Stealth.`);
        }
    }

    loseStealth() {
        if (this.isStealthed) {
            this.isStealthed = false;
            console.log(`${this.project.title} (${this.instanceId}) lost Stealth.`);
        }
    }

    /** Called at the start of the owner's turn to reset attack state */
    resetTurn() {
        // Card can potentially attack this turn if it's been on the board
        this.canAttack = true;
        // Note: Actual ability to attack also depends on power > 0 and game state.
    }

    isDestroyed() {
        return this.health <= 0;
    }

    canBePlayed(currentPatience) {
        return this.cost <= currentPatience;
    }

    clone() {
        // IMPORTANT: Clone should create a NEW instance with a NEW instanceId
        const clone = new GameCard(this.project); // This assigns a new instanceId in constructor
        // Copy current state, not just base state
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
        clone.abilityText = this.abilityText;
        clone._deathrattleTriggered = false; // Always reset on clone
        return clone;
    }
}