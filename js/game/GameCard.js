import { CONFIG } from '../config/constants.js'; 

export class GameCard {
    constructor(project) {
        this.project = project;
        this.id = project.id;
        this.tags = project.tags || [];
        this.category = project.category;

        // Calculate base stats and cost
        this.basePower = this.calculateBasePower(this.category);
        this.baseHealth = this.calculateBaseHealth(this.category);
        this.cost = this.calculateCost(this.tags);

        // Initialize current stats based on base stats
        this.power = this.basePower;
        this.health = this.baseHealth;
        this.maxHealth = this.baseHealth;

        // Initialize dynamic bonuses/status effects
        this.auraPowerBonus = 0;
        this.auraHealthBonus = 0;
        this.hasShield = false;
        this.isStealthed = false;
        this.canAttack = false; 
    }

    calculateBasePower(category) {
        const baseStats = {
            Games: 1,
            Tools: 2,
            Motley: 1,
            Informational: 2
        };
        return baseStats[category] || 1; 
    }

    calculateBaseHealth(category) {
        const baseStats = {
            Games: 1,
            Tools: 1,
            Motley: 2,
            Informational: 2
        };
        return baseStats[category] || 1; 
    }

    calculateCost(tags) {
        const defaultCost = 2;
        const tagCost = tags.length;
        return defaultCost + tagCost;
    }

    takeDamage(amount) {
        if (this.hasShield) {
            console.log(`${this.project.title} Shield absorbed ${amount} damage.`);
            this.loseShield(); 
            return false; 
        }
        if (amount <= 0) return false; 

        this.health -= amount;
        console.log(`${this.project.title} took ${amount} damage. Health: ${this.health}`);
        return this.isDestroyed(); 
    }

    heal(amount) {
        this.health = Math.min(this.health + amount, this.maxHealth);
        this.recalculateStats(); 
        console.log(`${this.project.title} healed. Health: ${this.health}`);
    }

    buff(powerIncrease, healthIncrease) {
        this.basePower += powerIncrease;
        this.baseHealth += healthIncrease;
        this.health += healthIncrease;
        this.maxHealth += healthIncrease;
        this.recalculateStats(); 
        console.log(`${this.project.title} buffed. Base: ${this.basePower}/${this.baseHealth}, Current: ${this.power}/${this.health}`);
    }

    applyAuraBuffs(powerBonus, healthBonus) {
        const healthChange = healthBonus - this.auraHealthBonus; 
        this.auraPowerBonus = powerBonus;
        this.auraHealthBonus = healthBonus;

        this.health += healthChange;
        this.maxHealth = this.baseHealth + this.auraHealthBonus;
        if (this.health > this.maxHealth) this.health = this.maxHealth;
        if (this.health < 1 && this.baseHealth + this.auraHealthBonus >= 1) {
        }

        this.recalculateStats(); 
    }

    recalculateStats() {
        this.power = Math.max(0, this.basePower + this.auraPowerBonus); 
        this.maxHealth = Math.max(1, this.baseHealth + this.auraHealthBonus); 
        this.health = Math.min(this.health, this.maxHealth); 

        console.log(`${this.project.title} recalculated stats. Power: ${this.power}, Max Health: ${this.maxHealth}, Health: ${this.health}`);
    }

    attack() {
        if (this.isStealthed) {
            console.log(`${this.project.title} lost Stealth.`);
            this.loseStealth();
        }
        this.canAttack = false; 
    }

    gainShield() {
        this.hasShield = true;
        console.log(`${this.project.title} gained Shield.`);
    }

    loseShield() {
        this.hasShield = false;
        console.log(`${this.project.title} lost Shield.`);
    }

    gainStealth() {
        this.isStealthed = true;
        console.log(`${this.project.title} gained Stealth.`);
    }

    loseStealth() {
        this.isStealthed = false;
        console.log(`${this.project.title} lost Stealth.`);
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
        clone.power = this.power;
        clone.health = this.health;
        clone.maxHealth = this.maxHealth;
        clone.auraPowerBonus = this.auraPowerBonus;
        clone.auraHealthBonus = this.auraHealthBonus;
        clone.hasShield = this.hasShield;
        clone.isStealthed = this.isStealthed;
        clone.canAttack = this.canAttack;
        return clone;
    }
}